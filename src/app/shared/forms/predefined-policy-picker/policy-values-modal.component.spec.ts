import { PolicyPlaceholder } from 'src/app/models/policy-template.model';
import { fieldOfPlaceholder } from './policy-values-modal.component';

const one = (type: PolicyPlaceholder['type'], extra: Partial<PolicyPlaceholder> = {}): PolicyPlaceholder => ({ key: 'K', name: 'Name', type, ...extra });

describe('fieldOfPlaceholder', () => {
    it('asks each type with its own input, the name as the label and the description as the help', () => {
        expect(fieldOfPlaceholder(one('string', { description: 'Help' }))).toEqual(expect.objectContaining({ type: 'string', name: 'K', label: 'Name', hint: 'Help', required: true }));
        expect(fieldOfPlaceholder(one('number')).type).toBe('number');
        expect(fieldOfPlaceholder(one('xsd:date')).type).toBe('date');
    });

    it('is a choice when there are options, whatever the type', () => {
        const field = fieldOfPlaceholder(one('number', { options: ['1', '5'] })) as any;

        expect(field.type).toBe('select');
        expect(field.options.map((option: any) => option.value)).toEqual(['1', '5']);
    });

    it('is a toggle for a boolean, which is always filled', () => {
        expect(fieldOfPlaceholder(one('boolean'))).toEqual(expect.objectContaining({ type: 'boolean', defaultValue: false }));
        expect((fieldOfPlaceholder(one('boolean')) as any).required).toBeUndefined();
    });
});
