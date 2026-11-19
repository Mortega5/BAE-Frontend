import { environment } from 'src/environments/environment';
import { isSystemCategoryId, offerKindLabelKey, productKindOf, systemCategoryIdOf, withKindCategory } from './offer-kind.model';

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

describe('offer kind categories', () => {
  let original: Record<string, string>;

  beforeEach(() => {
    original = environment.SYSTEM_CATEGORIES;
    environment.SYSTEM_CATEGORIES = { dataset: 'urn:category:ds', api: 'urn:category:api', blueprint: 'urn:category:bp' };
  });

  afterEach(() => { environment.SYSTEM_CATEGORIES = original; });

  it('knows the system category of each kind, and none for no kind or while they are not known', () => {
    expect(systemCategoryIdOf('api')).toBe('urn:category:api');
    expect(systemCategoryIdOf(null)).toBeNull();
    environment.SYSTEM_CATEGORIES = {};
    expect(systemCategoryIdOf('api')).toBeNull();
  });

  it('tells a system category by its id', () => {
    expect(isSystemCategoryId('urn:category:ds')).toBeTrue();
    expect(isSystemCategoryId('urn:category:other')).toBeFalse();
    expect(isSystemCategoryId(undefined)).toBeFalse();
  });

  it('adds the category of the kind to the ones the seller picked, once', () => {
    const picked = [{ id: 'urn:category:free', href: 'urn:category:free' }];

    expect(withKindCategory(picked, 'dataset').map(c => c.id)).toEqual(['urn:category:free', 'urn:category:ds']);
    expect(withKindCategory(withKindCategory(picked, 'dataset'), 'dataset').map(c => c.id)).toEqual(['urn:category:free', 'urn:category:ds']);
  });

  it('removes the system categories of other kinds, and all of them from an offer that is of no kind', () => {
    const had = [{ id: 'urn:category:ds' }, { id: 'urn:category:api' }, { id: 'urn:category:free' }];

    expect(withKindCategory(had, 'api').map(c => c.id)).toEqual(['urn:category:api', 'urn:category:free']);
    expect(withKindCategory(had, null).map(c => c.id)).toEqual(['urn:category:free']);
  });

  it('leaves the categories as they are while the ones of the system are not known', () => {
    environment.SYSTEM_CATEGORIES = {};
    const picked = [{ id: 'urn:category:free' }];

    expect(withKindCategory(picked, 'dataset')).toEqual(picked);
  });
});
