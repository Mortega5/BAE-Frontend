import { compile, JSONValue } from 'json-p3';
import { CREDENTIAL_FORMATS, defaultBasePath, hasRole, isReservedName, isSchema, isValidBasePath, nodeAt, nodeProblem, pathOf, SchemaNode, schemaHasProblems, toVerifierConfig, valueTypeOfNode, } from './credential-schema';

/** The claims of a credential, as the verifier evaluates a path on them. Synthetic values. */
const SUBJECT = {
    email: 'employee@example.org',
    'full name': 'An Employee',
    cnf: { jwk: { crv: 'P-256' } },
    roles: [
        { names: ['seller', 'admin'], target: 'did:web:a' },
        { names: ['consumer'], target: 'did:web:b' },
    ],
    tags: ['x', 'y'],
    orgs: [{ name: 'one', tags: ['t1'] }, { name: 'two', tags: ['t2', 't3'] }],
    matrix: [[1, 2], [3]],
};

const SCHEMA: SchemaNode[] = [
    { name: 'email', type: 'string' },
    { name: 'full name', type: 'string' },
    { name: 'cnf', type: 'object', children: [{ name: 'jwk', type: 'object', children: [{ name: 'crv', type: 'string' }] }] },
    { name: 'roles', type: 'role' },
    { name: 'tags', type: 'array', items: { type: 'string' } },
    {
        name: 'orgs',
        type: 'array',
        items: { type: 'object', children: [{ name: 'name', type: 'string' }, { name: 'tags', type: 'array', items: { type: 'string' } }] },
    },
    { name: 'matrix', type: 'array', items: { type: 'array', items: { type: 'number' } } },
    { name: 'active', type: 'boolean' },
];

/** What a path selects on the credential: the check that the path says what the description meant. */
const select = (path: string | undefined, base: unknown = SUBJECT): unknown[] => {
    if (path === undefined)
        throw new Error('no path');
    return compile(path).find(base as JSONValue).map((node) => node.value);
};

describe('pathOf', () => {
    it('reaches a field of the credential', () => {
        expect(pathOf('$', SCHEMA, ['email'])).toBe('$.email');
        expect(select(pathOf('$', SCHEMA, ['email']))).toEqual(['employee@example.org']);
    });

    it('goes through objects', () => {
        const path = pathOf('$', SCHEMA, ['cnf', 'jwk', 'crv']);
        expect(path).toBe('$.cnf.jwk.crv');
        expect(select(path)).toEqual(['P-256']);
    });

    it('writes a name that is not an identifier between brackets', () => {
        const path = pathOf('$', SCHEMA, ['full name']);
        expect(path).toBe("$['full name']");
        expect(select(path)).toEqual(['An Employee']);
    });

    it('escapes the quote of a name', () => {
        const path = pathOf('$', [{ name: "it's", type: 'string' }], ["it's"]);
        expect(path).toBe("$['it\\'s']");
        expect(select(path, { "it's": 'yes' })).toEqual(['yes']);
    });

    it('crosses a list of values with [*]', () => {
        const path = pathOf('$', SCHEMA, ['tags']);
        expect(path).toBe('$.tags[*]');
        expect(select(path)).toEqual(['x', 'y']);
    });

    it('crosses a list of objects and goes on to its fields', () => {
        expect(select(pathOf('$', SCHEMA, ['orgs', 'name']))).toEqual(['one', 'two']);
        expect(pathOf('$', SCHEMA, ['orgs', 'tags'])).toBe('$.orgs[*].tags[*]');
        expect(select(pathOf('$', SCHEMA, ['orgs', 'tags']))).toEqual(['t1', 't2', 't3']);
    });

    it('crosses a list of lists once per level', () => {
        const path = pathOf('$', SCHEMA, ['matrix']);
        expect(path).toBe('$.matrix[*][*]');
        expect(select(path)).toEqual([1, 2, 3]);
    });

    it('starts from the base path it is given', () => {
        const path = pathOf('$.data.person', [{ name: 'email', type: 'string' }], ['email']);
        expect(path).toBe('$.data.person.email');
        expect(select(path, { data: { person: { email: 'a@b.c' } } })).toEqual(['a@b.c']);
    });

    describe('role', () => {
        it('is every role of the credential without a target', () => {
            const path = pathOf('$', SCHEMA, ['roles']);
            expect(path).toBe('$.roles[*].names[*]');
            expect(select(path)).toEqual(['seller', 'admin', 'consumer']);
        });

        it('is the roles of one target with it', () => {
            const path = pathOf('$', SCHEMA, ['roles'], 'did:web:a');
            expect(path).toBe('$.roles[?(@.target=="did:web:a")].names[*]');
            expect(select(path)).toEqual(['seller', 'admin']);
        });

        it('ignores the spaces around the target, and takes an empty one as none', () => {
            expect(pathOf('$', SCHEMA, ['roles'], '  did:web:b ')).toBe('$.roles[?(@.target=="did:web:b")].names[*]');
            expect(pathOf('$', SCHEMA, ['roles'], '   ')).toBe('$.roles[*].names[*]');
        });

        it('escapes what would close the text of the target', () => {
            const path = pathOf('$', SCHEMA, ['roles'], 'a"b\\c');
            expect(path).toBe('$.roles[?(@.target=="a\\"b\\\\c")].names[*]');
            expect(select(path, { roles: [{ target: 'a"b\\c', names: ['ok'] }] })).toEqual(['ok']);
        });
    });

    describe('what it cannot work out', () => {
        it('has nothing for an empty reference', () => {
            expect(pathOf('$', SCHEMA, [])).toBeUndefined();
        });

        it('has nothing for a name that is not in the description', () => {
            expect(pathOf('$', SCHEMA, ['nothing'])).toBeUndefined();
            expect(pathOf('$', SCHEMA, ['cnf', 'nothing'])).toBeUndefined();
            expect(pathOf('$', SCHEMA, ['email', 'inside'])).toBeUndefined();
        });

        it('has nothing for what is not a value: an object, a list of objects', () => {
            expect(pathOf('$', SCHEMA, ['cnf'])).toBeUndefined();
            expect(pathOf('$', SCHEMA, ['cnf', 'jwk'])).toBeUndefined();
            expect(pathOf('$', SCHEMA, ['orgs'])).toBeUndefined();
        });
    });
});

