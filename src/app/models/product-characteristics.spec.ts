import { characteristicGroupsOf, characteristicValueText, isDisplayableCharacteristic } from './product-characteristics';

describe('product characteristics', () => {
    const fixed = (name: string, values: any[], extra: any = {}) => ({ name, configurable: false, productSpecCharacteristicValue: values, ...extra });

    it('writes a value with its unit, and a range', () => {
        expect(characteristicValueText({ value: 15, unitOfMeasure: 'min' })).toBe('15 (min)');
        expect(characteristicValueText({ value: 'EU' })).toBe('EU');
        expect(characteristicValueText({ value: 0 })).toBe('0');
        expect(characteristicValueText({ valueFrom: 10, valueTo: 50, unitOfMeasure: 'GB' })).toBe('10 - 50 (GB)');
        expect(characteristicValueText({})).toBe('');
    });

    it('does not show what the portal keeps for itself', () => {
        expect(isDisplayableCharacteristic({ name: 'Granularity' })).toBe(true);
        expect(isDisplayableCharacteristic({ name: 'authorizationPolicy', valueType: 'authorizationPolicy' })).toBe(false);
        expect(isDisplayableCharacteristic({ name: 'credentials', valueType: 'credentialsConfiguration' })).toBe(false);
        expect(isDisplayableCharacteristic({ name: 'dataset', valueType: 'dataset' })).toBe(false);
        expect(isDisplayableCharacteristic({ name: 'apiAccess' })).toBe(false);
        expect(isDisplayableCharacteristic({ name: 'Compliance:ISO 27001' })).toBe(false);
        expect(isDisplayableCharacteristic({ name: 'Support - enabled' })).toBe(false);
        expect(isDisplayableCharacteristic({ name: '' })).toBe(false);
    });

    it('separates what the buyer chose from what the product includes', () => {
        const groups = characteristicGroupsOf([{ name: 'Zone', value: 'EU' }], [
            { name: 'Zone', configurable: true, description: 'Where the data comes from', productSpecCharacteristicValue: [{ value: 'EU' }, { value: 'US' }] },
            fixed('Granularity', [{ value: 15, unitOfMeasure: 'min' }], { description: 'Time between readings' }),
            fixed('Coverage', [{ value: 'Spain' }, { value: 'France' }]),
        ]);

        expect(groups.configured).toEqual([{ name: 'Zone', description: 'Where the data comes from', values: ['EU'] }]);
        expect(groups.included).toEqual([
            { name: 'Granularity', description: 'Time between readings', values: ['15 (min)'] },
            { name: 'Coverage', description: undefined, values: ['Spain', 'France'] },
        ]);
    });

    it('shows a switch as on or off, not as a value', () => {
        const groups = characteristicGroupsOf([{ name: 'Alerts', value: false }], [fixed('Encryption', [{ value: true }])]);

        expect(groups.configured).toEqual([{ name: 'Alerts', description: undefined, values: [], enabled: false }]);
        expect(groups.included).toEqual([{ name: 'Encryption', description: undefined, values: [], enabled: true }]);
    });

    it('leaves out the options the buyer did not choose and the internal ones', () => {
        const groups = characteristicGroupsOf([], [
            { name: 'Plan size', configurable: true, productSpecCharacteristicValue: [{ value: 'S' }, { value: 'L' }] },
            fixed('authorizationPolicy', [{ value: [{}] }], { valueType: 'authorizationPolicy' }),
            fixed('Granularity', [{ value: 15 }]),
        ]);

        expect(groups.configured).toEqual([]);
        expect(groups.included.map(row => row.name)).toEqual(['Granularity']);
    });

    it('shows a characteristic that was chosen once, as chosen', () => {
        const groups = characteristicGroupsOf([{ name: 'Granularity', value: 5 }], [fixed('Granularity', [{ value: 15 }])]);

        expect(groups.configured.map(row => row.values)).toEqual([['5']]);
        expect(groups.included).toEqual([]);
    });

    it('has no row for a fixed characteristic without a value, and tolerates nothing being read', () => {
        expect(characteristicGroupsOf(undefined, [fixed('Empty', [])])).toEqual({ configured: [], included: [] });
        expect(characteristicGroupsOf(undefined, undefined)).toEqual({ configured: [], included: [] });
    });
});
