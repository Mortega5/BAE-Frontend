import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { BillingAccountFormComponent } from './billing-account-form.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('BillingAccountFormComponent', () => {
    let component: BillingAccountFormComponent;
    let fixture: ComponentFixture<BillingAccountFormComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [BillingAccountFormComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(BillingAccountFormComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('hints what goes in every text field the user fills in', () => {
        const typed = component.billingFields.filter(field => ['string', 'textarea', 'phoneNumber'].includes(field.type));

        expect(typed.length).toBeGreaterThan(0);
        for (const field of typed) {
            expect((field as any).placeholder, `placeholder of ${field.name}`).toMatch(/^BILLING\._[a-z_]+_placeholder$/);
        }
    });
});
