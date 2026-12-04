import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { PricePlansComponent } from './price-plans.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('PricePlansComponent', () => {
  let component: PricePlansComponent;
  let fixture: ComponentFixture<PricePlansComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [PricePlansComponent],
    providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(PricePlansComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mapProductProfile should keep boolean false selectedValue', () => {
    const mapped = (component as any).mapProductProfile([
      {
        id: 'char-1',
        name: 'platinum',
        productSpecCharacteristicValue: [
          { value: true, isDefault: false },
          { value: false, isDefault: true }
        ]
      }
    ]);

    const selectedValues = mapped.get('selectedValues') as any;
    expect(selectedValues.at(0).get('selectedValue')?.value).toBeFalse();
  });
});
