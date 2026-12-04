import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { QrVerifierService } from './qr-verifier.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('QrVerifierService', () => {
  let service: QrVerifierService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(QrVerifierService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
