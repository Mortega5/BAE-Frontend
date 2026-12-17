import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { ModalStubComponent } from 'src/app/shared/testing/modal-stub.component';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { BillingAccountFormComponent } from 'src/app/shared/billing-account-form/billing-account-form.component';

import { BillingInfoComponent } from './billing-info.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('BillingInfoComponent', () => {
    let component: BillingInfoComponent;
    let fixture: ComponentFixture<BillingInfoComponent>;
    /** Marks the OnPush view dirty before checking it: the tests set the state of the component directly. */
    const refresh = () => {
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();
    };

    const sampleBill = {
        id: 'bill-1', href: 'bill-1', name: 'Acme', email: 'acme@example.com', selected: false,
        postalAddress: { street: 'Main St 1', postCode: '12345', city: 'Springfield', stateOrProvince: 'IL', country: 'US' },
        telephoneNumber: '555-1234', telephoneType: 'Mobile',
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [TableInputComponent, BillingInfoComponent, BillingAccountFormComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .overrideComponent(BillingInfoComponent, { remove: { imports: [ModalComponent] }, add: { imports: [ModalStubComponent] } })
            .compileComponents();

        fixture = TestBed.createComponent(BillingInfoComponent);
        component = fixture.componentInstance;
        refresh();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should show the empty-state alert (not the table) when there are no billing accounts', () => {
        component.loading = false;
        component.billing_accounts = [];
        refresh();

        expect(fixture.nativeElement.querySelector('app-table-input')).toBeNull();
        expect(fixture.nativeElement.textContent).toContain('BILLING._no_billing');
    });

    it('should show the table once there is at least one billing account', () => {
        component.loading = false;
        component.billing_accounts = [sampleBill as any];
        refresh();

        expect(fixture.nativeElement.querySelector('app-table-input')).toBeTruthy();
    });

    it('billingColumns should format the postal address and phone columns', () => {
        const columns = component.billingColumns;
        const addressColumn = columns.find(c => c.header === 'BILLING._postalAddress');
        const phoneColumn = columns.find(c => c.header === 'BILLING._phone');

        expect(addressColumn?.getValue?.(sampleBill)).toBe('Main St 1, 12345 (Springfield) IL, US');
        expect(phoneColumn?.getValue?.(sampleBill)).toBe('(Mobile) 555-1234');
    });

    it('billingColumns should include an actions column only when not read-only', () => {
        component.isReadOnly = false;
        expect((component as any).buildBillingColumns().some((c: any) => c.type === 'actions')).toBe(true);

        component.isReadOnly = true;
        expect((component as any).buildBillingColumns().some((c: any) => c.type === 'actions')).toBe(false);
    });

    it('selectBill should be wired as the table rowClick handler', () => {
        vi.spyOn(component, 'selectBill').mockReturnValue(undefined);
        component.loading = false;
        component.billing_accounts = [sampleBill as any];
        refresh();

        const tableInput = fixture.debugElement.query(By.css('app-table-input'));
        tableInput.triggerEventHandler('rowClick', sampleBill);

        expect(component.selectBill).toHaveBeenCalledWith(sampleBill as any);
    });

    it('openAddBilling should open the modal in add mode', () => {
        component.billToUpdate = sampleBill as any;
        component.showBillingModal = false;

        component.openAddBilling();

        expect(component.billToUpdate).toBeUndefined();
        expect(component.showBillingModal).toBe(true);
    });

    it('toggleEditBill should open the modal in edit mode with the given bill', () => {
        component.toggleEditBill(sampleBill as any);

        expect(component.billToUpdate).toEqual(sampleBill as any);
        expect(component.showBillingModal).toBe(true);
    });

    it('cancelBillingModal should close the modal and clear the selected bill', () => {
        component.billToUpdate = sampleBill as any;
        component.showBillingModal = true;

        component.cancelBillingModal();

        expect(component.billToUpdate).toBeUndefined();
        expect(component.showBillingModal).toBe(false);
    });

    it('should render the billing modal only when showBillingModal is true', () => {
        component.showBillingModal = false;
        refresh();
        expect(fixture.nativeElement.querySelector('app-billing-account-form')).toBeNull();

        component.showBillingModal = true;
        refresh();
        expect(fixture.nativeElement.querySelector('app-billing-account-form')).toBeTruthy();
    });

    it('requestCloseBillingModal should close directly when the form is untouched', () => {
        component.showBillingModal = true;
        refresh();

        component.requestCloseBillingModal();

        expect(component.showBillingModal).toBe(false);
        expect(component.showDiscardConfirm).toBe(false);
    });

    it('requestCloseBillingModal should ask for confirmation when the form has unsaved changes', () => {
        component.showBillingModal = true;
        refresh();
        component.billingAccountFormRef!.billingForm.markAsDirty();

        component.requestCloseBillingModal();

        expect(component.showBillingModal).toBe(true);
        expect(component.showDiscardConfirm).toBe(true);
    });

    it('confirmDiscardBillingModal should close the modal and hide the confirmation', () => {
        component.showBillingModal = true;
        component.showDiscardConfirm = true;

        component.confirmDiscardBillingModal();

        expect(component.showBillingModal).toBe(false);
        expect(component.showDiscardConfirm).toBe(false);
    });

    it('cancelDiscardBillingModal should only hide the confirmation, keeping the modal open', () => {
        component.showBillingModal = true;
        component.showDiscardConfirm = true;

        component.cancelDiscardBillingModal();

        expect(component.showBillingModal).toBe(true);
        expect(component.showDiscardConfirm).toBe(false);
    });
});
