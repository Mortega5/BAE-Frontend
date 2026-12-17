import { FormControl } from '@angular/forms';
import { claimPath, ConfigModel, configText, credentialConfigValidator, emptyClaim, emptyConfig, isBrokenClaim, isNumberText, isoToLocal, localToIso, parseConfig, serializeConfig, } from './credential-config.codec';
import { toVerifierConfig } from './credential-schema';

/**
 * The dates are in the time zone of the machine that runs the tests, so what is expected of them is worked out here with `Date`, and not
 * written down: the tests say the same in Madrid, in UTC and on a build server.
 */
const pad = (value: number) => String(value).padStart(2, '0');
const localOf = (iso: string) => {
    const date = new Date(iso);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};
const utcOf = (local: string) => new Date(local).toISOString().replace(/\.\d{3}Z$/, 'Z');

const parsed = (value: unknown) => {
    const result = parseConfig(JSON.stringify(value));
    if (!result.ok)
        throw new Error(`not shown: ${result.reason}`);
    return result.model;
};
const reason = (text: string) => {
    const result = parseConfig(text);
    return result.ok ? undefined : result.reason;
};

const OPERATOR = {
    credentialsType: 'OperatorCredential',
    claims: [{ name: 'roles', path: '$.roles[?(@.target=="x")].names[*]', allowedValues: ['OPERATOR'] }],
};

