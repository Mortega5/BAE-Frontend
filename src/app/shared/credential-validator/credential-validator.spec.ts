import { compile } from 'json-p3';
import { ReadCredential, isSingularPath, pathSyntaxError, readCredential, readSessionCredential, validateCredential } from './credential-validator';

const base64url = (value: unknown) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (payload: unknown) => `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url(payload)}.signature`;

const read = (value: unknown): ReadCredential => {
    const result = readCredential(typeof value === 'string' ? value : JSON.stringify(value));
    if (!result.ok)
        throw new Error(`not read: ${result.reason}`);
    return result.credential;
};
const credential = (subject: Record<string, unknown>, types: string[] = ['VerifiableCredential', 'OperatorCredential']) => read({ type: types, credentialSubject: { id: 'did:web:subject', ...subject } });

const OPERATOR_PATH = '$.roles[?(@.target=="did:web:provider")].names[*]';
const operatorConfig = (allowedValues: unknown[] = ['OPERATOR']) => ({
    credentialsType: 'OperatorCredential',
    claims: [{ name: 'roles', path: OPERATOR_PATH, allowedValues }],
});

describe('readCredential', () => {
    it('reads the types and the subject of the JSON of a credential', () => {
        const result = read({ type: ['VerifiableCredential', 'OperatorCredential'], credentialSubject: { id: 'did:web:x', roles: ['A'] } });

        expect(result.types).toEqual(['VerifiableCredential', 'OperatorCredential']);
        expect(result.subject).toEqual({ roles: ['A'] });
    });

    it('takes a single type written as a text, and ignores what is not a text in a list of types', () => {
        expect(read({ type: 'OperatorCredential', credentialSubject: {} }).types).toEqual(['OperatorCredential']);
        expect(read({ type: ['A', 7, null, 'B'], credentialSubject: {} }).types).toEqual(['A', 'B']);
        expect(read({ credentialSubject: {} }).types).toEqual([]);
    });

    it('looks only at the first of several subjects, as the verifier does', () => {
        const result = read({ type: ['T'], credentialSubject: [{ id: 'a', n: 1 }, { id: 'b', n: 2 }] });

        expect(result.subject).toEqual({ n: 1 });
    });

    it('keeps the id as a claim when it is not a text, as the verifier does', () => {
        expect(read({ type: ['T'], credentialSubject: { id: 5, a: 1 } }).subject).toEqual({ id: 5, a: 1 });
        expect(read({ type: ['T'], credentialSubject: { id: 'x', a: 1 } }).subject).toEqual({ a: 1 });
    });

    it('reads a JWT that holds a credential, decoded and not verified: the vc of a JWT-VC, or a payload that is one', () => {
        const vc = { type: ['VerifiableCredential', 'OperatorCredential'], credentialSubject: { id: 'did:web:x', roles: ['A'] } };

        expect(read(jwt({ iss: 'did:web:issuer', vc })).subject).toEqual({ roles: ['A'] });
        expect(read(jwt(vc)).types).toEqual(['VerifiableCredential', 'OperatorCredential']);
        expect(read(jwt({ verifiableCredential: vc })).subject).toEqual({ roles: ['A'] });
    });

    it('reads a JWT with whitespace around it, as it is pasted', () => {
        expect(readCredential(`\n  ${jwt({ type: ['T'], credentialSubject: { a: 1 } })}  \n`).ok).toBe(true);
    });

    it('says why it cannot read what was pasted', () => {
        const reason = (text: string) => {
            const result = readCredential(text);
            return result.ok ? undefined : result.reason;
        };

        expect(reason('')).toBe('empty');
        expect(reason('   ')).toBe('empty');
        expect(reason('{nope')).toBe('invalidJson');
        expect(reason('just some text')).toBe('invalidJson');
        expect(reason('a.b.c')).toBe('invalidJwt');
        expect(reason('[1, 2]')).toBe('notCredential');
        expect(reason('{}')).toBe('notCredential');
        expect(reason('{"hello": "world"}')).toBe('notCredential');
        expect(reason('{"type": ["T"]}')).toBe('noSubject');
        expect(reason('{"type": ["T"], "credentialSubject": "did:web:x"}')).toBe('noSubject');
        expect(reason('{"type": ["T"], "credentialSubject": []}')).toBe('noSubject');
    });
});

