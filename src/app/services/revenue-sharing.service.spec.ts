import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RevenueSharingService } from './revenue-sharing.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('RevenueSharingService', () => {
  let service: RevenueSharingService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(RevenueSharingService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
