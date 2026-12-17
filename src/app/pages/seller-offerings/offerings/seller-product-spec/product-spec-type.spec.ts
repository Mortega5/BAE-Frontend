import { isSoftwareProductSpec, productSpecKind, productSpecTypeLabel } from './product-spec-type';

describe('productSpecKind', () => {
    it('is dataset for a product carrying the dataset mark', () => {
        expect(productSpecKind({ productSpecCharacteristic: [{ name: 'dataset', valueType: 'dataset' }] })).toBe('dataset');
    });

    it('is api for a product carrying the API mark', () => {
        expect(productSpecKind({ productSpecCharacteristic: [{ name: 'apiAccess', valueType: 'string' }] })).toBe('api');
    });

    it('is null for any other product', () => {
        expect(productSpecKind({ productSpecCharacteristic: [{ name: 'Color', valueType: 'string' }] })).toBeNull();
        expect(productSpecKind({})).toBeNull();
        expect(productSpecKind(null)).toBeNull();
    });
});

describe('productSpecTypeLabel', () => {
    it('names the kind of a dataset, an API or a blueprint product', () => {
        expect(productSpecTypeLabel({ productSpecCharacteristic: [{ name: 'dataset', valueType: 'dataset' }] })).toBe('WORKSPACE._type_dataset');
        expect(productSpecTypeLabel({ productSpecCharacteristic: [{ name: 'apiAccess' }] })).toBe('WORKSPACE._type_api');
        expect(productSpecTypeLabel({ '@type': 'BlueprintProductSpecification' })).toBe('WORKSPACE._type_blueprint');
    });

    it('keeps the @type of any other product', () => {
        expect(productSpecTypeLabel({ '@type': 'SomethingElseSpecification' })).toBe('SomethingElseSpecification');
    });

    it('falls back to ProductSpecification', () => {
        expect(productSpecTypeLabel({ productSpecCharacteristic: [{ name: 'Color', valueType: 'string' }] })).toBe('ProductSpecification');
        expect(productSpecTypeLabel({})).toBe('ProductSpecification');
    });
});

describe('software product spec', () => {
    const software = { resourceSpecification: [{ id: 'urn:ngsi-ld:resource-catalog:1' }, { id: 'urn:ngsi-ld:software-7' }] };

    it('is told by one of its resource specifications being a software', () => {
        expect(isSoftwareProductSpec(software)).toBe(true);
        expect(isSoftwareProductSpec({ resourceSpecification: [{ id: 'urn:ngsi-ld:resource-catalog:1' }] })).toBe(false);
        expect(isSoftwareProductSpec({})).toBe(false);
        expect(isSoftwareProductSpec(null)).toBe(false);
    });

    it('is labelled Software, but is not a kind of its own', () => {
        expect(productSpecTypeLabel(software)).toBe('WORKSPACE._type_software');
        expect(productSpecKind(software)).toBeNull();
    });

    it('keeps the label of its kind when it has one', () => {
        expect(productSpecTypeLabel({ ...software, productSpecCharacteristic: [{ name: 'dataset', valueType: 'dataset' }] })).toBe('WORKSPACE._type_dataset');
    });
});
