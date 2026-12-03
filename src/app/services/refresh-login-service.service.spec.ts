import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RefreshLoginServiceService } from './refresh-login-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('RefreshLoginServiceService', () => {
  let service: RefreshLoginServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ TranslateModule.forRoot()], providers: [provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(RefreshLoginServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