describe('validateCredential: the type', () => {
    it('cannot judge a configuration that has no type', () => {
        for (const config of [{}, { credentialsType: '  ' }, { credentialsType: 3 }, null, 'text', [1]]) {
            expect(validateCredential(credential({}), config)).toEqual({ passed: false, problem: 'configInvalid', types: [], claims: [] });
        }
    });

    it('says that a configuration for another kind of credential does not apply, instead of letting the credential pass', () => {
        const result = validateCredential(credential({}, ['VerifiableCredential', 'CustomerCredential']), operatorConfig());

        expect(result.passed).toBe(false);
        expect(result.problem).toBe('typeMissing');
        expect(result.claims).toEqual([]);
    });

    it('skips the generic types and checks the one of the configuration', () => {
        const result = validateCredential(credential({ roles: [] }), operatorConfig());

        expect(result.types).toEqual([
            { type: 'VerifiableCredential', status: 'base' },
            { type: 'OperatorCredential', status: 'checked' },
        ]);
        expect(result.passed).toBe(true);
    });

    it('fails a credential that has a type that the configuration does not cover, even when its claims are fine', () => {
        const result = validateCredential(credential({}, ['VerifiableCredential', 'OperatorCredential', 'Other']), operatorConfig());

        expect(result.types.find((item) => item.type === 'Other')?.status).toBe('notCovered');
        expect(result.passed).toBe(false);
        expect(result.problem).toBeUndefined();
    });

    it('takes the type as it is written, with its case', () => {
        expect(validateCredential(credential({}, ['operatorcredential']), operatorConfig()).problem).toBe('typeMissing');
    });
});

