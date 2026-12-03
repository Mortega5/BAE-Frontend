import { TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { QrVerifierService } from './qr-verifier.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('QrVerifierService', () => {
  let service: QrVerifierService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RouterTestingModule, TranslateModule.forRoot()], providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(QrVerifierService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
