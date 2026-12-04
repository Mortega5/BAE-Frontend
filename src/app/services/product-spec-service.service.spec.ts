import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductSpecServiceService } from './product-spec-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('ProductSpecServiceService', () => {
  let service: ProductSpecServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(ProductSpecServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
