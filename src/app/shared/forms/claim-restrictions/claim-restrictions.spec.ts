import { environment } from 'src/environments/environment';
import { ClaimRestriction, claimsOf, OPERATORS_BY_TYPE, restrictionsOf, ROLES_PATH, withoutOrphans, withRestrictions } from './claim-restrictions';

const STRING_OPERATORS = OPERATORS_BY_TYPE.string;

// The policy is an open JSON document: the tests walk into it freely.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const wr = (...args: Parameters<typeof withRestrictions>) => withRestrictions(...args) as Record<string, any>;

describe('claim restrictions', () => {
    const root = environment.CREDENTIAL_CLAIMS_ROOT;
    const role: ClaimRestriction = { path: `${root}.role`, operator: 'odrl:eq', value: 'admin' };
    const policy = (): Record<string, any> => ({ '@type': 'odrl:Policy', 'odrl:permission': { 'odrl:action': { '@id': 'odrl:read' } } });
    const own = { '@type': 'odrl:Constraint', 'odrl:leftOperand': 'odrl:dateTime', 'odrl:operator': { '@id': 'odrl:lt' }, 'odrl:rightOperand': '2030-01-01' };

    describe('the claims a policy can restrict by', () => {
        it('reads a schema given as one field and a path given as a list', () => {
            const config = { schema: { name: 'roles', type: 'role' }, claims: [{ name: 'roles', path: ['$.roles[*].names[*]'], allowedValues: 'OPERATOR' }] };
            expect(claimsOf(config).map(claim => claim.path)).toEqual(['$.roles']);
        });

        it('are the ones of the configuration, read where the credential is in the token the buyer presents', () => {
            const config = { credentialsType: 'Op', claims: [{ name: 'role', path: '$.role', allowedValues: ['admin', 'user'] }, { name: 'org', path: '$.org.id' }] };

            expect(claimsOf(config)).toEqual([
                { name: 'role', path: `${root}.role`, allowedValues: ['admin', 'user'], type: 'string', list: false, operators: STRING_OPERATORS },
                { name: 'org', path: `${root}.org.id`, allowedValues: [], type: 'string', list: false, operators: STRING_OPERATORS },
            ]);
        });

        it('are also the fields of the description of the credential, and its roles, which are only asked whether they have a name', () => {
            const config = { credentialsType: 'LegalPersonCredential', format: 'dc+sd-jwt', schema: [{ name: 'email', type: 'string' }, { name: 'roles', type: 'role' }], claims: [] };

            expect(claimsOf(config)).toEqual([
                { name: 'email', path: `${root}.email`, allowedValues: [], type: 'string', list: false, operators: STRING_OPERATORS },
                { name: 'roles', path: ROLES_PATH, allowedValues: [], type: 'string', list: true, operators: ['odrl:hasPart'] },
            ]);
        });

        it('read the role names of a claim as the roles of the token', () => {
            const config = { credentialsType: 'LegalPersonCredential', claims: [{ name: 'roles', path: '$.roles[*].names[*]', allowedValues: ['OPERATOR'] }] };

            expect(claimsOf(config)).toEqual([{ name: 'roles', path: ROLES_PATH, allowedValues: ['OPERATOR'], type: 'string', list: true, operators: ['odrl:hasPart'] }]);
        });

        it('offer the operators of what the claim holds: text, numbers, booleans and lists each have their own', () => {
            const config = {
                format: 'dc+sd-jwt',
                schema: [
                    { name: 'email', type: 'string' }, { name: 'employees', type: 'number' }, { name: 'active', type: 'boolean' },
                    { name: 'scores', type: 'array', items: { type: 'number' } },
                ],
            };
            const [email, employees, active, scores] = claimsOf(config);

            expect(email.operators).toEqual(OPERATORS_BY_TYPE.string);
            expect(email.operators).toContain('odrl:regex');
            expect(email.operators).not.toContain('odrl:hasPart');
            expect(employees).toEqual(expect.objectContaining({ type: 'number', list: false }));
            expect(employees.operators).toEqual(expect.arrayContaining(['odrl:gt', 'odrl:gteq', 'odrl:lt', 'odrl:lteq']));
            expect(employees.operators).not.toContain('odrl:regex');
            expect(active.operators).toEqual(['odrl:eq', 'odrl:neq']);
            expect(active.allowedValues).toEqual(['true', 'false']);
            expect(scores).toEqual(expect.objectContaining({ type: 'number', list: true, operators: ['odrl:hasPart'] }));
        });

        it('take the type of a listed claim from the values it allows', () => {
            const config = { claims: [{ name: 'level', path: '$.level', allowedValues: [1, 2] }, { name: 'ok', path: '$.ok', allowedValues: [true] }, { name: 'kind', path: '$.kind', allowedValues: ['a'] }] };

            expect(claimsOf(config).map(claim => claim.type)).toEqual(['number', 'boolean', 'string']);
            expect(claimsOf(config)[0].allowedValues).toEqual(['1', '2']);
        });

        it('include the lists of plain values, which are read whole and only asked whether they have a value', () => {
            const config = { format: 'dc+sd-jwt', schema: [{ name: 'groups', type: 'array', items: { type: 'string' } }], claims: [{ name: 'tags', path: '$.tags[*]' }] };
            expect(claimsOf(config)).toEqual([
                { name: 'groups', path: `${root}.groups`, allowedValues: [], type: 'string', list: true, operators: ['odrl:hasPart'] },
                { name: 'tags', path: `${root}.tags`, allowedValues: [], type: 'string', list: true, operators: ['odrl:hasPart'] },
            ]);
        });
        it('do not repeat a claim that the description and the list both have', () => {
            const config = { schema: [{ name: 'email', type: 'string' }], claims: [{ name: 'email', path: '$.email', allowedValues: ['a@b.c'] }] };

            expect(claimsOf(config)).toHaveLength(1);
        });

        it('leave out the ones whose path the PAP cannot read: with an index or a filter', () => {
            const config = { claims: [{ name: 'a', path: '$.roles[0]' }, { name: 'b', path: '$.roles[?(@.target=="x")].names[*]' }, { name: 'c', path: '$.ok' }] };

            expect(claimsOf(config).map(claim => claim.name)).toEqual(['c']);
        });

        it('are none without a configuration or without claims', () => {
            expect(claimsOf(undefined)).toEqual([]);
            expect(claimsOf({ credentialsType: 'Op' })).toEqual([]);
            expect(claimsOf({ claims: 'x' })).toEqual([]);
        });
    });

    describe('written in a policy', () => {
        it('are a constraint of the permission on the claim of the token', () => {
            expect(wr(policy(), [role])['odrl:permission']['odrl:constraint']).toEqual({
                '@type': 'odrl:Constraint',
                'http:jwtValue': `${root}.role`,
                'odrl:operator': { '@id': 'odrl:eq' },
                'odrl:rightOperand': 'admin',
            });
        });

        it('are read back from it', () => {
            const other: ClaimRestriction = { path: `${root}.org`, operator: 'odrl:isAnyOf', value: ['a', 'b'] };

            expect(restrictionsOf(wr(policy(), [role, other]))).toEqual([role, other]);
        });

        it('are and-ed with what the permission already asks for, which they never replace', () => {
            const base = policy();
            base['odrl:permission']['odrl:constraint'] = own;

            const constraint = wr(base, [role])['odrl:permission']['odrl:constraint'];

            expect(constraint['odrl:and']).toHaveLength(2);
            expect(constraint['odrl:and'][0]).toEqual(own);
        });

        it('go away leaving what was not a claim, and a permission without conditions has none again', () => {
            const base = policy();
            base['odrl:permission']['odrl:constraint'] = own;

            expect(wr(wr(base, [role]), [])['odrl:permission']['odrl:constraint']).toEqual(own);
            expect(wr(wr(policy(), [role]), [])['odrl:permission']).toEqual(policy()['odrl:permission']);
        });

        it('are written in every permission', () => {
            const two = { ...policy(), 'odrl:permission': [policy()['odrl:permission'], policy()['odrl:permission']] };

            const written = wr(two, [role]);

            expect(written['odrl:permission'].map((p: any) => p['odrl:constraint']['http:jwtValue'])).toEqual([`${root}.role`, `${root}.role`]);
        });

        it('leave a policy without permission as it is', () => {
            expect(wr({ '@type': 'odrl:Policy' }, [role])).toEqual({ '@type': 'odrl:Policy' });
            expect(restrictionsOf(undefined)).toEqual([]);
        });
    });

    describe('the roles', () => {
        const roleRestriction: ClaimRestriction = { path: ROLES_PATH, operator: 'odrl:hasPart', value: 'OPERATOR' };

        it('are asked of the roles at the root of the token, like any claim', () => {
            expect(wr(policy(), [roleRestriction])['odrl:permission']['odrl:constraint']).toEqual({
                '@type': 'odrl:Constraint',
                'http:jwtValue': ROLES_PATH,
                'odrl:operator': { '@id': 'odrl:hasPart' },
                'odrl:rightOperand': 'OPERATOR',
            });
        });

        it('are read back next to another claim', () => {
            expect(restrictionsOf(wr(policy(), [role, roleRestriction]))).toEqual([role, roleRestriction]);
        });
    });

    describe('the conditions of a claim the configuration no longer has', () => {
        it('are the ones that go', () => {
            const org: ClaimRestriction = { path: `${root}.org`, operator: 'odrl:eq', value: 'x' };

            expect(withoutOrphans([role, org], claimsOf({ claims: [{ name: 'role', path: '$.role' }] }))).toEqual([role]);
            expect(withoutOrphans([role, org], [])).toEqual([]);
        });
    });
});