describe('nodeAt', () => {
    it('finds a node by its names, going into the lists', () => {
        expect(nodeAt(SCHEMA, ['cnf', 'jwk', 'crv'])?.type).toBe('string');
        expect(nodeAt(SCHEMA, ['orgs', 'name'])?.type).toBe('string');
        expect(nodeAt(SCHEMA, ['nothing'])).toBeUndefined();
    });
});

describe('valueTypeOfNode', () => {
    it('is the kind of the values that a node takes', () => {
        expect(valueTypeOfNode({ type: 'string' })).toBe('text');
        expect(valueTypeOfNode({ type: 'number' })).toBe('number');
        expect(valueTypeOfNode({ type: 'boolean' })).toBe('boolean');
        expect(valueTypeOfNode({ type: 'role' })).toBe('text');
    });

    it('is the one of the elements for a list', () => {
        expect(valueTypeOfNode({ type: 'array', items: { type: 'number' } })).toBe('number');
        expect(valueTypeOfNode({ type: 'array', items: { type: 'array', items: { type: 'boolean' } } })).toBe('boolean');
    });

    it('is none for an object or a list of objects', () => {
        expect(valueTypeOfNode({ type: 'object', children: [] })).toBeUndefined();
        expect(valueTypeOfNode({ type: 'array', items: { type: 'object', children: [] } })).toBeUndefined();
    });
});

describe('isSchema', () => {
    it('accepts a description with every type', () => {
        expect(isSchema(SCHEMA)).toBe(true);
        expect(isSchema([])).toBe(true);
    });

    it('refuses what the form could not show', () => {
        expect(isSchema('x')).toBe(false);
        expect(isSchema({})).toBe(false);
        expect(isSchema([{ type: 'string' }])).toBe(false);
        expect(isSchema([{ name: 'a', type: 'date' }])).toBe(false);
        expect(isSchema([{ name: 'a', type: 'object' }])).toBe(false);
        expect(isSchema([{ name: 'a', type: 'array' }])).toBe(false);
        expect(isSchema([{ name: 'a', type: 'string', children: [] }])).toBe(false);
        expect(isSchema([{ name: 'a', type: 'array', items: { type: 'object', children: [{ type: 'string' }] } }])).toBe(false);
    });
});