describe('validateCredential: a claim with a path', () => {
    it('passes when everything that the path finds is allowed (the example of an operator)', () => {
        const subject = { roles: [{ target: 'did:web:provider', names: ['OPERATOR'] }, { target: 'did:web:other', names: ['ADMIN'] }] };

        const result = validateCredential(credential(subject), operatorConfig());

        expect(result.passed).toBe(true);
        expect(result.claims[0]).toEqual(expect.objectContaining({ name: 'roles', status: 'pass', found: ['OPERATOR'] }));
    });

    it('fails when the path finds a value that is not allowed, even among allowed ones', () => {
        const subject = { roles: [{ target: 'did:web:provider', names: ['OPERATOR', 'ROOT'] }] };

        const result = validateCredential(credential(subject), operatorConfig());

        expect(result.passed).toBe(false);
        expect(result.claims[0]).toEqual(expect.objectContaining({ status: 'fail', found: ['OPERATOR', 'ROOT'] }));
    });

    it('says which of the values that it found are not allowed, so that a failure can be explained', () => {
        const list = validateCredential(credential({ roles: [{ target: 'did:web:provider', names: ['OPERATOR', 'ROOT', 'ADMIN'] }] }), operatorConfig());
        const value = validateCredential(credential({ age: 17 }), { credentialsType: 'OperatorCredential', claims: [{ path: '$.age', allowedValues: [18] }] });
        const object = validateCredential(credential({ org: { id: 'x' } }), { credentialsType: 'OperatorCredential', claims: [{ path: '$.org', allowedValues: [{ id: 'y' }] }] });
        const byName = validateCredential(credential({ level: 'silver' }), { credentialsType: 'OperatorCredential', claims: [{ name: 'level', allowedValues: ['gold'] }] });

        expect(list.claims[0].rejected).toEqual(['ROOT', 'ADMIN']);
        expect(value.claims[0].rejected).toEqual([17]);
        expect(object.claims[0].rejected).toEqual([{ id: 'x' }]);
        expect(byName.claims[0].rejected).toEqual(['silver']);
    });

    it('says nothing is rejected when the claim passes, finds nothing or is skipped', () => {
        const passes = validateCredential(credential({ roles: [{ target: 'did:web:provider', names: ['OPERATOR'] }] }), operatorConfig());
        const empty = validateCredential(credential({}), operatorConfig());

        expect(passes.claims[0].rejected).toBeUndefined();
        expect(empty.claims[0].rejected).toBeUndefined();
    });

    it('passes when the path finds nothing: what it forbids is not there, as the verifier has it', () => {
        for (const subject of [{}, { roles: [] }, { roles: [{ target: 'did:web:other', names: ['ADMIN'] }] }, { roles: 'none' }]) {
            const result = validateCredential(credential(subject), operatorConfig());

            expect(result.passed, JSON.stringify(subject)).toBe(true);
            expect(result.claims[0].status).toBe('noMatch');
        }
    });

    it('passes a path that names one place when that place is missing, as the verifier does', () => {
        const result = validateCredential(credential({}), { credentialsType: 'OperatorCredential', claims: [{ name: 'a', path: '$.level', allowedValues: ['gold'] }] });

        expect(result.claims[0].status).toBe('noMatch');
        expect(result.passed).toBe(true);
    });

    it('judges a single value by whether it is allowed, with the kind of value mattering', () => {
        const config = (allowedValues: unknown[]) => ({ credentialsType: 'OperatorCredential', claims: [{ name: 'n', path: '$.age', allowedValues }] });
        const vip = (allowedValues: unknown[]) => ({ credentialsType: 'OperatorCredential', claims: [{ path: '$.vip', allowedValues }] });

        expect(validateCredential(credential({ age: 18 }), config([18, 21])).claims[0].status).toBe('pass');
        expect(validateCredential(credential({ age: 18 }), config(['18'])).claims[0].status).toBe('fail');
        expect(validateCredential(credential({ age: '18' }), config([18])).claims[0].status).toBe('fail');
        expect(validateCredential(credential({ vip: true }), vip([true])).claims[0].status).toBe('pass');
        expect(validateCredential(credential({ vip: false }), vip([true])).claims[0].status).toBe('fail');
    });

    it('judges a path to one place that holds a list as a list: all of it has to be allowed', () => {
        const config = { credentialsType: 'OperatorCredential', claims: [{ name: 'r', path: '$.roles', allowedValues: ['A', 'B'] }] };

        expect(validateCredential(credential({ roles: ['A', 'B'] }), config).claims[0].status).toBe('pass');
        expect(validateCredential(credential({ roles: ['A', 'C'] }), config).claims[0].status).toBe('fail');
    });

    it('judges a path that can find several places as a list even when it finds one, which matters for a value that is a list', () => {
        // `$.groups[*]` finds each item of the list: with a list inside the list, that item is a list, which no allowed text equals
        const config = { credentialsType: 'OperatorCredential', claims: [{ name: 'g', path: '$.groups[*]', allowedValues: ['x', 'y'] }] };

        expect(validateCredential(credential({ groups: ['x', 'y'] }), config).claims[0].status).toBe('pass');
        expect(validateCredential(credential({ groups: [['x', 'y']] }), config).claims[0].status).toBe('fail');
    });

    it('judges an object by whether it is one of the allowed objects, and allows none when one of the allowed values is not an object', () => {
        const config = (allowedValues: unknown[]) => ({ credentialsType: 'OperatorCredential', claims: [{ name: 'o', path: '$.org', allowedValues }] });
        const subject = { org: { id: 'x', level: 1 } };

        expect(validateCredential(credential(subject), config([{ id: 'x', level: 1 }])).claims[0].status).toBe('pass');
        expect(validateCredential(credential(subject), config([{ level: 1, id: 'x' }])).claims[0].status).toBe('pass');
        expect(validateCredential(credential(subject), config([{ id: 'x' }])).claims[0].status).toBe('fail');
        expect(validateCredential(credential(subject), config([{ id: 'x', level: 1 }, 'text'])).claims[0].status).toBe('fail');
    });

    it('fails a claim that finds something when it allows nothing', () => {
        const result = validateCredential(credential({ roles: [{ target: 'did:web:provider', names: ['A'] }] }), operatorConfig([]));

        expect(result.claims[0].status).toBe('fail');
    });

    it('fails a path that cannot be evaluated, and says so apart from a value that is not allowed', () => {
        for (const path of ['$[', 'not a path', '$..[', '$.a[?(@.b ==)]']) {
            const result = validateCredential(credential({}), { credentialsType: 'OperatorCredential', claims: [{ name: 'x', path, allowedValues: ['a'] }] });

            expect(result.claims[0].status, path).toBe('badPath');
            expect(result.passed).toBe(false);
        }
    });

    it('looks for the claims in the subject, not in the whole credential, and without its id', () => {
        const result = validateCredential(credential({ level: 'gold' }), {
            credentialsType: 'OperatorCredential',
            claims: [{ name: 'a', path: '$.id', allowedValues: ['x'] }, { name: 'b', path: '$.credentialSubject', allowedValues: ['x'] }],
        });

        expect(result.claims.map((claim) => claim.status)).toEqual(['noMatch', 'noMatch']);
    });
});

describe('validateCredential: a claim with no path, by its name', () => {
    const config = (allowedValues: unknown[]) => ({ credentialsType: 'OperatorCredential', claims: [{ name: 'level', allowedValues }] });

    it('skips a claim that the subject does not have', () => {
        const result = validateCredential(credential({ other: 1 }), config(['gold']));

        expect(result.claims[0].status).toBe('skipped');
        expect(result.passed).toBe(true);
    });

    it('asks that a claim that the subject has is allowed', () => {
        expect(validateCredential(credential({ level: 'gold' }), config(['gold'])).claims[0].status).toBe('pass');
        expect(validateCredential(credential({ level: 'silver' }), config(['gold'])).claims[0].status).toBe('fail');
        expect(validateCredential(credential({ level: ['gold'] }), config([['gold']])).claims[0].status).toBe('pass');
    });
});

