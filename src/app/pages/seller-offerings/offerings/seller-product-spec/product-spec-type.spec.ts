import { productSpecKind, productSpecTypeLabel } from './product-spec-type';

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
  it('names the kind of a dataset or an API product', () => {
    expect(productSpecTypeLabel({ productSpecCharacteristic: [{ name: 'dataset', valueType: 'dataset' }] })).toBe('WORKSPACE._type_dataset');
    expect(productSpecTypeLabel({ productSpecCharacteristic: [{ name: 'apiAccess' }] })).toBe('WORKSPACE._type_api');
  });

  it('keeps the @type otherwise', () => {
    expect(productSpecTypeLabel({ '@type': 'BlueprintProductSpecification' })).toBe('BlueprintProductSpecification');
  });

  it('falls back to ProductSpecification', () => {
    expect(productSpecTypeLabel({ productSpecCharacteristic: [{ name: 'Color', valueType: 'string' }] })).toBe('ProductSpecification');
    expect(productSpecTypeLabel({})).toBe('ProductSpecification');
  });
});
