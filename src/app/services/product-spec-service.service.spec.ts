import { TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductSpecServiceService } from './product-spec-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('ProductSpecServiceService', () => {
  let service: ProductSpecServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RouterTestingModule, TranslateModule.forRoot()], providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(ProductSpecServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
