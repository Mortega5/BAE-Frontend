import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { ApiServiceService } from './product-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('ApiServiceService', () => {
    let service: ApiServiceService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
        service = TestBed.inject(ApiServiceService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    describe('getOfferingsPaged keywords', () => {
        const originalSearchEnabled = environment.SEARCH_ENABLED;
        afterEach(() => environment.SEARCH_ENABLED = originalSearchEnabled);

        const searchParams = async (keywords: string) => {
            const promise = service.getOfferingsPaged({ limit: 10, offset: 0, keywords });
            const req = httpMock.expectOne(r => r.url.endsWith('/productOffering'));
            const params = req.request.params;
            req.flush([]);
            await promise;
            return params;
        };

        it('should send keyword when a search engine is configured', async () => {
            environment.SEARCH_ENABLED = true;
            const params = await searchParams('cloud');
            expect(params.get('keyword')).toBe('cloud');
            expect(params.has('name*')).toBe(false);
        });

        it('should fall back to a name regex when there is no search engine', async () => {
            environment.SEARCH_ENABLED = false;
            const params = await searchParams('cloud');
            expect(params.get('name*')).toBe('(?i)cloud');
            expect(params.has('keyword')).toBe(false);
        });
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('getProductSpecification should dedup concurrent calls for the same id into a single HTTP request', async () => {
        const id = 'spec-1';
        const responseBody = { id };

        const promise1 = service.getProductSpecification(id);
        const promise2 = service.getProductSpecification(id);

        const req = httpMock.expectOne(`${ApiServiceService.BASE_URL}${ApiServiceService.API_PRODUCT}/productSpecification/${id}`);
        req.flush(responseBody);

        await expect(promise1).resolves.toEqual(responseBody);
        await expect(promise2).resolves.toEqual(responseBody);
    });

    it('getProductSpecification should issue a fresh request once the previous one has settled', async () => {
        const id = 'spec-1';

        const promise1 = service.getProductSpecification(id);
        httpMock.expectOne(`${ApiServiceService.BASE_URL}${ApiServiceService.API_PRODUCT}/productSpecification/${id}`).flush({ id, name: 'First' });
        await promise1;

        const promise2 = service.getProductSpecification(id);
        const req2 = httpMock.expectOne(`${ApiServiceService.BASE_URL}${ApiServiceService.API_PRODUCT}/productSpecification/${id}`);
        req2.flush({ id, name: 'Updated' });

        await expect(promise2).resolves.toEqual({ id, name: 'Updated' });
    });

    it('should expose the filtered pagination token from launched catalog responses', async () => {
        const resultPromise = service.getLaunchedCatalogsPage(0, undefined, 12);

        const req = httpMock.expectOne(request => request.method === 'GET'
            && request.urlWithParams === `${ApiServiceService.BASE_URL}${ApiServiceService.API_PRODUCT}/catalog?limit=12&offset=0&lifecycleStatus=Launched`);
        expect(req.request.headers.has('X-Filtered-Pagination-Token')).toBe(false);
        req.flush([{ id: 'catalog-1' }], {
            headers: { 'x-filtered-pagination-token': 'next-token' }
        });

        await expect(resultPromise).resolves.toEqual({
            items: [{ id: 'catalog-1' }],
            filteredPaginationToken: 'next-token',
            total: null
        });
    });

    it('should send the filtered pagination token header for public launched catalog requests', async () => {
        const resultPromise = service.getLaunchedCatalogsPage(12, 'cloud', 12, 'current-token');

        const req = httpMock.expectOne(request => request.method === 'GET'
            && request.urlWithParams === `${ApiServiceService.BASE_URL}${ApiServiceService.API_PRODUCT}/catalog?limit=12&offset=12&lifecycleStatus=Launched&name*=${encodeURIComponent('(?i)cloud')}`);
        expect(req.request.headers.get('X-Filtered-Pagination-Token')).toBe('current-token');
        req.flush([], {});

        await expect(resultPromise).resolves.toEqual({
            items: [],
            filteredPaginationToken: null,
            total: null
        });
    });

    it('should not send the filtered pagination token header when a relatedParty filter is present', async () => {
        const resultPromise = service.getLaunchedCatalogsPage(0, undefined, 12, 'current-token', 'organization-1');

        const req = httpMock.expectOne(request => request.method === 'GET'
            && request.urlWithParams === `${ApiServiceService.BASE_URL}${ApiServiceService.API_PRODUCT}/catalog?limit=12&offset=0&lifecycleStatus=Launched&relatedParty.id=organization-1`);
        expect(req.request.headers.has('X-Filtered-Pagination-Token')).toBe(false);
        req.flush([]);

        await expect(resultPromise).resolves.toEqual({
            items: [],
            filteredPaginationToken: null,
            total: null
        });
    });

    it('should append the sort param for public launched catalog requests when provided', async () => {
        const resultPromise = service.getLaunchedCatalogsPage(0, undefined, 12, null, null, '-lastUpdate');

        const req = httpMock.expectOne(request => request.method === 'GET'
            && request.urlWithParams === `${ApiServiceService.BASE_URL}${ApiServiceService.API_PRODUCT}/catalog?limit=12&offset=0&lifecycleStatus=Launched&sort=-lastUpdate`);
        req.flush([{ id: 'catalog-1' }]);

        await expect(resultPromise).resolves.toEqual({
            items: [{ id: 'catalog-1' }],
            filteredPaginationToken: null,
            total: null
        });
    });
});
