import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CategoriesFilterComponent } from './categories-filter.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CategoriesFilterComponent', () => {
  let component: CategoriesFilterComponent;
  let fixture: ComponentFixture<CategoriesFilterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [CategoriesFilterComponent],
    providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(CategoriesFilterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps several accordion sections open at once and toggles each one', () => {
    expect(component.isExpanded(0)).toBeFalse();

    component.toggleExpanded(0);
    component.toggleExpanded(2);
    expect(component.isExpanded(0)).toBeTrue();
    expect(component.isExpanded(2)).toBeTrue();

    component.toggleExpanded(0);
    expect(component.isExpanded(0)).toBeFalse();
    expect(component.isExpanded(2)).toBeTrue();
  });
});
