import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';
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

    it('checkProfileChanges is false until a plan profile is touched or dirty, then true', () => {
        const profile = new FormGroup({ selectedValues: new FormControl([]) });
        component.pricePlansForm.push(new FormGroup({ productProfile: profile }));

        expect((component as any).checkProfileChanges()).toBe(false);

        profile.markAsDirty();
        expect((component as any).checkProfileChanges()).toBe(true);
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
        expect(selectedValues.at(0).get('selectedValue')?.value).toBe(false);
    });

    it('draws the drawer after editPricePlan without needing another event (OnPush: detectChanges clears the dirty flag)', () => {
        fixture.componentRef.setInput('form', new FormGroup({ pricePlans: new FormControl([]) }));
        fixture.detectChanges();
        expect(fixture.debugElement.query(By.css('[data-cy="pricePlanDrawer"]'))).toBeNull();

        // What a template listener does before running the handler
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        component.editPricePlan({ id: 'temp-id:1', name: 'plan', description: 'd', paymentOnline: true } as never);
        fixture.detectChanges();

        expect(fixture.debugElement.query(By.css('[data-cy="pricePlanDrawer"]'))).not.toBeNull();
    });
});
