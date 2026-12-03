import { TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ResourceSpecServiceService } from './resource-spec-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('ResourceSpecServiceService', () => {
  let service: ResourceSpecServiceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [RouterTestingModule, TranslateModule.forRoot()], providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
    service = TestBed.inject(ResourceSpecServiceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