describe('parseConfig', () => {
    it('reads the type, the validity and the claims into the fields of the form', () => {
        const model = parsed({
            credentialsType: 'CustomerCredential',
            validFor: { from: '2023-07-21T17:32:28Z', to: '2024-01-01T00:00:00Z' },
            claims: [{ name: 'roles', path: '$.roles[*]', allowedValues: ['GOLD', 'STANDARD'] }],
        });

        expect(model.credentialsType).toBe('CustomerCredential');
        expect(model.validFrom).toBe(localOf('2023-07-21T17:32:28Z'));
        expect(model.validTo).toBe(localOf('2024-01-01T00:00:00Z'));
        expect(model.validFromIso).toBe('2023-07-21T17:32:28Z');
        expect(model.validToIso).toBe('2024-01-01T00:00:00Z');
        expect(model.claims).toEqual([{ name: 'roles', path: '$.roles[*]', valueType: 'text', values: ['GOLD', 'STANDARD'], ref: [], target: '', rest: {} }]);
    });

    it('knows the kind of the allowed values: texts, numbers or booleans', () => {
        const model = parsed({
            credentialsType: 'T',
            claims: [
                { name: 'a', allowedValues: ['x'] },
                { name: 'b', allowedValues: [12, 1.5] },
                { name: 'c', allowedValues: [true, false] },
                { name: 'd', allowedValues: [] },
                { name: 'e' },
            ],
        });

        expect(model.claims.map((claim) => [claim.valueType, claim.values])).toEqual([
            ['text', ['x']], ['number', ['12', '1.5']], ['boolean', ['true', 'false']], ['text', []], ['text', []],
        ]);
    });

    it('reads what is missing as empty, so that the form shows it as something to fill in', () => {
        expect(parsed({})).toEqual(emptyConfig());
        expect(parsed({ claims: [{}] }).claims).toEqual([emptyClaim()]);
    });

    it('keeps every key that the form does not know, in the configuration, in validFor and in each claim', () => {
        const model = parsed({
            credentialsType: 'T', note: 'mine', extra: { a: [1] },
            validFor: { from: '2023-01-01T00:00:00Z', unit: 'days' },
            claims: [{ name: 'n', allowedValues: ['v'], comment: 'kept' }],
        });

        expect(model.rest).toEqual({ note: 'mine', extra: { a: [1] } });
        expect(model.validForRest).toEqual({ unit: 'days' });
        expect(model.claims[0].rest).toEqual({ comment: 'kept' });
    });

    it('shows a date in the time zone of whoever edits: with or without seconds, with milliseconds, in UTC or with an offset', () => {
        for (const iso of ['2023-07-21T17:32Z', '2023-07-21T17:32:28Z', '2023-07-21T17:32:28.000Z', '2023-07-21T17:32:28.123Z',
            '2023-07-21T17:32:28+02:00', '2023-07-21T17:32:28.5-05:30']) {
            expect(isoToLocal(iso), iso).toBe(localOf(iso));
        }
    });

    it('is the same instant in the field as in the configuration: UTC and an offset that mean the same show the same', () => {
        expect(isoToLocal('2023-07-21T15:32:28Z')).toBe(isoToLocal('2023-07-21T17:32:28+02:00'));
    });

    it('does not take as a date what has no time zone or no time, which would not say which instant it is', () => {
        for (const text of ['2023-07-21', '2023-07-21T17:32:28', '2023-07-21T17:32', 'yesterday', '2023-13-45T10:00:00Z', '']) {
            expect(isoToLocal(text), text).toBeUndefined();
        }
    });

    it('turns what the field has back into UTC, to the second', () => {
        expect(localToIso('2023-07-21T17:32')).toBe(utcOf('2023-07-21T17:32'));
        expect(localToIso('2023-07-21T17:32:28')).toBe(utcOf('2023-07-21T17:32:28'));
        expect(localToIso('2023-07-21T17:32:28')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
        expect(localToIso('not a date')).toBe('');
    });

    it('gets back the same instant from a date shown and written again (away from the hour that the clocks repeat)', () => {
        for (const iso of ['2023-07-21T17:32:28Z', '2024-01-15T08:00:00Z', '2024-06-30T23:59:59Z']) {
            expect(localToIso(isoToLocal(iso)!), iso).toBe(iso);
        }
    });

    it('says why it cannot show a configuration, which then stays in the JSON', () => {
        expect(reason('{nope')).toBe('invalidJson');
        expect(reason('[1]')).toBe('notObject');
        expect(reason('"text"')).toBe('notObject');
        expect(reason('{"credentialsType": 7}')).toBe('typeNotText');
        expect(reason('{"validFor": "always"}')).toBe('validForShape');
        expect(reason('{"validFor": {"from": "yesterday"}}')).toBe('validForDate');
        expect(reason('{"validFor": {"from": "2023-07-21"}}')).toBe('validForDate');
        expect(reason('{"validFor": {"from": "2023-07-21T17:32:28"}}')).toBe('validForDate');
        expect(reason('{"validFor": {"to": 5}}')).toBe('validForDate');
        expect(reason('{"validFor": {"from": "2023-07-21T17:32:28.123Z", "to": "2024-01-01T00:00:00+01:00"}}')).toBeUndefined();
        expect(reason('{"claims": {}}')).toBe('claimsShape');
        expect(reason('{"claims": ["a"]}')).toBe('claimShape');
        expect(reason('{"claims": [{"name": 3}]}')).toBe('claimShape');
        expect(reason('{"claims": [{"path": {}}]}')).toBe('claimShape');
        expect(reason('{"claims": [{"allowedValues": "x"}]}')).toBe('valuesShape');
        expect(reason('{"claims": [{"allowedValues": ["x", 1]}]}')).toBe('valuesShape');
        expect(reason('{"claims": [{"allowedValues": [{"a": 1}]}]}')).toBe('valuesShape');
        expect(reason('{"claims": [{"allowedValues": [null]}]}')).toBe('valuesShape');
    });
});

describe('serializeConfig', () => {
    const roundTrip = (value: unknown) => serializeConfig(parsed(value));

    it('writes back what was read, the example of a verifier configuration included', () => {
        expect(roundTrip(OPERATOR)).toEqual(OPERATOR);
    });

    it('writes numbers as numbers and booleans as booleans, not as texts', () => {
        const config = { credentialsType: 'T', claims: [{ name: 'n', allowedValues: [12, 1.5] }, { name: 'b', allowedValues: [true, false] }] };

        expect(roundTrip(config)).toEqual(config);
    });

    it('writes a date that was typed in the field in UTC, with seconds, whatever the field gave', () => {
        const model: ConfigModel = { ...emptyConfig(), credentialsType: 'T', validFrom: '2023-07-21T17:32', validTo: '2024-01-01T00:00:00' };

        expect(serializeConfig(model)['validFor']).toEqual({ from: utcOf('2023-07-21T17:32'), to: utcOf('2024-01-01T00:00:00') });
    });

    it('writes a date that was not edited exactly as the configuration had it: milliseconds, offset and all', () => {
        const config = { credentialsType: 'T', validFor: { from: '2023-07-21T17:32:28.123+02:00', to: '2024-01-01T00:00Z' } };

        expect(serializeConfig(parsed(config))['validFor']).toEqual(config.validFor);
    });

    it('writes the date of the field, in UTC, as soon as it is edited, and leaves the other one as it was', () => {
        const model = parsed({ credentialsType: 'T', validFor: { from: '2023-07-21T17:32:28.123+02:00', to: '2024-01-01T00:00:00+01:00' } });
        model.validFrom = '2023-08-01T09:00:00';

        expect(serializeConfig(model)['validFor']).toEqual({ from: utcOf('2023-08-01T09:00:00'), to: '2024-01-01T00:00:00+01:00' });
    });

    it('writes a date that is put back to what the original says as the original', () => {
        const original = '2023-07-21T17:32:28.123+02:00';
        const model = parsed({ credentialsType: 'T', validFor: { from: original } });
        model.validFrom = '2023-08-01T09:00:00';
        model.validFrom = localOf(original);

        expect(serializeConfig(model)['validFor']).toEqual({ from: original });
    });

    it('writes no date that was cleared, and no validFor when nothing is left of it', () => {
        const model = parsed({ credentialsType: 'T', validFor: { from: '2023-07-21T17:32:28Z' } });
        model.validFrom = '';

        expect(serializeConfig(model)['validFor']).toBeUndefined();
    });

    it('writes no validFor when there is none, and one with only what is set', () => {
        expect(serializeConfig({ ...emptyConfig(), credentialsType: 'T' })['validFor']).toBeUndefined();
        expect(serializeConfig({ ...emptyConfig(), credentialsType: 'T', validTo: '2024-01-01T00:00:00' })['validFor']).toEqual({ to: utcOf('2024-01-01T00:00:00') });
    });

    it('writes no path for a claim that has none, and always its allowed values', () => {
        const model: ConfigModel = { ...emptyConfig(), credentialsType: 'T', claims: [{ ...emptyClaim(), name: 'legacy', values: ['a'] }] };

        expect(serializeConfig(model)['claims']).toEqual([{ name: 'legacy', allowedValues: ['a'] }]);
    });

    it('takes nothing out: the keys the form does not know come back', () => {
        const config = {
            credentialsType: 'T', note: 'mine', extra: { a: [1] },
            validFor: { from: '2023-01-01T00:00:00Z', unit: 'days' },
            claims: [{ name: 'n', path: '$.p', allowedValues: ['v'], comment: 'kept' }],
        };

        expect(roundTrip(config)).toEqual(config);
    });

    it('is the text that the field keeps: JSON, two spaces', () => {
        expect(configText(parsed(OPERATOR))).toBe(JSON.stringify(OPERATOR, null, 2));
    });

    it('writes a configuration without claims as an empty list of them', () => {
        expect(roundTrip({ credentialsType: 'T' })).toEqual({ credentialsType: 'T', claims: [] });
    });
});

describe('isNumberText', () => {
    it('is true for what Number reads as a finite number, and not for the empty text or for words', () => {
        for (const text of ['0', '12', '-3', '1.5', '1e3', ' 7 '])
            expect(isNumberText(text), text).toBe(true);
        for (const text of ['', '  ', 'abc', '1,5', 'NaN', 'Infinity'])
            expect(isNumberText(text), text).toBe(false);
    });
});

describe('credentialConfigValidator', () => {
    const errors = (value: unknown) => credentialConfigValidator(new FormControl(value));

    it('has nothing to say about an empty field: "required" says that', () => {
        expect(errors('')).toBeNull();
        expect(errors('   ')).toBeNull();
        expect(errors(null)).toBeNull();
    });

    it('says what is wrong: not JSON, not an object, no type, a type that is too long', () => {
        expect(errors('{nope')).toEqual({ invalidJson: true });
        expect(errors('[1]')).toEqual({ notObject: true });
        expect(errors('null')).toEqual({ notObject: true });
        expect(errors('{}')).toEqual({ missingType: true });
        expect(errors('{"credentialsType": "  "}')).toEqual({ missingType: true });
        expect(errors('{"credentialsType": 5}')).toEqual({ missingType: true });
        expect(errors(`{"credentialsType": "${'x'.repeat(201)}"}`)).toEqual({ typeTooLong: true });
    });

    it('accepts a configuration with a type, whatever else it has', () => {
        expect(errors('{"credentialsType": "T"}')).toBeNull();
        expect(errors('{"credentialsType": "T", "anything": [1, null, {"a": true}]}')).toBeNull();
    });
});

describe('the description of the credential', () => {
    const SCHEMA = [
        { name: 'email', type: 'string' },
        { name: 'roles', type: 'role' },
        { name: 'tags', type: 'array', items: { type: 'string' } },
    ];
    const WITH_SCHEMA = {
        credentialsType: 'OperatorCredential',
        format: 'dc+sd-jwt',
        basePath: '$',
        schema: SCHEMA,
        claims: [
            { name: 'roles', path: '$.roles[?(@.target=="did:web:a")].names[*]', allowedValues: ['seller'], ref: ['roles'], target: 'did:web:a' },
        ],
    };

    it('is read, with the way each claim was chosen', () => {
        const model = parsed(WITH_SCHEMA);
        expect(model.format).toBe('dc+sd-jwt');
        expect(model.basePath).toBe('$');
        expect(model.schema).toEqual(SCHEMA as ConfigModel['schema']);
        expect(model.claims[0].ref).toEqual(['roles']);
        expect(model.claims[0].target).toBe('did:web:a');
        expect(model.rest).toEqual({});
    });

    it('is empty in a configuration that has none, and the claims are the seller\'s own', () => {
        const model = parsed(OPERATOR);
        expect(model.format).toBe('');
        expect(model.basePath).toBe('');
        expect(model.schema).toEqual([]);
        expect(model.claims[0].ref).toEqual([]);
        expect(serializeConfig(model)).toEqual(OPERATOR);
    });

    it('is written back as it was read', () => {
        expect(serializeConfig(parsed(WITH_SCHEMA))).toEqual(WITH_SCHEMA);
    });

    it('works out the path of a claim from it, whatever the path said', () => {
        const model = parsed(WITH_SCHEMA);
        model.claims[0].target = '';
        expect(serializeConfig(model)['claims']).toEqual([
            { name: 'roles', path: '$.roles[*].names[*]', allowedValues: ['seller'], ref: ['roles'] },
        ]);
    });

    it('starts the paths from the base path, and from $ when there is none', () => {
        const model = parsed({ ...WITH_SCHEMA, basePath: '$.data', claims: [{ name: 'e', ref: ['email'], allowedValues: ['a'] }] });
        expect((serializeConfig(model)['claims'] as {
            path: string;
        }[])[0].path).toBe('$.data.email');
        model.basePath = '';
        expect((serializeConfig(model)['claims'] as {
            path: string;
        }[])[0].path).toBe('$.email');
        expect('basePath' in serializeConfig(model)).toBe(false);
    });

    it('keeps the path a claim had when what it leads to is gone, and says it is broken', () => {
        const model = parsed(WITH_SCHEMA);
        model.schema = model.schema.filter((node) => node.name !== 'roles');
        expect(isBrokenClaim(model, model.claims[0])).toBe(true);
        expect(claimPath(model, model.claims[0])).toBeUndefined();
        expect((serializeConfig(model)['claims'] as {
            path: string;
        }[])[0].path).toBe('$.roles[?(@.target=="did:web:a")].names[*]');
    });

    it('does not take a claim with a path of its own as broken', () => {
        const model = parsed({ ...WITH_SCHEMA, claims: [{ name: 'x', path: '$.anything', allowedValues: [] }] });
        expect(isBrokenClaim(model, model.claims[0])).toBe(false);
        expect(claimPath(model, model.claims[0])).toBe('$.anything');
    });

    it('is not written when it is empty', () => {
        const out = serializeConfig(emptyConfig());
        expect('format' in out).toBe(false);
        expect('basePath' in out).toBe(false);
        expect('schema' in out).toBe(false);
    });

    it('is sent to the verifier as the plain configuration', () => {
        expect(toVerifierConfig(serializeConfig(parsed(WITH_SCHEMA)))).toEqual({
            credentialsType: 'OperatorCredential',
            claims: [{ name: 'roles', path: '$.roles[?(@.target=="did:web:a")].names[*]', allowedValues: ['seller'] }],
        });
    });

    it('goes to the JSON when the form cannot show it', () => {
        expect(reason(JSON.stringify({ ...WITH_SCHEMA, format: 5 }))).toBe('formatShape');
        expect(reason(JSON.stringify({ ...WITH_SCHEMA, basePath: 'data' }))).toBe('basePathShape');
        expect(reason(JSON.stringify({ ...WITH_SCHEMA, basePath: 5 }))).toBe('basePathShape');
        expect(reason(JSON.stringify({ ...WITH_SCHEMA, schema: 'x' }))).toBe('schemaShape');
        expect(reason(JSON.stringify({ ...WITH_SCHEMA, schema: [{ name: 'a', type: 'date' }] }))).toBe('schemaShape');
        expect(reason(JSON.stringify({ ...WITH_SCHEMA, claims: [{ name: 'a', ref: 'roles' }] }))).toBe('claimShape');
        expect(reason(JSON.stringify({ ...WITH_SCHEMA, claims: [{ name: 'a', ref: [1] }] }))).toBe('claimShape');
        expect(reason(JSON.stringify({ ...WITH_SCHEMA, claims: [{ name: 'a', target: 5 }] }))).toBe('claimShape');
    });
});
