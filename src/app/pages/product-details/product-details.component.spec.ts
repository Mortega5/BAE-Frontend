import type { MockedObject } from "vitest";
import { provideMarkdown } from 'ngx-markdown';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NEVER, Subject } from 'rxjs';
import { Location } from '@angular/common';

import { ProductDetailsComponent } from './product-details.component';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { PriceServiceService } from 'src/app/services/price-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ShoppingCartServiceService } from 'src/app/services/shopping-cart-service.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { UsageServiceService } from 'src/app/services/usage-service.service';
import { environment } from 'src/environments/environment';

describe('ProductDetailsComponent', () => {
    beforeEach(() => {
        vi.useFakeTimers({ advanceTimeDelta: 1, shouldAdvanceTime: true });
    });
    afterEach(() => {
        vi.useRealTimers();
    });
    let component: ProductDetailsComponent;
    let fixture: ComponentFixture<ProductDetailsComponent>;
    let apiSpy: MockedObject<ApiServiceService>;
    let priceSpy: MockedObject<PriceServiceService>;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let cartSpy: MockedObject<ShoppingCartServiceService>;
    let eventMessageSpy: MockedObject<EventMessageService>;
    let accountSpy: MockedObject<AccountServiceService>;
    let usageSpy: MockedObject<UsageServiceService>;
    let routerSpy: MockedObject<Router>;
    let locationSpy: MockedObject<Location>;
    let messages$: Subject<any>;

    const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

    beforeEach(async () => {
        apiSpy = {
            getProductById: vi.fn().mockName("ApiServiceService.getProductById"),
            getProductSpecification: vi.fn().mockName("ApiServiceService.getProductSpecification"),
            getProductPrice: vi.fn().mockName("ApiServiceService.getProductPrice"),
            getProductPrices: vi.fn().mockName("ApiServiceService.getProductPrices"),
            getOfferingPrice: vi.fn().mockName("ApiServiceService.getOfferingPrice"),
            getServiceSpec: vi.fn().mockName("ApiServiceService.getServiceSpec"),
            getResourceSpec: vi.fn().mockName("ApiServiceService.getResourceSpec"),
            getComplianceLevel: vi.fn().mockName("ApiServiceService.getComplianceLevel")
        } as unknown as MockedObject<ApiServiceService>;
        priceSpy = {
            calculatePrice: vi.fn().mockName("PriceServiceService.calculatePrice")
        } as unknown as MockedObject<PriceServiceService>;
        localStorageSpy = {
            getObject: vi.fn().mockName("LocalStorageService.getObject"),
            getValidLoginInfo: vi.fn().mockName("LocalStorageService.getValidLoginInfo"),
            getItem: vi.fn().mockName("LocalStorageService.getItem"),
            setItem: vi.fn().mockName("LocalStorageService.setItem"),
            removeItem: vi.fn().mockName("LocalStorageService.removeItem")
        } as unknown as MockedObject<LocalStorageService>;
        cartSpy = {
            addItemShoppingCart: vi.fn().mockName("ShoppingCartServiceService.addItemShoppingCart"),
            removeItemShoppingCart: vi.fn().mockName("ShoppingCartServiceService.removeItemShoppingCart"),
            getShoppingCart: vi.fn().mockName("ShoppingCartServiceService.getShoppingCart")
        } as unknown as MockedObject<ShoppingCartServiceService>;
        eventMessageSpy = {
            emitAddedCartItem: vi.fn().mockName("EventMessageService.emitAddedCartItem"),
            emitRemovedCartItem: vi.fn().mockName("EventMessageService.emitRemovedCartItem")
        } as unknown as MockedObject<EventMessageService>;
        accountSpy = {
            getOrgInfo: vi.fn().mockName("AccountServiceService.getOrgInfo")
        } as unknown as MockedObject<AccountServiceService>;
        usageSpy = {
            getUsageSpec: vi.fn().mockName("UsageServiceService.getUsageSpec")
        } as unknown as MockedObject<UsageServiceService>;
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        locationSpy = {
            back: vi.fn().mockName("Location.back")
        } as unknown as MockedObject<Location>;

        messages$ = new Subject<any>();
        (eventMessageSpy as any).messages$ = messages$.asObservable();

        localStorageSpy.getObject.mockReturnValue({} as any);
        localStorageSpy.getValidLoginInfo.mockReturnValue(null);
        localStorageSpy.getItem.mockReturnValue(null);
        apiSpy.getComplianceLevel.mockReturnValue('NL');
        cartSpy.addItemShoppingCart.mockResolvedValue();
        cartSpy.removeItemShoppingCart.mockResolvedValue();
        cartSpy.getShoppingCart.mockResolvedValue([]);
        accountSpy.getOrgInfo.mockResolvedValue({ id: 'org-1', tradingName: 'Org One' } as any);
        usageSpy.getUsageSpec.mockResolvedValue({ id: 'usage-1', description: 'Usage spec description' });

        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [ProductDetailsComponent],
            providers: [provideTranslateService(),
                provideMarkdown(),
                { provide: ApiServiceService, useValue: apiSpy },
                { provide: PriceServiceService, useValue: priceSpy },
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: ShoppingCartServiceService, useValue: cartSpy },
                { provide: EventMessageService, useValue: eventMessageSpy },
                { provide: AccountServiceService, useValue: accountSpy },
                { provide: UsageServiceService, useValue: usageSpy },
                { provide: Router, useValue: routerSpy },
                { provide: Location, useValue: locationSpy },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        // Never emits: the zoneless fixture renders while a test awaits, and these specs drive the offer by hand
                        paramMap: NEVER,
                        snapshot: {
                            paramMap: { get: vi.fn().mockName('paramMap.get').mockReturnValue('prod-1') },
                        },
                    },
                },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductDetailsComponent);
        component = fixture.componentInstance;
    });

    afterEach(() => {
        messages$.complete();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('toggleQuoteModal should open quote modal', () => {
        component.showQuoteModal = false;

        component.toggleQuoteModal();

        expect(component.showQuoteModal).toBe(true);
    });

    it('getComplianceDescription should return translation keys by level', () => {
        component.complianceLevel = 'NL';
        expect(component.getComplianceDescription()).toBe('PRODUCT_DETAILS._compliance_no_level_desc');

        component.complianceLevel = 'BL';
        expect(component.getComplianceDescription()).toBe('PRODUCT_DETAILS._compliance_baseline_desc');

        component.complianceLevel = 'P';
        expect(component.getComplianceDescription()).toBe('PRODUCT_DETAILS._compliance_professional_desc');

        component.complianceLevel = 'PP';
        expect(component.getComplianceDescription()).toBe('PRODUCT_DETAILS._compliance_professional_plus_desc');

        component.complianceLevel = 'UNKNOWN';
        expect(component.getComplianceDescription()).toBe('');
    });

    it('toggleCartSelection should add directly to cart when no extra selections are needed', () => {
        component.productOff = {
            id: 'prod-1',
            productOfferingPrice: [{ id: 'price-1', priceType: 'oneTime' }],
            productOfferingTerm: [],
        } as any;
        component.prodSpec = {
            productSpecCharacteristic: [
                {
                    name: 'capacity',
                    productSpecCharacteristicValue: [{ isDefault: true, value: '10' }],
                },
            ],
        } as any;
        vi.spyOn(component, 'addProductToCart').mockImplementation(async () => {
        });

        component.toggleCartSelection();

        expect(component.selected_price!.id).toBe('price-1');
        expect(component.selected_chars.length).toBe(1);
        expect(component.cartSelection).toBe(false);
        expect(component.addProductToCart).toHaveBeenCalledWith(component.productOff as any, false);
    });

    it('toggleCartSelection should open selector when multiple options exist', () => {
        component.productOff = {
            id: 'prod-1',
            productOfferingPrice: [{ id: 'price-1' }, { id: 'price-2' }],
            productOfferingTerm: [{ name: 'License' }],
        } as any;
        component.prodSpec = {
            productSpecCharacteristic: [
                {
                    name: 'capacity',
                    productSpecCharacteristicValue: [
                        { isDefault: true, value: '10' },
                        { isDefault: false, value: '20' },
                    ],
                },
            ],
        } as any;
        const detectSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);
        vi.spyOn(component, 'addProductToCart').mockImplementation(async () => {
        });

        component.toggleCartSelection();

        expect(component.check_prices).toBe(true);
        expect(component.check_char).toBe(true);
        expect(component.check_terms).toBe(true);
        expect(component.cartSelection).toBe(true);
        expect(component.addProductToCart).not.toHaveBeenCalled();
        expect(detectSpy).toHaveBeenCalled();
    });

    it('addProductToCart should skip when product has no prices', async () => {
        await component.addProductToCart(undefined, true);
        await component.addProductToCart({ id: 'prod-1' } as any, true);

        expect(cartSpy.addItemShoppingCart).not.toHaveBeenCalled();
        expect(eventMessageSpy.emitAddedCartItem).not.toHaveBeenCalled();
    });

    it('addProductToCart should add item, emit event and reset selection state', async () => {
        component.images = [{ url: 'https://example.com/image.png' }] as any;
        component.selected_chars = [{ characteristic: { name: 'capacity' }, value: { value: 10 } }] as any;
        component.selected_price = { id: 'price-1' };
        component.selected_terms = true;
        component.cartSelection = true;
        const product = {
            id: 'prod-1',
            name: 'Product One',
            href: 'urn:product:1',
            productOfferingPrice: [{ id: 'price-1' }],
        } as any;
        vi.spyOn(component as any, 'showToast').mockImplementation(() => { });
        vi.spyOn(component as any, 'resetSelections');
        const detectSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);

        await component.addProductToCart(product, true);

        expect(cartSpy.addItemShoppingCart).toHaveBeenCalledWith(expect.objectContaining({
            id: 'prod-1',
            image: 'https://example.com/image.png',
            termsAccepted: true,
        }));
        expect(eventMessageSpy.emitAddedCartItem).toHaveBeenCalledWith(product);
        expect((component as any).showToast).toHaveBeenCalled();
        expect((component as any).resetSelections).toHaveBeenCalled();
        expect(component.cartSelection).toBe(false);
        expect(component.selected_chars).toEqual([]);
        expect(component.selected_terms).toBe(false);
        expect(detectSpy).toHaveBeenCalled();
    });

    it('addProductToCart should expose service error message', async () => {
        cartSpy.addItemShoppingCart.mockRejectedValue({ error: { error: 'Boom' } });
        const product = {
            id: 'prod-1',
            name: 'Product One',
            href: 'urn:product:1',
            productOfferingPrice: [{ id: 'price-1' }],
        } as any;
        vi.spyOn(component as any, 'showToast').mockImplementation(() => { });

        component.addProductToCart(product, false);
        await vi.advanceTimersByTimeAsync(0);

        expect(component.showError).toBe(true);
        expect(component.errorMessage).toBe('Error: Boom');
        expect((component as any).showToast).not.toHaveBeenCalled();
        expect(eventMessageSpy.emitAddedCartItem).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(3000);
        expect(component.showError).toBe(false);
    });

    it('hideCartSelection should reset selection state', () => {
        component.cartSelection = true;
        component.check_char = true;
        component.check_terms = true;
        component.check_prices = true;
        component.selected_chars = [{ characteristic: {}, value: {} }] as any;
        component.selected_price = { id: 'p1' };
        component.selected_terms = true;
        const detectSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);

        component.hideCartSelection();

        expect(component.cartSelection).toBe(false);
        expect(component.check_char).toBe(false);
        expect(component.check_terms).toBe(false);
        expect(component.check_prices).toBe(false);
        expect(component.selected_chars).toEqual([]);
        expect(component.selected_price).toEqual({});
        expect(component.selected_terms).toBe(false);
        expect(detectSpy).toHaveBeenCalled();
    });

    it('deleteProduct should remove from cart and emit removed event', async () => {
        component.toastVisibility = true;
        const product = { id: 'prod-1' } as any;

        await component.deleteProduct(product);

        expect(cartSpy.removeItemShoppingCart).toHaveBeenCalledWith('prod-1');
        expect(eventMessageSpy.emitRemovedCartItem).toHaveBeenCalledWith(product);
        expect(component.toastVisibility).toBe(false);
    });

    it('deleteProduct should only clear toast when product is undefined', async () => {
        component.toastVisibility = true;

        await component.deleteProduct(undefined);

        expect(cartSpy.removeItemShoppingCart).not.toHaveBeenCalled();
        expect(eventMessageSpy.emitRemovedCartItem).not.toHaveBeenCalled();
        expect(component.toastVisibility).toBe(false);
    });

    it('goTo and back should delegate navigation to router/location', () => {
        component.goTo('/search');
        component.back();

        expect(routerSpy.navigate).toHaveBeenCalledWith(['/search']);
        expect(locationSpy.back).toHaveBeenCalled();
    });

    it('openDrawer and closeDrawer should toggle drawer state', () => {
        component.isDrawerOpen = false;

        component.openDrawer();
        expect(component.isDrawerOpen).toBe(true);

        component.closeDrawer();
        expect(component.isDrawerOpen).toBe(false);
    });

    it('getProductImage should return first image url or placeholder', () => {
        component.images = [{ url: 'https://example.com/image.png' }] as any;
        expect(component.getProductImage()).toBe('https://example.com/image.png');

        component.images = [];
        expect(component.getProductImage()).toBe('https://placehold.co/600x400/svg');
    });

    it('toggleTermsReadMore should switch expanded state', () => {
        component.showTermsMore = false;
        component.toggleTermsReadMore();
        expect(component.showTermsMore).toBe(true);

        component.toggleTermsReadMore();
        expect(component.showTermsMore).toBe(false);
    });

    it('checkOverflow should update read-more visibility', () => {
        component.termsTextRef = {
            nativeElement: { scrollHeight: 120, clientHeight: 80 },
        } as any;
        component.checkOverflow();
        expect(component.showReadMoreButton).toBe(true);

        component.termsTextRef = {
            nativeElement: { scrollHeight: 80, clientHeight: 120 },
        } as any;
        component.checkOverflow();
        expect(component.showReadMoreButton).toBe(false);
    });

    it('getOwner should fetch organization details for seller related party', async () => {
        component.prodSpec = {
            relatedParty: [
                { role: environment.SELLER_ROLE, id: 'urn:ngsi-ld:organization:provider-1' },
                { role: 'buyer', id: 'urn:ngsi-ld:party:buyer-1' },
            ],
        } as any;

        component.getOwner();
        await flushPromises();

        expect(accountSpy.getOrgInfo).toHaveBeenCalledWith('urn:ngsi-ld:organization:provider-1');
        expect(component.orgInfo).toEqual({ id: 'org-1', tradingName: 'Org One' } as any);
    });

    it('goToOrgDetails should navigate to organization details page', () => {
        component.goToOrgDetails('org-42');

        expect(routerSpy.navigate).toHaveBeenCalledWith(['/org-details', 'org-42']);
    });

    it('loadUsageMetrics should collect linked metrics and deduplicate by usageSpecId + metric name', async () => {
        apiSpy.getProductPrices.mockImplementation(async (ids: string[]) => ids.map((id: string) => id === 'price-comp-1'
            ? {
                id,
                usageSpecId: 'usage-1',
                unitOfMeasure: { amount: 1, units: 'RAM_gb_hour' },
                description: 'Fallback RAM description',
            }
            : {
                id,
                usageSpecId: 'usage-2',
                unitOfMeasure: { amount: 1, units: 'CPU_core_hour' },
                description: 'Fallback CPU description',
            }));
        usageSpy.getUsageSpec.mockImplementation(async (id: string) => {
            if (id === 'usage-1') {
                return { id: 'usage-1', description: 'RAM metric description' };
            }
            return { id: 'usage-2', description: 'CPU metric description' };
        });

        await component.loadUsageMetrics([
            {
                bundledPopRelationship: [{ id: 'price-comp-1' }, { id: 'price-comp-2' }, { id: 'price-comp-1' }],
            },
        ]);

        expect(component.usageMetrics.length).toBe(2);
        expect(component.usageMetrics).toEqual(expect.arrayContaining([expect.objectContaining({
            usageSpecId: 'usage-1',
            name: 'RAM_gb_hour',
            description: 'RAM metric description',
        })]));
        expect(component.usageMetrics).toEqual(expect.arrayContaining([expect.objectContaining({
            usageSpecId: 'usage-2',
            name: 'CPU_core_hour',
            description: 'CPU metric description',
        })]));
        expect(usageSpy.getUsageSpec).toHaveBeenCalledTimes(2);
    });

    it('loadUsageMetrics should fallback to product offering price description when usage spec cannot be loaded', async () => {
        usageSpy.getUsageSpec.mockRejectedValue(new Error('cannot load usage spec'));

        await component.loadUsageMetrics([
            {
                usageSpecId: 'usage-1',
                unitOfMeasure: { units: 'Requests_hour' } as never,
                description: 'Requests per hour description',
            },
        ]);

        expect(component.usageMetrics.length).toBe(1);
        expect(component.usageMetrics[0].name).toBe('Requests_hour');
        expect(component.usageMetrics[0].description).toBe('Requests per hour description');
    });

    it('loadUsageMetrics should ignore entries without usageSpecId or metric unit name', async () => {
        await component.loadUsageMetrics([
            { usageSpecId: 'usage-1' },
            { unitOfMeasure: { units: 'GB_hour' } },
            { usageSpecId: 'usage-2', unitOfMeasure: { amount: 1 } },
        ] as any[]);

        expect(component.usageMetrics).toEqual([]);
    });

    it('hasLongWord and normalizeName should handle edge cases', () => {
        expect(component.hasLongWord('short words', 20)).toBe(false);
        expect(component.hasLongWord('averyveryverylongword', 10)).toBe(true);
        expect(component.hasLongWord(undefined, 10)).toBe(false);
        expect(component.normalizeName('Compliance:ISO/IEC 27001')).toBe('ISO/IEC 27001');
        expect(component.normalizeName(undefined)).toBe('');
    });

    it('getCharacteristicValueLabel should stringify object values and append unit', () => {
        const label = component.getCharacteristicValueLabel({
            value: { issuer: 'vault', endpoint: 'https://example.test' },
            unitOfMeasure: 'json',
        });

        expect(label).toBe('{"issuer":"vault","endpoint":"https://example.test"} (json)');
    });

    it('getCharacteristicValueLabel should keep boolean false and omit empty unit', () => {
        const label = component.getCharacteristicValueLabel({
            value: false,
        });

        expect(label).toBe('false');
    });

    it('getCharacteristicRangeLabel should support object unit and avoid empty parenthesis', () => {
        const withUnit = component.getCharacteristicRangeLabel({
            valueFrom: 1,
            valueTo: 10,
            unitOfMeasure: { units: 'GB' } as never,
        });
        const withoutUnit = component.getCharacteristicRangeLabel({
            valueFrom: 5,
            valueTo: 15,
            unitOfMeasure: {} as never,
        });

        expect(withUnit).toBe('1 - 10 (GB)');
        expect(withoutUnit).toBe('5 - 15');
    });

    it('getCharacteristicValuePreview should truncate long values with ellipsis', () => {
        const longValue = 'x'.repeat(140);
        const preview = component.getCharacteristicValuePreview({
            value: longValue,
        });

        expect(preview.endsWith('...')).toBe(true);
        expect(preview.length).toBe(123);
    });

    it('getCharacteristicRangePreview should keep short values unchanged', () => {
        const preview = component.getCharacteristicRangePreview({
            valueFrom: 1,
            valueTo: 3,
            unitOfMeasure: 'GB',
        });

        expect(preview).toBe('1 - 3 (GB)');
    });

    it('isOptionalCharacteristic should detect companion - enabled characteristic', () => {
        component.prodSpec = {
            productSpecCharacteristic: [
                { name: 'Storage' },
                { name: 'Storage - enabled' },
                { name: 'RAM' },
            ],
        } as any;

        expect(component.isOptionalCharacteristic({ name: 'Storage' })).toBe(true);
        expect(component.isOptionalCharacteristic({ name: 'RAM' })).toBe(false);
    });

    it('boolean helpers should classify boolean characteristics and return default state', () => {
        const boolChar = {
            productSpecCharacteristicValue: [
                { value: true, isDefault: false },
                { value: false, isDefault: true },
            ],
        };
        const nonBoolChar = {
            productSpecCharacteristicValue: [
                { value: 'small', isDefault: true },
                { value: 'large', isDefault: false },
            ],
        };

        expect(component.isBooleanCharacteristic(boolChar)).toBe(true);
        expect(component.getBooleanDefaultValue(boolChar)).toBe(false);
        expect(component.isBooleanCharacteristic(nonBoolChar)).toBe(false);
        expect(component.getBooleanDefaultValue({ productSpecCharacteristicValue: [] })).toBe(false);
    });
});