describe('validateCredential: the claims together', () => {
    it('needs all of them to pass: one that fails fails the credential, and all are reported', () => {
        const result = validateCredential(credential({ a: 'x', b: 'y' }), {
            credentialsType: 'OperatorCredential',
            claims: [{ name: 'a', path: '$.a', allowedValues: ['x'] }, { name: 'b', path: '$.b', allowedValues: ['z'] }, { name: 'c', allowedValues: ['q'] }],
        });

        expect(result.claims.map((claim) => claim.status)).toEqual(['pass', 'fail', 'skipped']);
        expect(result.passed).toBe(false);
    });

    it('passes a configuration with no claims, and one whose claims are not a list', () => {
        expect(validateCredential(credential({}), { credentialsType: 'OperatorCredential' }).passed).toBe(true);
        expect(validateCredential(credential({}), { credentialsType: 'OperatorCredential', claims: 'x' }).passed).toBe(true);
        expect(validateCredential(credential({}), { credentialsType: 'OperatorCredential', claims: [] }).claims).toEqual([]);
    });

    it('ignores a claim that is not an object, and reads the name and path as empty when they are not texts', () => {
        const result = validateCredential(credential({ a: 1 }), { credentialsType: 'OperatorCredential', claims: ['x', null, { name: 5, path: 7, allowedValues: 'no' }] });

        expect(result.claims.length).toBe(1);
        expect(result.claims[0]).toEqual(expect.objectContaining({ name: '', path: '', allowed: [], status: 'skipped' }));
    });
});

/** What the verifier gives a user who logs in with a credential: a JWT whose payload has the credential as `verifiableCredential`. */
const verifierToken = (names: string[]) => jwt({
    aud: ['did:web:provider.example'],
    iss: 'https://verifier.example',
    sub: 'did:web:provider.example',
    nonce: 'a-nonce',
    verifiableCredential: {
        credentialSubject: {
            cnf: { jwk: { crv: 'P-256', kty: 'EC', x: 'x-value', y: 'y-value' } },
            email: 'employee@provider.example',
            firstName: 'Employee',
            roles: [{ names, target: 'did:web:provider.example' }],
            status: { status_list: { idx: 22, uri: 'https://status-list.example/statuslists/1' } },
        },
        issuer: 'did:web:provider.example',
        type: ['LegalPersonCredential'],
        validFrom: '2026-11-25T16:46:57Z',
        validUntil: '2026-12-02T16:46:57Z',
    },
});
const LEGAL_PATH = '$.roles[?(@.target=="did:web:provider.example")].names[*]';
const legalConfig = (allowedValues: string[]) => ({
    credentialsType: 'LegalPersonCredential',
    claims: [{ name: 'roles', path: LEGAL_PATH, allowedValues }],
});

describe('the access token of the verifier', () => {
    const token = verifierToken(['seller', 'OPERATOR', 'admin', 'consumer']);

    it('is read: its credential is the verifiableCredential of the payload, and the rest of the payload (sub, iss, aud) is not the credential', () => {
        const result = read(token);

        expect(result.types).toEqual(['LegalPersonCredential']);
        expect([...Object.keys(result.subject)].sort()).toEqual(['cnf', 'email', 'firstName', 'roles', 'status']);
    });

    it('does not pass a configuration that allows one role when the credential has others: every value found has to be allowed', () => {
        const result = validateCredential(read(token), legalConfig(['OPERATOR']));

        expect(result.passed).toBe(false);
        expect(result.claims[0].found).toEqual(['seller', 'OPERATOR', 'admin', 'consumer']);
        expect(result.claims[0].rejected).toEqual(['seller', 'admin', 'consumer']);
    });

    it('passes a configuration that allows all its roles', () => {
        const result = validateCredential(read(token), legalConfig(['seller', 'OPERATOR', 'admin', 'consumer']));

        expect(result.passed).toBe(true);
    });

    it('does not apply a configuration of another type, and says it is the types that differ', () => {
        const result = validateCredential(read(token), { ...legalConfig(['OPERATOR']), credentialsType: 'OperatorCredential' });

        expect(result.problem).toBe('typeMissing');
        expect(result.types).toEqual([{ type: 'LegalPersonCredential', status: 'notCovered' }]);
    });
});

