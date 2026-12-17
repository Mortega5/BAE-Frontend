import { FormField } from 'src/app/models/formFields/form-field.model';
import { DSP_ACCESS_FIELDS, DSP_DATA_FIELDS, dspFieldsNamed, withDspContext } from './dsp-field-context';

describe('the context of the fields of the DSP step', () => {
    const fields: FormField[] = [
        { type: 'string', name: 'upstreamAddress', label: 'a' },
        { type: 'select', name: 'transferType', label: 'b', options: [] },
        { type: 'code', name: 'targetSpecification', label: 'c', language: 'json', placeholder: '{"key": "value"}' },
        { type: 'string', name: 'other', label: 'd' },
    ] as FormField[];

    it('adds a hint where the format is not obvious and a help to the fields that need explaining', () => {
        const [upstream, transferType, , other] = withDspContext(fields);

        expect(upstream.hint).toBe('CREATE_PROD_SPEC._dsp_upstreamAddress_hint');
        expect(upstream.help).toBe('CREATE_PROD_SPEC._dsp_upstreamAddress_help');
        expect(transferType.hint).toBeUndefined();
        expect(transferType.help).toBe('CREATE_PROD_SPEC._dsp_transferType_help');
        expect(other.hint).toBeUndefined();
        expect(other.help).toBeUndefined();
    });

    it('gives the JSON fields an example in place of the generic one, and changes nothing else about the field', () => {
        const target = withDspContext(fields)[2] as any;

        expect(target.placeholder).toContain('AssetCollection');
        expect(target.language).toBe('json');
        expect(fields[2]).toEqual(expect.objectContaining({ placeholder: '{"key": "value"}' }));
    });

    it('splits the fields into the blocks of the step, keeping the order they had', () => {
        const named = withDspContext(fields);

        expect(dspFieldsNamed(named, DSP_DATA_FIELDS).map((f) => f.name)).toEqual(['upstreamAddress', 'transferType']);
        expect(dspFieldsNamed(named, DSP_ACCESS_FIELDS).map((f) => f.name)).toEqual(['targetSpecification']);
    });
});
