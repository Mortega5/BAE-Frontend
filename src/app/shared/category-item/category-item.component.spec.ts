import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CategoryItemComponent } from './category-item.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CategoryItemComponent', () => {
  let component: CategoryItemComponent;
  let fixture: ComponentFixture<CategoryItemComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [CategoryItemComponent],
    providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(CategoryItemComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the children of a category only while it is expanded', () => {
    fixture = TestBed.createComponent(CategoryItemComponent);
    fixture.componentRef.setInput('data', {
      id: 'urn:ngsi-ld:category:1', name: 'Parent', children: [{ id: 'urn:ngsi-ld:category:2', name: 'Child', children: [] }]
    });
    fixture.detectChanges();
    const toggle = (): HTMLButtonElement => fixture.nativeElement.querySelector('[data-cy="searchCategoryDropdown"]');

    expect(fixture.nativeElement.querySelector('[id^="accordion-body-"]')).toBeNull();
    expect(toggle().getAttribute('aria-expanded')).toBe('false');

    toggle().click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[id^="accordion-body-"]')).not.toBeNull();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');

    toggle().click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[id^="accordion-body-"]')).toBeNull();
  });
});