describe('readSessionCredential', () => {
    it('gives the credential that the session was started with: the types and the subject of the verifiableCredential of the token', () => {
        const result = readSessionCredential(verifierToken(['seller', 'OPERATOR']));

        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(result.credential.types).toEqual(['LegalPersonCredential']);
            expect(result.credential.subject['roles']).toEqual([{ names: ['seller', 'OPERATOR'], target: 'did:web:provider.example' }]);
        }
    });

    it('gives the same credential as reading the token pasted, since it is the same token', () => {
        const token = verifierToken(['a', 'b']);
        const pasted = readCredential(token);

        expect(pasted.ok).toBe(true);
        expect(readSessionCredential(token)).toEqual(pasted as never);
    });

    it('takes the credential from a list of them, as a presentation carries them, and from the vc of a JWT-VC', () => {
        const vc = { type: ['T'], credentialSubject: { a: 1 } };

        expect(readSessionCredential(jwt({ verifiableCredential: [vc] })).ok).toBe(true);
        expect(readSessionCredential(jwt({ vc })).ok).toBe(true);
        expect(readSessionCredential(jwt({ verifiableCredential: ['not an object', vc] })).ok).toBe(true);
    });

    it('has none when there is no session', () => {
        for (const token of [undefined, null, '']) {
            expect(readSessionCredential(token)).toEqual({ ok: false, reason: 'noSession' });
        }
    });

    it('has none when the session was not started with a credential: a token with no credential in it, or that is not a JWT', () => {
        const keycloakLike = jwt({ sub: 'user-id', preferred_username: 'ana', email: 'ana@example.org', realm_access: { roles: ['seller'] } });

        for (const token of [keycloakLike, 'an-opaque-token', 'a.b.c', jwt({}), jwt({ verifiableCredential: 'text' }), jwt({ verifiableCredential: [] })]) {
            expect(readSessionCredential(token), token).toEqual({ ok: false, reason: 'noCredentialInToken' });
        }
    });

    it('has none when what the token carries is not a credential that can be read', () => {
        expect(readSessionCredential(jwt({ verifiableCredential: { hello: 'world' } }))).toEqual({ ok: false, reason: 'noCredentialInToken' });
    });
});

describe('pathSyntaxError', () => {
    it('is undefined for a path that can be read, the ones with filters, wildcards and quoted names included', () => {
        for (const path of ['$.roles[*].names[*]', OPERATOR_PATH, '$..name', "$['a']['b']", '$.a[?(@.b==1 && @.c==2)]', '$.a[?(@.b=="${PROVIDER_DID}")]']) {
            expect(pathSyntaxError(path), path).toBeUndefined();
        }
    });

    it('is undefined for an empty path, which is not one to check: the claim is looked for by its name', () => {
        expect(pathSyntaxError('')).toBeUndefined();
        expect(pathSyntaxError('   ')).toBeUndefined();
    });

    it('says what is wrong with a path that cannot be read, in the words of the library, on one line', () => {
        const error = (path: string) => pathSyntaxError(path);

        expect(error('$[')).toContain('unexpected end of query');
        expect(error('roles')).toContain("expected '$'");
        expect(error('not a path')).toContain("expected '$'");
        expect(error('$.a[?(@.b ==)]')).toBeDefined();
        for (const path of ['$[', 'roles', 'not a path', '$.a[?(@.b ==)]']) {
            expect(error(path), path).not.toContain('\n');
        }
    });

    it('is the same judgement that makes a claim fail with an invalid path when a credential is checked', () => {
        for (const path of ['$[', 'roles', '$.a[?(@.b ==)]']) {
            const result = validateCredential(credential({}), { credentialsType: 'OperatorCredential', claims: [{ name: 'x', path, allowedValues: ['a'] }] });

            expect(pathSyntaxError(path), path).toBeDefined();
            expect(result.claims[0].status, path).toBe('badPath');
        }
    });
});

/**
 * Whether a path can only find one value depends on what `json-p3` builds from it, which its package does not document: this is what
 * stops an update of the library from changing how the claims are judged without anybody noticing.
 */
describe('isSingularPath', () => {
    const singular = (path: string) => isSingularPath(compile(path));

    it('is true for names and indexes only', () => {
        for (const path of ['$', '$.a', '$.a.b.c', "$['a']['b']", '$.a[0]', '$.a[-1].b', "$['a'][2]['b']"]) {
            expect(singular(path), path).toBe(true);
        }
    });

    it('is false when the path can find several places', () => {
        for (const path of ['$.a[*]', '$.*', '$..a', '$..*', '$.a[0,1]', "$['a','b']", '$.a[0:2]', '$.a[?(@.x)]', '$.a[?(@.x=="y")].b', '$.a[*].b']) {
            expect(singular(path), path).toBe(false);
        }
    });
});
