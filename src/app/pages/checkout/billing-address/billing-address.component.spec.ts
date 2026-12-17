import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { ModalStubComponent } from 'src/app/shared/testing/modal-stub.component';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { BillingAccountFormComponent } from 'src/app/shared/billing-account-form/billing-account-form.component';

import { BillingAddressComponent } from './billing-address.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('BillingAddressComponent', () => {
    let component: BillingAddressComponent;
    let fixture: ComponentFixture<BillingAddressComponent>;

    const refresh = () => {
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [BillingAddressComponent, BillingAccountFormComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .overrideComponent(BillingAddressComponent, { remove: { imports: [ModalComponent] }, add: { imports: [ModalStubComponent] } })
            .compileComponents();

        fixture = TestBed.createComponent(BillingAddressComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should render the edit modal with the billing form only when editBill is true', () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('app-billing-account-form')).toBeNull();

        component.editBill = true;
        refresh();
        expect(fixture.nativeElement.querySelector('app-billing-account-form')).toBeTruthy();
    });

    it('requestCloseEditBill should close directly when the form is untouched', () => {
        component.editBill = true;
        refresh();

        component.requestCloseEditBill();

        expect(component.editBill).toBe(false);
        expect(component.showDiscardConfirm).toBe(false);
    });

    it('requestCloseEditBill should ask for confirmation when the form has unsaved changes', () => {
        component.editBill = true;
        refresh();
        component.billingAccountFormRef!.billingForm.markAsDirty();

        component.requestCloseEditBill();

        expect(component.editBill).toBe(true);
        expect(component.showDiscardConfirm).toBe(true);
    });

    it('confirmDiscardEditBill should close the modal and hide the confirmation', () => {
        component.editBill = true;
        component.showDiscardConfirm = true;

        component.confirmDiscardEditBill();

        expect(component.editBill).toBe(false);
        expect(component.showDiscardConfirm).toBe(false);
    });

    it('cancelDiscardEditBill should only hide the confirmation, keeping the modal open', () => {
        component.editBill = true;
        component.showDiscardConfirm = true;

        component.cancelDiscardEditBill();

        expect(component.editBill).toBe(true);
        expect(component.showDiscardConfirm).toBe(false);
    });
});
