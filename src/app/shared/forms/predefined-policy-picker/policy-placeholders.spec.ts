import { PolicyPlaceholder } from 'src/app/models/policy-template.model';
import { fillPlaceholders, placeholderMismatches, tokensOf, valueFitsType } from './policy-placeholders';

const text = (key: string): PolicyPlaceholder => ({ key, name: key, type: 'string' });
const number = (key: string): PolicyPlaceholder => ({ key, name: key, type: 'number' });
const flag = (key: string): PolicyPlaceholder => ({ key, name: key, type: 'boolean' });

describe('fillPlaceholders', () => {
    it('replaces the token inside a longer text, as text', () => {
        const out = fillPlaceholders({ 'odrl:uid': 'urn:{{ID}}:v{{N}}' }, [text('ID'), number('N')], { ID: 'abc', N: 3 });

        expect(out).toEqual({ 'odrl:uid': 'urn:abc:v3' });
    });

    it('gives the JSON type of the placeholder when the whole text is the token', () => {
        const out = fillPlaceholders({ max: '{{MAX}}', on: '{{ON}}', who: '{{WHO}}', typed: '{{TYPED}}' }, [number('MAX'), flag('ON'), text('WHO'), number('TYPED')], { MAX: '5', ON: 'true', WHO: '7', TYPED: 2.5 });

        expect(out).toEqual({ max: 5, on: true, who: '7', typed: 2.5 });
    });

    it('goes through lists and nested objects, and never changes a key', () => {
        const out = fillPlaceholders({ '{{KEY}}': { list: ['{{A}}', { deep: 'x {{A}}' }] } }, [text('A')], { A: 'v' });

        expect(out).toEqual({ '{{KEY}}': { list: ['v', { deep: 'x v' }] } });
    });

    it('leaves a token with no value, and what it does not know, as it is', () => {
        const out = fillPlaceholders({ a: '{{A}}', b: '{{B}}', c: 1, d: null, e: true }, [text('A')], { B: 'x' });

        expect(out).toEqual({ a: '{{A}}', b: '{{B}}', c: 1, d: null, e: true });
    });

    it('does not change the policy that is given', () => {
        const policy = { a: ['{{A}}'] };

        fillPlaceholders(policy, [text('A')], { A: 'v' });

        expect(policy).toEqual({ a: ['{{A}}'] });
    });

    it('writes a value that looks like a token as plain text, once', () => {
        const out = fillPlaceholders({ a: 'x {{A}}', b: '{{B}}' }, [text('A'), text('B')], { A: '{{B}}', B: '$&' });

        expect(out).toEqual({ a: 'x {{B}}', b: '$&' });
    });
});

describe('values that do not fit the type', () => {
    it('are left as the token, instead of becoming a null or a NaN', () => {
        const out = fillPlaceholders({ n: '{{N}}', b: 'is {{B}}', d: '{{D}}', ok: '{{T}}' }, [number('N'), flag('B'), { key: 'D', name: 'D', type: 'xsd:date' }, text('T')], { N: 'abc', B: 'maybe', D: '2026-13-45', T: 'anything' });

        expect(out).toEqual({ n: '{{N}}', b: 'is {{B}}', d: '{{D}}', ok: 'anything' });
    });

    it('says what fits each type', () => {
        expect(valueFitsType('number', '5')).toBe(true);
        expect(valueFitsType('number', ' ')).toBe(false);
        expect(valueFitsType('number', 'abc')).toBe(false);
        expect(valueFitsType('boolean', 'true')).toBe(true);
        expect(valueFitsType('boolean', 'yes')).toBe(false);
        expect(valueFitsType('xsd:date', '2026-12-03')).toBe(true);
        expect(valueFitsType('xsd:date', '03/12/2026')).toBe(false);
        expect(valueFitsType('string', '')).toBe(true);
    });
});

describe('tokensOf', () => {
    it('lists each token once, in order', () => {
        expect(tokensOf('{{B}} {{A}} {{B}} {x} {{ }}')).toEqual(['B', 'A', ' ']);
    });
});

describe('placeholderMismatches', () => {
    it('is empty when every token has its placeholder and the other way round', () => {
        expect(placeholderMismatches('{"a":"{{A}}","b":"{{B}}"}', [text('A'), text('B')])).toEqual([]);
    });

    it('says what is wrong', () => {
        expect(placeholderMismatches('{"a":"{{A}}","b":"{{low}}"}', [text('A'), text('A'), text('Z')])).toEqual([
            { key: 'low', problem: 'invalid' },
            { key: 'A', problem: 'duplicated' },
            { key: 'Z', problem: 'unused' }
        ]);
        expect(placeholderMismatches('{"a":"{{A}}"}', [])).toEqual([{ key: 'A', problem: 'undefined' }]);
    });
});
