import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CreateUsageSpecComponent } from './create-usage-spec.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CreateUsageSpecComponent', () => {
  let component: CreateUsageSpecComponent;
  let fixture: ComponentFixture<CreateUsageSpecComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [CreateUsageSpecComponent],
    providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(CreateUsageSpecComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
