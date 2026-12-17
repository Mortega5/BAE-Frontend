import { characteristicRoleOfStep, characteristicsToItems, dataspaceCharacteristics, editableCharacteristics, isDataSpaceCharacteristicType, replaceCharacteristics } from './product-spec-characteristics';

describe('product spec characteristics', () => {
    const metadata = { id: 'm', name: 'License', configurable: false, valueType: 'string', productSpecCharacteristicValue: [{ value: 'MIT' }] } as any;
    const option = { id: 'o', name: 'Seats', configurable: true, valueType: 'number', productSpecCharacteristicValue: [] } as any;
    const unsaid = { id: 'u', name: 'Unsaid', valueType: 'string', productSpecCharacteristicValue: [] } as any;
    const policy = { id: 'p', name: 'Policy', configurable: false, valueType: 'authorizationPolicy', productSpecCharacteristicValue: [] } as any;
    const certificate = { id: 'c', name: 'Compliance: ISO 27001', valueType: 'string', productSpecCharacteristicValue: [] } as any;
    const mark = { id: 'k', name: 'dataset', configurable: false, valueType: 'dataset', productSpecCharacteristicValue: [] } as any;

    it('classifies the value types of the data space configuration', () => {
        expect(isDataSpaceCharacteristicType('authorizationPolicy')).toBe(true);
        expect(isDataSpaceCharacteristicType('credentialsConfiguration')).toBe(true);
        expect(isDataSpaceCharacteristicType('endpointUrl')).toBe(false);
        expect(isDataSpaceCharacteristicType('number')).toBe(false);
        expect(isDataSpaceCharacteristicType(undefined)).toBe(false);
    });

    it('says which list a step edits', () => {
        expect(characteristicRoleOfStep('metadata')).toBe('metadata');
        expect(characteristicRoleOfStep('characteristics')).toBe('options');
        expect(characteristicRoleOfStep('general')).toBeUndefined();
    });

    it('keeps the data space configuration and the certificates apart from what a step edits', () => {
        const all = [metadata, option, unsaid, policy, certificate];
        expect(editableCharacteristics(all, 'metadata').map(c => c.name)).toEqual(['License']);
        expect(editableCharacteristics(all, 'options').map(c => c.name)).toEqual(['Seats', 'Unsaid']);
        expect(editableCharacteristics(all, undefined).map(c => c.name)).toEqual(['License', 'Seats', 'Unsaid']);
        expect(dataspaceCharacteristics(all).map(c => c.name)).toEqual(['Policy']);
    });

    it('leaves out what the caller says is not the seller to edit', () => {
        const notTheMark = (c: any) => c.valueType !== 'dataset';
        expect(editableCharacteristics([mark, metadata], 'metadata', notTheMark).map(c => c.name)).toEqual(['License']);
        expect(editableCharacteristics([mark, metadata], 'metadata').map(c => c.name)).toEqual(['dataset', 'License']);
    });

    it('shows them as items, with the flag of the role when there is one', () => {
        expect(characteristicsToItems([unsaid], 'metadata')[0].configurable).toBe(false);
        expect(characteristicsToItems([unsaid], 'options')[0].configurable).toBe(true);
        expect(characteristicsToItems([unsaid])[0].configurable).toBe(false);
        expect(characteristicsToItems([metadata])[0]).toEqual(expect.objectContaining({ id: 'm', name: 'License', values: [{ value: 'MIT' }] }));
    });

    it('replaces what a step edited and keeps the rest', () => {
        const all = [metadata, option, policy];
        const renamed = characteristicsToItems([{ ...option, name: 'Users' }], 'options');
        expect(replaceCharacteristics(all, [option], renamed).map(c => c.name)).toEqual(['License', 'Policy', 'Users']);
        expect(replaceCharacteristics(all, [metadata], []).map(c => c.name)).toEqual(['Seats', 'Policy']);
    });

    it('drops the "- enabled" companion of a characteristic that was removed', () => {
        const main = { id: 'a', name: 'Bandwidth', productSpecCharacteristicValue: [] } as any;
        const companion = { id: 'b', name: 'Bandwidth - enabled', productSpecCharacteristicValue: [] } as any;
        const other = { id: 'c', name: 'Other', productSpecCharacteristicValue: [] } as any;
        const result = replaceCharacteristics([main, companion, other], [main, companion, other], characteristicsToItems([other]));
        expect(result.map(c => c.name)).toEqual(['Other']);
    });
});
