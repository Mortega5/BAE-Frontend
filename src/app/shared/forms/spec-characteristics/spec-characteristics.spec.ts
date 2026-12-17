import { characteristicsChanged, characteristicsToItems, configurableOf, isMetadataCharacteristic, itemsToCharacteristics, ofRole } from './spec-characteristics';

describe('spec characteristics', () => {
    describe('the two roles of a characteristic', () => {
        const fixed = { name: 'fixed', configurable: false };
        const chosen = { name: 'chosen', configurable: true };
        const unsaid = { name: 'unsaid' };

        it('is metadata only when it says it is not configurable', () => {
            expect(isMetadataCharacteristic(fixed)).toBe(true);
            expect(isMetadataCharacteristic(chosen)).toBe(false);
            expect(isMetadataCharacteristic(unsaid)).toBe(false);
        });

        it('splits one list into the two roles without losing any', () => {
            const all = [fixed, chosen, unsaid];
            expect(ofRole(all, 'metadata')).toEqual([fixed]);
            expect(ofRole(all, 'options')).toEqual([chosen, unsaid]);
            expect(ofRole(undefined, 'options')).toEqual([]);
        });

        it('says what each role writes in the flag', () => {
            expect(configurableOf('metadata')).toBe(false);
            expect(configurableOf('options')).toBe(true);
        });
    });

    describe('the characteristics of a product specification and the editor', () => {
        const characteristic = {
            id: 'urn:1',
            name: 'license',
            description: 'How it is licensed',
            configurable: false,
            valueType: 'string',
            productSpecCharacteristicValue: [{ isDefault: true, value: 'MIT' }],
        };

        it('shows them as items and writes them back as they were', () => {
            const items = characteristicsToItems([characteristic]);
            expect(items).toEqual([expect.objectContaining({ id: 'urn:1', name: 'license', configurable: false, values: [{ isDefault: true, value: 'MIT' }] })]);
            expect(itemsToCharacteristics(items)).toEqual([characteristic]);
        });

        it('keeps the schema of a value type that has one', () => {
            const withSchema = { ...characteristic, '@schemaLocation': 'https://schemas/x.json' };
            expect(itemsToCharacteristics(characteristicsToItems([withSchema]))).toEqual([withSchema]);
        });

        it('is a configuration option when it does not say it is not configurable', () => {
            expect(characteristicsToItems([{ name: 'seats' }])[0].configurable).toBe(true);
        });

        it('says when the characteristics are not the loaded ones', () => {
            expect(characteristicsChanged([characteristic], [{ ...characteristic }])).toBe(false);
            expect(characteristicsChanged([], [characteristic])).toBe(true);
        });
    });
});