describe('formats', () => {
    it('offers the ones the verifier reads, and not mso_mdoc', () => {
        const ids = CREDENTIAL_FORMATS.map((format) => format.id);
        expect(ids).toEqual(['dc+sd-jwt', 'jwt_vc_json', 'vc+jwt', 'ldp_vc', 'vc+sd-jwt']);
        expect(ids).not.toContain('mso_mdoc');
    });

    it('starts the paths from $ in all of them, and when the format is not known', () => {
        for (const format of CREDENTIAL_FORMATS)
            expect(defaultBasePath(format.id)).toBe('$');
        expect(defaultBasePath('other')).toBe('$');
        expect(defaultBasePath('')).toBe('$');
    });

    it('reserves the names that the path cannot reach', () => {
        expect(isReservedName('dc+sd-jwt', 'iss')).toBe(true);
        expect(isReservedName('dc+sd-jwt', 'sub')).toBe(false);
        expect(isReservedName('jwt_vc_json', 'id')).toBe(true);
        expect(isReservedName('jwt_vc_json', 'iss')).toBe(false);
        expect(isReservedName('', 'id')).toBe(false);
    });

    it('asks a base path to start from the claims', () => {
        expect(isValidBasePath('$')).toBe(true);
        expect(isValidBasePath('$.data.person')).toBe(true);
        expect(isValidBasePath("$['a b']")).toBe(true);
        expect(isValidBasePath('')).toBe(false);
        expect(isValidBasePath('data')).toBe(false);
        expect(isValidBasePath('$data')).toBe(false);
    });
});

describe('toVerifierConfig', () => {
    it('keeps what the other side expects and nothing else', () => {
        const stored = {
            credentialsType: 'OperatorCredential',
            format: 'dc+sd-jwt',
            basePath: '$',
            schema: [{ name: 'roles', type: 'role' }],
            validFor: { from: '2026-01-01T00:00:00Z', to: '2027-01-01T00:00:00Z', note: 'x' },
            claims: [{ name: 'roles', path: '$.roles[*].names[*]', allowedValues: ['seller'], ref: ['roles'], target: 'did:web:a', note: 'y' }],
            other: true,
        };
        expect(toVerifierConfig(stored)).toEqual({
            credentialsType: 'OperatorCredential',
            validFor: { from: '2026-01-01T00:00:00Z', to: '2027-01-01T00:00:00Z' },
            claims: [{ name: 'roles', path: '$.roles[*].names[*]', allowedValues: ['seller'] }],
        });
    });

    it('leaves out what the configuration does not have', () => {
        expect(toVerifierConfig({ credentialsType: 'X' })).toEqual({ credentialsType: 'X' });
        expect(toVerifierConfig({ credentialsType: 'X', validFor: {}, claims: [{ name: 'a' }] })).toEqual({
            credentialsType: 'X',
            claims: [{ name: 'a', allowedValues: [] }],
        });
    });
});

describe('the names of the description', () => {
    const field = (name: string, type: SchemaNode['type'] = 'string'): SchemaNode => ({ name, type });

    it('says that a name is empty', () => {
        const nodes = [field(''), field('  ')];
        expect(nodeProblem('', nodes, nodes[0], true)).toBe('empty');
        expect(nodeProblem('', nodes, nodes[1], true)).toBe('empty');
    });

    it('says that a name is taken by another field of the same level', () => {
        const nodes = [field('a'), field('a'), field('b')];
        expect(nodeProblem('', nodes, nodes[0], true)).toBe('duplicate');
        expect(nodeProblem('', nodes, nodes[2], true)).toBeUndefined();
    });

    it('says that the format does not let a path reach a name, only at the top level', () => {
        const nodes = [field('iss')];
        expect(nodeProblem('dc+sd-jwt', nodes, nodes[0], true)).toBe('reserved');
        expect(nodeProblem('dc+sd-jwt', nodes, nodes[0], false)).toBeUndefined();
        expect(nodeProblem('jwt_vc_json', nodes, nodes[0], true)).toBeUndefined();
    });

    it('looks into objects and the objects of lists', () => {
        expect(schemaHasProblems('', SCHEMA)).toBe(false);
        const inObject: SchemaNode[] = [{ name: 'o', type: 'object', children: [field('x'), field('x')] }];
        expect(schemaHasProblems('', inObject)).toBe(true);
        const inList: SchemaNode[] = [{ name: 'l', type: 'array', items: { type: 'object', children: [field('')] } }];
        expect(schemaHasProblems('', inList)).toBe(true);
        expect(schemaHasProblems('dc+sd-jwt', [field('exp')])).toBe(true);
    });

    it('knows whether the description has the role shortcut', () => {
        expect(hasRole(SCHEMA)).toBe(true);
        expect(hasRole([field('a')])).toBe(false);
    });
});
