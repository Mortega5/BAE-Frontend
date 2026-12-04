import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PriceServiceService } from './price-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('PriceServiceService', () => {
  let service: PriceServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(PriceServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
