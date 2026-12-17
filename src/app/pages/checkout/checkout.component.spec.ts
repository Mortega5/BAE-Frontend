import type { Mock, MockedObject } from "vitest";
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { ModalStubComponent } from 'src/app/shared/testing/modal-stub.component';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { provideTranslateService } from '@ngx-translate/core';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';

import { CheckoutComponent } from './checkout.component';
import { ProductOrdersPaths } from '../product-orders/product-orders.paths';
import { LocalStorageService } from '../../services/local-storage.service';
import { AccountServiceService } from '../../services/account-service.service';
import { ProductOrderService } from '../../services/product-order-service.service';
import { EventMessageService } from '../../services/event-message.service';
import { PriceServiceService } from '../../services/price-service.service';
import { ShoppingCartServiceService } from '../../services/shopping-cart-service.service';
import { PaymentService } from 'src/app/services/payment.service';
import { ApiServiceService } from '../../services/product-service.service';
import { NotificationService } from '../../services/notification.service';
import { environment } from '../../../environments/environment';
import { BillingAccountFormComponent } from 'src/app/shared/billing-account-form/billing-account-form.component';

describe('CheckoutComponent', () => {
    beforeEach(() => {
        vi.useFakeTimers({ advanceTimeDelta: 1, shouldAdvanceTime: true });
    });
    afterEach(() => {
        vi.useRealTimers();
    });
    let component: CheckoutComponent;
    let fixture: ComponentFixture<CheckoutComponent>;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let accountSpy: MockedObject<AccountServiceService>;
    let orderServiceSpy: MockedObject<ProductOrderService>;
    let eventMessageSpy: MockedObject<EventMessageService>;
    let cartServiceSpy: MockedObject<ShoppingCartServiceService>;
    let paymentServiceSpy: MockedObject<PaymentService>;
    let apiServiceSpy: MockedObject<ApiServiceService>;
    let routerSpy: MockedObject<Router>;
    let messages$: Subject<any>;
    let paramMapGetSpy: Mock;

    const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

    beforeEach(async () => {
        localStorageSpy = {
            getObject: vi.fn().mockName("LocalStorageService.getObject"),
            getValidLoginInfo: vi.fn().mockName("LocalStorageService.getValidLoginInfo")
        } as unknown as MockedObject<LocalStorageService>;
        accountSpy = {
            getBillingAccount: vi.fn().mockName("AccountServiceService.getBillingAccount")
        } as unknown as MockedObject<AccountServiceService>;
        orderServiceSpy = {
            postProductOrder: vi.fn().mockName("ProductOrderService.postProductOrder")
        } as unknown as MockedObject<ProductOrderService>;
        eventMessageSpy = {
            emitRemovedCartItem: vi.fn().mockName("EventMessageService.emitRemovedCartItem")
        } as unknown as MockedObject<EventMessageService>;
        cartServiceSpy = {
            getShoppingCart: vi.fn().mockName("ShoppingCartServiceService.getShoppingCart"),
            emptyShoppingCart: vi.fn().mockName("ShoppingCartServiceService.emptyShoppingCart"),
            removeItemShoppingCart: vi.fn().mockName("ShoppingCartServiceService.removeItemShoppingCart"),
            addItemShoppingCart: vi.fn().mockName("ShoppingCartServiceService.addItemShoppingCart")
        } as unknown as MockedObject<ShoppingCartServiceService>;
        paymentServiceSpy = {
            completePayment: vi.fn().mockName("PaymentService.completePayment")
        } as unknown as MockedObject<PaymentService>;
        apiServiceSpy = {
            getProductById: vi.fn().mockName("ApiServiceService.getProductById"),
            getProductSpecification: vi.fn().mockName("ApiServiceService.getProductSpecification"),
            getOfferingPrice: vi.fn().mockName("ApiServiceService.getOfferingPrice")
        } as unknown as MockedObject<ApiServiceService>;
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;

        messages$ = new Subject<any>();
        (eventMessageSpy as any).messages$ = messages$.asObservable();

        paramMapGetSpy = vi.fn().mockName('paramMap.get').mockReturnValue(null);

        const defaultLoginInfo = {
            id: 'user-1',
            user: 'user',
            email: 'user@example.com',
            token: 'token',
            expire: 9999999999,
            partyId: 'party-1',
            username: 'username',
            roles: [],
            organizations: [{ id: 'org-1', partyId: 'party-org' }],
            logged_as: 'user-1',
        } as any;
        localStorageSpy.getObject.mockReturnValue(defaultLoginInfo);
        localStorageSpy.getValidLoginInfo.mockReturnValue(defaultLoginInfo);

        accountSpy.getBillingAccount.mockResolvedValue([]);
        cartServiceSpy.getShoppingCart.mockResolvedValue([]);
        cartServiceSpy.emptyShoppingCart.mockResolvedValue();
        cartServiceSpy.removeItemShoppingCart.mockResolvedValue();
        cartServiceSpy.addItemShoppingCart.mockResolvedValue();
        paymentServiceSpy.completePayment.mockReturnValue(of({ status: 200 } as any));
        apiServiceSpy.getOfferingPrice.mockResolvedValue({});

        await TestBed.configureTestingModule({
            imports: [CheckoutComponent, BillingAccountFormComponent],
            providers: [provideTranslateService(),
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: AccountServiceService, useValue: accountSpy },
                { provide: ProductOrderService, useValue: orderServiceSpy },
                { provide: EventMessageService, useValue: eventMessageSpy },
                { provide: PriceServiceService, useValue: {
                        calculatePrice: vi.fn().mockName("PriceServiceService.calculatePrice")
                    } },
                { provide: ShoppingCartServiceService, useValue: cartServiceSpy },
                { provide: PaymentService, useValue: paymentServiceSpy },
                { provide: ApiServiceService, useValue: apiServiceSpy },
                { provide: Router, useValue: routerSpy },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            queryParams: {},
                            paramMap: { get: paramMapGetSpy },
                        },
                    },
                },],
            schemas: [NO_ERRORS_SCHEMA],
        })
            .overrideComponent(CheckoutComponent, { remove: { imports: [ModalComponent] }, add: { imports: [ModalStubComponent] } })
            .compileComponents();

        fixture = TestBed.createComponent(CheckoutComponent);
        component = fixture.componentInstance;
    });

    const refresh = () => {
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();
    };

    afterEach(() => {
        messages$.complete();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('getPrice should return recurring pricing details and handle custom pricing', () => {
        const recurring = component.getPrice({
            options: {
                pricing: {
                    priceType: 'recurring',
                    price: { value: 10, unit: 'EUR' },
                    recurringChargePeriodType: 'month',
                },
            },
        } as never);

        expect(recurring).toEqual({
            priceType: 'recurring',
            price: 10,
            unit: 'EUR',
            text: 'month',
        });

        const custom = component.getPrice({
            options: {
                pricing: { priceType: 'custom' },
            },
        } as never);
        expect(custom).toBeNull();
        expect(component.check_custom).toBe(true);
    });

    it('getTotalPrice should aggregate equal pricing entries', () => {
        vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);
        component.items = [
            { options: { pricing: { priceType: 'oneTime', price: { value: 10, unit: 'EUR' } } } },
            { options: { pricing: { priceType: 'oneTime', price: { value: 15, unit: 'EUR' } } } },
            { options: { pricing: { priceType: 'usage', price: { value: 3, unit: 'EUR' }, unitOfMeasure: { units: 'GB' } } } },
        ] as any;

        component.getTotalPrice();

        expect(component.totalPrice.length).toBe(2);
        expect(component.totalPrice[0].price).toBe(25);
        expect(component.totalPrice[1]).toEqual({
            priceType: 'usage',
            price: 3,
            unit: 'EUR',
            text: '/ GB',
        });
    });

    it('onClick should close billing form and request change detection when open', () => {
        const detectSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);
        component.addBill = true;

        component.onClick();

        expect(component.addBill).toBe(false);
        expect(detectSpy).toHaveBeenCalled();
    });

    it('should render an extra billing form for the add-billing modal only when addBill is true', () => {
        fixture.detectChanges();
        const initialCount = fixture.nativeElement.querySelectorAll('app-billing-account-form').length;

        component.addBill = true;
        refresh();

        expect(fixture.nativeElement.querySelectorAll('app-billing-account-form').length).toBe(initialCount + 1);
    });

    it('requestCloseAddBill should close directly when the form is untouched', () => {
        component.addBill = true;
        refresh();

        component.requestCloseAddBill();

        expect(component.addBill).toBe(false);
        expect(component.showDiscardConfirm).toBe(false);
    });

    it('requestCloseAddBill should ask for confirmation when the form has unsaved changes', () => {
        component.addBill = true;
        refresh();
        component.billingAccountFormRef!.billingForm.markAsDirty();

        component.requestCloseAddBill();

        expect(component.addBill).toBe(true);
        expect(component.showDiscardConfirm).toBe(true);
    });

    it('confirmDiscardAddBill should close the modal and hide the confirmation', () => {
        component.addBill = true;
        component.showDiscardConfirm = true;

        component.confirmDiscardAddBill();

        expect(component.addBill).toBe(false);
        expect(component.showDiscardConfirm).toBe(false);
    });

    it('cancelDiscardAddBill should only hide the confirmation, keeping the modal open', () => {
        component.addBill = true;
        component.showDiscardConfirm = true;

        component.cancelDiscardAddBill();

        expect(component.addBill).toBe(true);
        expect(component.showDiscardConfirm).toBe(false);
    });

    it('createProductOrder should include buyer, billing account and optional note', () => {
        component.relatedParty = 'party-1';
        component.selectedBillingAddress = { id: 'bill-1', email: 'buyer@example.com' } as any;
        component.orderNote = 'Urgent order';

        const result = (component as any).createProductOrder([{ id: 'prod-item' }]);

        expect(result.productOrderItem).toEqual([{ id: 'prod-item' }]);
        expect(result.relatedParty[0].id).toBe('party-1');
        expect(result.relatedParty[0].role).toBe(environment.BUYER_ROLE);
        expect(result.billingAccount.id).toBe('bill-1');
        expect(result.notificationContact).toBe('buyer@example.com');
        expect(result.note[0].text).toBe('Urgent order');
    });

    it('groupItemsByOwner should keep only items from selected seller', () => {
        component.items = [
            { id: 'one', relatedParty: [{ role: environment.SELLER_ROLE, id: 'seller-a' }] },
            { id: 'two', relatedParty: [{ role: environment.SELLER_ROLE, id: 'seller-b' }] },
        ] as any;

        component.groupItemsByOwner('seller-b');

        expect(component.items).toEqual([{ id: 'two', relatedParty: [{ role: environment.SELLER_ROLE, id: 'seller-b' }] } as any]);
    });

    it('initCheckoutData should set contact and relatedParty from login and load cart', async () => {
        localStorageSpy.getObject.mockReturnValue({
            id: 'user-1',
            user: 'user',
            email: 'user@example.com',
            token: 'token',
            expire: 9999999999,
            partyId: 'party-1',
            username: 'username',
            roles: [],
            organizations: [{ id: 'org-1', partyId: 'party-org' }],
            logged_as: 'user-1',
        } as any);
        cartServiceSpy.getShoppingCart.mockResolvedValue([{ id: 'prod-1', options: { pricing: [] } }] as any);
        vi.spyOn(component, 'getBilling').mockResolvedValue();
        vi.spyOn(component, 'getTotalPrice').mockReturnValue(undefined);

        await component.initCheckoutData();

        expect(component.contact.email).toBe('user@example.com');
        expect(component.contact.username).toBe('username');
        expect(component.relatedParty).toBe('party-1');
        expect(component.items.length).toBe(1);
        expect(component.getBilling).toHaveBeenCalled();
        expect(component.getTotalPrice).toHaveBeenCalled();
    });

    it('initCheckoutData should use organization party when logged_as is organization', async () => {
        localStorageSpy.getObject.mockReturnValue({
            id: 'user-1',
            user: 'user',
            email: 'user@example.com',
            token: 'token',
            expire: 9999999999,
            partyId: 'party-1',
            username: 'username',
            roles: [],
            organizations: [{ id: 'org-1', partyId: 'party-org' }],
            logged_as: 'org-1',
        } as any);
        vi.spyOn(component, 'getBilling').mockResolvedValue();

        await component.initCheckoutData();

        expect(component.relatedParty).toBe('party-org');
    });

    it('getBilling should map accounts and select preferred address', async () => {
        accountSpy.getBillingAccount.mockResolvedValue([
            {
                id: 'ba-1',
                href: '/billing/ba-1',
                name: 'Main billing',
                contact: [
                    {
                        contactMedium: [
                            { mediumType: 'Email', preferred: true, characteristic: { emailAddress: 'bill@example.com' } },
                            { mediumType: 'PostalAddress', characteristic: { city: 'Madrid', country: 'ES', postCode: '28001', stateOrProvince: 'MD', street1: 'Street 1' } },
                            { mediumType: 'TelephoneNumber', characteristic: { phoneNumber: '+34', contactType: 'mobile' } },
                        ],
                    },
                ],
            },
        ] as any);

        await component.getBilling();

        expect(component.billingAddresses.length).toBe(1);
        expect(component.selectedBillingAddress!.id).toBe('ba-1');
        expect(component.validBillAddr).toBe(true);
        expect(component.preferred).toBe(false);
    });

    it('deleteProduct should remove item, emit event and refresh cart', async () => {
        cartServiceSpy.getShoppingCart.mockResolvedValue([]);
        vi.spyOn(component, 'getTotalPrice').mockReturnValue(undefined);
        const product = { id: 'prod-1' } as any;

        await component.deleteProduct(product);
        await flushPromises();

        expect(cartServiceSpy.removeItemShoppingCart).toHaveBeenCalledWith('prod-1');
        expect(eventMessageSpy.emitRemovedCartItem).toHaveBeenCalledWith(product);
        expect(component.getTotalPrice).toHaveBeenCalled();
    });

    it('orderProduct should post order and navigate when no redirect header is returned', async () => {
        vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);
        orderServiceSpy.postProductOrder.mockReturnValue(of(new HttpResponse({ headers: new HttpHeaders() })) as any);
        vi.spyOn(component as any, 'emptyShoppingCart').mockResolvedValue(undefined);
        vi.spyOn(component, 'goToInventory').mockReturnValue(undefined);
        component.items = [
            { id: 'offer-1', options: { pricing: [{ id: 'pop-1' }], characteristics: [{ name: 'size', value: 1 }] } },
        ] as any;
        component.relatedParty = 'party-1';
        component.selectedBillingAddress = { id: 'ba-1', email: 'bill@example.com' } as any;

        await component.orderProduct();

        expect(orderServiceSpy.postProductOrder).toHaveBeenCalled();
        expect((component as any).emptyShoppingCart).toHaveBeenCalled();
        expect(component.goToInventory).toHaveBeenCalled();
        expect(component.loading_purchase).toBe(false);
    });

    it('orderProduct should surface API error message', async () => {
        vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);
        const notificationService = TestBed.inject(NotificationService);
        const errorSpy = vi.spyOn(notificationService, 'showError').mockReturnValue(undefined);
        orderServiceSpy.postProductOrder.mockReturnValue(throwError(() => ({ error: { error: 'Boom' } })));
        component.items = [
            { id: 'offer-1', options: { pricing: [{ id: 'pop-1' }], characteristics: [] } },
        ] as any;
        component.relatedParty = 'party-1';
        component.selectedBillingAddress = { id: 'ba-1', email: 'bill@example.com' } as any;

        await component.orderProduct();

        expect(errorSpy).toHaveBeenCalledWith('SHOPPING_CART._order_error', { details: 'Boom' });
        expect(component.loading_purchase).toBe(false);
    });

    it('handleError should show error and auto-hide after timeout', async () => {
        (component as any).handleError({ error: { error: 'Invalid data' } }, 'fallback');

        expect(component.showError).toBe(true);
        expect(component.errorMessage).toBe('Error: Invalid data');

        await vi.advanceTimersByTimeAsync(3000);
        expect(component.showError).toBe(false);
    });

    it('goToInventory and goToProdDetails should navigate to expected routes', () => {
        component.goToInventory();
        component.goToProdDetails({ id: 'prod-9' } as any);

        expect(routerSpy.navigate).toHaveBeenCalledWith([ProductOrdersPaths.root()]);
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/search/', 'prod-9']);
    });

    it('hasLongWord should respect threshold and undefined strings', () => {
        expect(component.hasLongWord('short words', 20)).toBe(false);
        expect(component.hasLongWord('thiswordiswaytoolong', 10)).toBe(true);
        expect(component.hasLongWord(undefined, 10)).toBe(false);
    });
});
