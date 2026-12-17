import { HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { pagedGet } from './paged-http';

describe('pagedGet', () => {
    let http: HttpClient;
    let backend: HttpTestingController;
    const url = 'https://example.org/things';

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [], providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
        http = TestBed.inject(HttpClient);
        backend = TestBed.inject(HttpTestingController);
    });

    afterEach(() => backend.verify());

    const get = (promise: Promise<unknown>) => {
        const request = backend.expectOne((req) => req.url === url);
        return { request, promise };
    };

    it('turns the request of the table into limit, offset and sort, going down with a - before the field', async () => {
        const { request } = get(pagedGet(http, url, { limit: 20, offset: 40, orderBy: 'name', orderDirection: 'desc' }));

        expect(request.request.params.get('limit')).toBe('20');
        expect(request.request.params.get('offset')).toBe('40');
        expect(request.request.params.get('sort')).toBe('-name');
        request.flush([]);
    });

    it('sends no sort when the table has none, and goes up without a sign', async () => {
        const none = get(pagedGet(http, url, { limit: 5, offset: 0 }));
        expect(none.request.request.params.has('sort')).toBe(false);
        none.request.flush([]);

        const up = get(pagedGet(http, url, { limit: 5, offset: 0, orderBy: 'name', orderDirection: 'asc' }));
        expect(up.request.request.params.get('sort')).toBe('name');
        up.request.flush([]);
    });

    it('adds the filters that have a value, and leaves out the ones that were cleared', async () => {
        const { request } = get(pagedGet(http, url, { limit: 5, offset: 0 }, { kind: 'A', empty: '', none: null, missing: undefined }));

        expect(request.request.params.get('kind')).toBe('A');
        for (const name of ['empty', 'none', 'missing']) {
            expect(request.request.params.has(name)).toBe(false);
        }
        request.flush([]);
    });

    it('gives the items and the total of X-Total-Count', async () => {
        const { request, promise } = get(pagedGet(http, url, { limit: 2, offset: 0 }));
        request.flush([{ id: 1 }, { id: 2 }], { headers: { 'X-Total-Count': '9' } });

        expect(await promise).toEqual({ items: [{ id: 1 }, { id: 2 }], total: 9 });
    });

    it('takes the number of items as the total when the answer has no header', async () => {
        const { request, promise } = get(pagedGet(http, url, { limit: 2, offset: 0 }));
        request.flush([{ id: 1 }, { id: 2 }]);

        expect(await promise).toEqual({ items: [{ id: 1 }, { id: 2 }], total: 2 });
    });
});
