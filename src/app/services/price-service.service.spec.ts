import { TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PriceServiceService } from './price-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('PriceServiceService', () => {
  let service: PriceServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RouterTestingModule, TranslateModule.forRoot()], providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(PriceServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
