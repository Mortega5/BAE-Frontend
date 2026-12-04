import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ResourceSpecServiceService } from './resource-spec-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('ResourceSpecServiceService', () => {
  let service: ResourceSpecServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(ResourceSpecServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
