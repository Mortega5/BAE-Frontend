import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { StatsServiceService } from './stats-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('StatsServiceService', () => {
  let service: StatsServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(StatsServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
