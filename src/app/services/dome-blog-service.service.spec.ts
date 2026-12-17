import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { LocalStorageService } from './local-storage.service';

import { DomeBlogEntry, DomeBlogServiceService } from './dome-blog-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('DomeBlogServiceService', () => {
    let service: DomeBlogServiceService;
    let httpMock: HttpTestingController;

    const localStorageStub = {
        getItem: vi.fn().mockName('getItem'),
        setItem: vi.fn().mockName('setItem'),
        removeItem: vi.fn().mockName('removeItem'),
        clear: vi.fn().mockName('clear'),
        getObject: vi.fn().mockName('getObject'),
        setObject: vi.fn().mockName('setObject'),
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [],
            providers: [provideTranslateService(), provideRouter([]), { provide: LocalStorageService, useValue: localStorageStub }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        });
        service = TestBed.inject(DomeBlogServiceService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('createBlogEntry should POST to /domeblog with feedback payload', () => {
        const payload = { title: 'My post', content: 'Body' };
        const responseBody = { id: 'blog-1' };

        service.createBlogEntry(payload).subscribe((response) => {
            expect(response).toEqual(responseBody);
        });

        const req = httpMock.expectOne(`${environment.BASE_URL}/domeblog`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual(payload);
        req.flush(responseBody);
    });

    it('getBlogEntries should GET /domeblog', async () => {
        const responseBody = [{ id: 'blog-1' }, { id: 'blog-2' }];

        const promise = service.getBlogEntries();
        const req = httpMock.expectOne(`${environment.BASE_URL}/domeblog`);

        expect(req.request.method).toBe('GET');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    it('getBlogEntries should include optional content type and pagination query params', async () => {
        const responseBody = { items: [{ id: 'news-1' }], total: 1 };

        const promise = service.getBlogEntries({ contentType: 'news', page: 2, limit: 9 });
        const req = httpMock.expectOne((request) => request.url === `${environment.BASE_URL}/domeblog`
            && request.params.get('contentType') === 'news'
            && request.params.get('page') === '2'
            && request.params.get('limit') === '9');

        expect(req.request.method).toBe('GET');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    it('getBlogEntryById should GET /domeblog/:id', async () => {
        const id = 'blog-1';
        const responseBody = { id, title: 'My post' } as unknown as DomeBlogEntry;

        const promise = service.getBlogEntryById(id);
        const req = httpMock.expectOne(`${environment.BASE_URL}/domeblog/${id}`);

        expect(req.request.method).toBe('GET');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    it('updateBlogEntry should PATCH /domeblog/:id with body', async () => {
        const id = 'blog-1';
        const payload = { title: 'Updated title' };
        const responseBody = { id, ...payload };

        const promise = service.updateBlogEntry(payload, id);
        const req = httpMock.expectOne(`${environment.BASE_URL}/domeblog/${id}`);

        expect(req.request.method).toBe('PATCH');
        expect(req.request.body).toEqual(payload);
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    it('deleteBlogEntry should DELETE /domeblog/:id', async () => {
        const id = 'blog-1';
        const responseBody = { success: true };

        const promise = service.deleteBlogEntry(id);
        const req = httpMock.expectOne(`${environment.BASE_URL}/domeblog/${id}`);

        expect(req.request.method).toBe('DELETE');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });
});
