import { TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ShoppingCartServiceService } from './shopping-cart-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('ShoppingCartServiceService', () => {
  let service: ShoppingCartServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RouterTestingModule, TranslateModule.forRoot()], providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(ShoppingCartServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
