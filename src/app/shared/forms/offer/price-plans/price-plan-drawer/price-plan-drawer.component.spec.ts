import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { PricePlanDrawerComponent } from './price-plan-drawer.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('PricePlanDrawerComponent', () => {
    let component: PricePlanDrawerComponent;
    let fixture: ComponentFixture<PricePlanDrawerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [PricePlanDrawerComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(PricePlanDrawerComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('updateIsDefault should match boolean values coming from select controls', () => {
        const profileData = [
            {
                id: 'char-1',
                name: 'platinum',
                productSpecCharacteristicValue: [
                    { value: true, isDefault: true },
                    { value: false, isDefault: false }
                ]
            }
        ];
        const selectedValues = [
            { id: 'char-1', selectedValue: 'false' }
        ];

        const updated = component.updateIsDefault(profileData, selectedValues);

        expect(updated[0].productSpecCharacteristicValue![0].isDefault).toBe(false);
        expect(updated[0].productSpecCharacteristicValue![1].isDefault).toBe(true);
    });

    it('should ignore - enabled characteristics in processed and paginated profile data', async () => {
        const fb = TestBed.inject(FormBuilder);
        component.formGroup = fb.group({
            prodSpecCharValueUse: [[
                    { id: '1', name: 'Char 1', productSpecCharacteristicValue: [{ value: 'A', isDefault: true }] },
                    { id: '2', name: 'Char 1 - enabled', productSpecCharacteristicValue: [{ value: true, isDefault: true }] },
                    { id: '3', name: 'Char 2', productSpecCharacteristicValue: [{ value: 'B', isDefault: true }] },
                    { id: '4', name: 'Char 3', productSpecCharacteristicValue: [{ value: 'C', isDefault: true }] },
                    { id: '5', name: 'Char 4', productSpecCharacteristicValue: [{ value: 'D', isDefault: true }] },
                    { id: '6', name: 'Char 5', productSpecCharacteristicValue: [{ value: 'E', isDefault: true }] }
                ]],
            productProfile: [null],
            paymentOnline: [true],
            priceComponents: [[]]
        });
        const processed = component.getProcessedProfileData();

        expect(processed.length).toBe(5);
        expect(processed.some((char: any) => char.name === 'Char 1 - enabled')).toBe(false);
        const page = await component.fetchProfilePage({ limit: 5, offset: 0 } as any);
        expect(page.total).toBe(5);
        expect(page.items.length).toBe(5);
    });
});
