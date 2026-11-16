import { offerKindLabelKey, productKindOf } from './offer-kind.model';

describe('offer kind', () => {
  it('tells a dataset and an API offer from their offerKind, and any other as a product', () => {
    expect(productKindOf({ offerKind: 'dataset' })).toBe('dataset');
    expect(productKindOf({ offerKind: 'api' })).toBe('api');
    expect(productKindOf({})).toBe('product');
    expect(productKindOf({ offerKind: 'something else' })).toBe('product');
    expect(productKindOf(null)).toBe('product');
  });

  it('names a kind with the key the workspace uses', () => {
    expect(offerKindLabelKey('dataset')).toBe('WORKSPACE._type_dataset');
    expect(offerKindLabelKey('api')).toBe('WORKSPACE._type_api');
  });
});
