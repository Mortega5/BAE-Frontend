import { environment } from 'src/environments/environment';
import { isSystemCategoryId, kindCategoryFilter, offerKindLabelKey, productKindOf, systemCategoryIdOf, WithCategories, withKindCategory } from './offer-kind.model';

describe('offer kind', () => {
    describe('told by the system category', () => {
        const SYSTEM = { dataset: 'urn:category:ds', api: 'urn:category:api', blueprint: 'urn:category:bp', software: 'urn:category:sw' };
        let original: Record<string, string>;

        beforeEach(() => {
            original = environment.SYSTEM_CATEGORIES;
            environment.SYSTEM_CATEGORIES = SYSTEM;
        });

        afterEach(() => { environment.SYSTEM_CATEGORIES = original; });

        it('tells a dataset, an API and a blueprint offer from the category they carry, and any other as a product', () => {
            expect(productKindOf({ category: [{ id: 'urn:category:free' }, { id: SYSTEM.dataset }] })).toBe('dataset');
            expect(productKindOf({ category: [{ id: SYSTEM.api }] })).toBe('api');
            expect(productKindOf({ category: [{ id: SYSTEM.blueprint }] })).toBe('blueprint');
            expect(productKindOf({ category: [{ id: SYSTEM.software }] })).toBe('software');
            expect(productKindOf({ category: [{ id: 'urn:category:free' }] })).toBe('product');
            expect(productKindOf({})).toBe('product');
            expect(productKindOf(null)).toBe('product');
        });

        it('does not take the offerKind of an offer into account any more', () => {
            expect(productKindOf({ offerKind: 'dataset' } as WithCategories)).toBe('product');
        });

        it('is a product while the ids of the system categories are not known', () => {
            environment.SYSTEM_CATEGORIES = {};
            expect(productKindOf({ category: [{ id: SYSTEM.dataset }] })).toBe('product');
        });

        it('filters the offers of a kind by its category, and by nothing while it is not known', () => {
            expect(kindCategoryFilter('api')).toEqual({ 'category.id': SYSTEM.api });
            environment.SYSTEM_CATEGORIES = {};
            expect(kindCategoryFilter('api')).toBeNull();
        });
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
        environment.SYSTEM_CATEGORIES = { dataset: 'urn:category:ds', api: 'urn:category:api', blueprint: 'urn:category:bp', software: 'urn:category:sw' };
    });

    afterEach(() => { environment.SYSTEM_CATEGORIES = original; });

    it('knows the system category of each kind, and none for no kind or while they are not known', () => {
        expect(systemCategoryIdOf('api')).toBe('urn:category:api');
        expect(systemCategoryIdOf(null)).toBeNull();
        environment.SYSTEM_CATEGORIES = {};
        expect(systemCategoryIdOf('api')).toBeNull();
    });

    it('tells a system category by its id', () => {
        expect(isSystemCategoryId('urn:category:ds')).toBe(true);
        expect(isSystemCategoryId('urn:category:other')).toBe(false);
        expect(isSystemCategoryId(undefined)).toBe(false);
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
