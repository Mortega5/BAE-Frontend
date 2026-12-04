import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductInventoryServiceService } from './product-inventory-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('ProductInventoryServiceService', () => {
  let service: ProductInventoryServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(ProductInventoryServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getInventoryPaged', () => {
    const urlOf = (httpMock: HttpTestingController, params: { limit: number; offset: number; orderBy?: string; orderDirection?: 'asc' | 'desc' }) => {
      const pending = service.getInventoryPaged(params, 'urn:party:1', ['active'], undefined);
      const req = httpMock.expectOne(r => r.url.includes('/product?'));
      req.flush([], { headers: { 'X-Total-Count': '0' } });
      return pending.then(() => req.request.url);
    };

    it('asks for the latest first when it is told to sort descending', async () => {
      const httpMock = TestBed.inject(HttpTestingController);

      const url = await urlOf(httpMock, { limit: 3, offset: 0, orderBy: 'startDate', orderDirection: 'desc' });

      expect(url).toContain('&sort=-startDate');
      expect(url).toContain('limit=3');
    });

    it('asks for the oldest first when it is told to sort ascending', async () => {
      const httpMock = TestBed.inject(HttpTestingController);

      expect(await urlOf(httpMock, { limit: 3, offset: 0, orderBy: 'startDate', orderDirection: 'asc' })).toContain('&sort=startDate');
    });

    it('sends no sort when it is not told to', async () => {
      const httpMock = TestBed.inject(HttpTestingController);

      expect(await urlOf(httpMock, { limit: 3, offset: 0 })).not.toContain('sort=');
    });
  });
});
