import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { PriceServiceService } from 'src/app/services/price-service.service';
import { ShoppingCartServiceService } from 'src/app/services/shopping-cart-service.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { PricePlanMetricsService } from 'src/app/services/price-plan-metrics.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { MarkdownService } from 'ngx-markdown';

import { PricePlanDrawerComponent } from './price-plan-drawer.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('PricePlanDrawerComponent', () => {
    let component: PricePlanDrawerComponent;
    let fixture: ComponentFixture<PricePlanDrawerComponent>;
    let cartServiceSpy: MockedObject<ShoppingCartServiceService>;
    let eventMessageSpy: MockedObject<EventMessageService>;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let accountServiceSpy: MockedObject<AccountServiceService>;

    const priceServiceSpy = {
        calculatePrice: vi.fn().mockName("PriceServiceService.calculatePrice"),
        getProductPrice: vi.fn().mockName("PriceServiceService.getProductPrice")
    };
    const pricePlanMetricsSpy = {
        getAppliedMetrics: vi.fn().mockName("PricePlanMetricsService.getAppliedMetrics")
    };

    beforeEach(async () => {
        cartServiceSpy = {
            addItemShoppingCart: vi.fn().mockName("ShoppingCartServiceService.addItemShoppingCart")
        } as unknown as MockedObject<ShoppingCartServiceService>;
        eventMessageSpy = {
            emitAddedCartItem: vi.fn().mockName("EventMessageService.emitAddedCartItem")
        } as unknown as MockedObject<EventMessageService>;
        localStorageSpy = {
            getValidLoginInfo: vi.fn().mockName("LocalStorageService.getValidLoginInfo")
        } as unknown as MockedObject<LocalStorageService>;
        accountServiceSpy = {
            getOrgCountry: vi.fn().mockName("AccountServiceService.getOrgCountry")
        } as unknown as MockedObject<AccountServiceService>;

        priceServiceSpy.calculatePrice.mockReturnValue(of({ orderTotalPrice: [] }));
        priceServiceSpy.getProductPrice.mockResolvedValue(undefined);
        cartServiceSpy.addItemShoppingCart.mockResolvedValue();
        pricePlanMetricsSpy.getAppliedMetrics.mockResolvedValue([]);
        localStorageSpy.getValidLoginInfo.mockReturnValue(null);
        accountServiceSpy.getOrgCountry.mockResolvedValue(null);

        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [PricePlanDrawerComponent],
            providers: [provideTranslateService(),
                provideRouter([]),
                { provide: PriceServiceService, useValue: priceServiceSpy },
                { provide: ShoppingCartServiceService, useValue: cartServiceSpy },
                { provide: EventMessageService, useValue: eventMessageSpy },
                { provide: PricePlanMetricsService, useValue: pricePlanMetricsSpy },
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: AccountServiceService, useValue: accountServiceSpy },
                { provide: MarkdownService, useValue: {} },
                provideHttpClient(withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ]
        })
            .compileComponents();

        fixture = TestBed.createComponent(PricePlanDrawerComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('filterCharacteristics should initialize range defaults and mark optional disabled characteristics', () => {
        component.characteristics = [
            {
                id: 'range-main',
                name: 'Range Main',
                productSpecCharacteristicValue: [{ isDefault: true, valueFrom: 1, valueTo: 20 }],
            },
            {
                id: 'range-enabled',
                name: 'Range Main - enabled',
                productSpecCharacteristicValue: [{ isDefault: true, value: false }],
            },
            {
                id: 'compliance',
                name: 'Compliance:ISO27001',
                productSpecCharacteristicValue: [{ isDefault: true, value: true }],
            },
        ] as any;

        component.filterCharacteristics();

        const characteristicsGroup = component.form.get('characteristics');
        expect(component.filteredCharacteristics.some((c) => c.name === 'Compliance:ISO27001')).toBe(false);
        expect(component.canBeDisabledChars).toContain('range-main');
        expect(component.disabledCharacteristics).toContain('range-main');
        expect(characteristicsGroup?.get('range-main')?.value).toBe(1);
    });

    it('updateOrderChars should infer number type for untouched range value', () => {
        component.filteredCharacteristics = [
            { id: 'range-main', name: 'Range Main', productSpecCharacteristicValue: [] },
        ] as any;
        component.form.setControl('characteristics', (component as any).fb.group({
            'range-main': 40,
        }));

        component.updateOrderChars();

        expect(component.orderChars).toEqual([
            { name: 'Range Main', value: 40, valueType: 'number' },
        ]);
    });

    it('updateOrderChars should infer boolean type only for booleans', () => {
        component.filteredCharacteristics = [
            { id: 'flag', name: 'Feature Enabled', productSpecCharacteristicValue: [] },
        ] as any;
        component.form.setControl('characteristics', (component as any).fb.group({
            flag: true,
        }));

        component.updateOrderChars();

        expect(component.orderChars).toEqual([
            { name: 'Feature Enabled', value: true, valueType: 'boolean' },
        ]);
    });

    it('updateOrderChars should convert string boolean values to real booleans', () => {
        component.filteredCharacteristics = [
            {
                id: 'platinum',
                name: 'platinum',
                productSpecCharacteristicValue: [{ value: true }, { value: false }],
            },
        ] as any;
        component.form.setControl('characteristics', (component as any).fb.group({
            platinum: 'true',
        }));

        component.updateOrderChars();

        expect(component.orderChars).toEqual([
            { name: 'platinum', value: true, valueType: 'boolean' },
        ]);
    });

    it('onToggleChange should disable and re-enable characteristic and trigger recalculation', async () => {
        component.filteredCharacteristics = [
            { id: 'range-main', name: 'Range Main', productSpecCharacteristicValue: [] },
            { id: 'range-enabled', name: 'Range Main - enabled', productSpecCharacteristicValue: [] },
        ] as any;
        component.form.setControl('characteristics', (component as any).fb.group({
            'range-enabled': true,
        }));
        const calculateSpy = vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.onToggleChange({ target: { checked: false } } as any, 'Range Main');
        expect(component.form.get('characteristics')?.get('range-enabled')?.value).toBe(false);
        expect(component.disabledCharacteristics).toContain('range-main');

        await component.onToggleChange({ target: { checked: true } } as any, 'Range Main');
        expect(component.form.get('characteristics')?.get('range-enabled')?.value).toBe(true);
        expect(component.disabledCharacteristics).not.toContain('range-main');
        expect(calculateSpy).toHaveBeenCalledTimes(2);
    });

    it('createOrder should add item to cart and emit AddedCartItem when form is valid', async () => {
        component.productOff = { id: 'off-1', name: 'Offer 1', href: 'off-1', attachment: [] } as any;
        component.form.patchValue({
            selectedPricePlan: { id: 'pp-1' },
            tsAccepted: true,
        });
        component.price = [{ id: 'pp-1' }];
        component.orderChars = [{ name: 'Range Main', value: 40, valueType: 'number' }];
        vi.spyOn(component, 'calculatePrice').mockResolvedValue();
        const onCloseSpy = vi.spyOn(component, 'onClose').mockReturnValue(undefined);

        await component.createOrder();

        expect(cartServiceSpy.addItemShoppingCart).toHaveBeenCalled();
        expect(eventMessageSpy.emitAddedCartItem).toHaveBeenCalled();
        expect(onCloseSpy).toHaveBeenCalled();
    });

    it('ngOnInit should set tsAccepted true when there are no terms and conditions', () => {
        component.productOff = {
            productOfferingPrice: [{ id: 'pp-1' }],
            productOfferingTerm: [],
            attachment: [],
        } as any;
        const cdrSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);

        component.ngOnInit();

        expect(component.form.controls['tsAccepted'].value).toBe(true);
        expect(cdrSpy).toHaveBeenCalled();
    });

    it('ngOnInit should initialize free offering and call filterCharacteristics', () => {
        component.productOff = {
            productOfferingPrice: [],
            productOfferingTerm: [],
            attachment: [],
        } as any;
        component.prodSpec = {
            productSpecCharacteristic: [{ id: 'c1', name: 'char1', productSpecCharacteristicValue: [] }],
        } as any;
        const filterSpy = vi.spyOn(component, 'filterCharacteristics').mockReturnValue(undefined);

        component.ngOnInit();

        expect(component.isFree).toBe(true);
        expect(component.form.get('selectedPricePlan')?.value).toEqual({});
        expect(component.characteristics.length).toBe(1);
        expect(filterSpy).toHaveBeenCalled();
    });

    it('ngOnChanges should set tsAccepted false when opening with a License term', () => {
        component.productOff = {
            productOfferingPrice: [{ id: 'pp-1' }],
            productOfferingTerm: [{ name: 'License', description: 'Accept this license' }],
            attachment: [],
        } as any;
        vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);

        component.ngOnChanges({
            isOpen: { currentValue: true } as any,
        });

        expect(component.tsAndCs.description).toBe('Accept this license');
        expect(component.form.controls['tsAccepted'].value).toBe(false);
    });

    it('ngOnChanges should refresh free-offer characteristics when productOff changes', () => {
        component.prodSpec = {
            productSpecCharacteristic: [{ id: 'c1', name: 'char1', productSpecCharacteristicValue: [] }],
        } as any;
        component.productOff = {
            productOfferingPrice: [],
            attachment: [],
        } as any;
        const filterSpy = vi.spyOn(component, 'filterCharacteristics').mockReturnValue(undefined);

        component.ngOnChanges({
            productOff: { currentValue: component.productOff } as any,
        });

        expect(component.isFree).toBe(true);
        expect(component.form.get('selectedPricePlan')?.value).toEqual({});
        expect(filterSpy).toHaveBeenCalled();
    });

    it('ngOnDestroy should remove keydown listener', () => {
        const removeSpy = vi.spyOn(document, 'removeEventListener').mockReturnValue(undefined);
        component.ngOnDestroy();
        expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
    });

    it('onClose should close drawer and emit closeDrawer event', () => {
        component.isOpen = true;
        const emitSpy = vi.spyOn(component.closeDrawer, 'emit').mockReturnValue(undefined);

        component.onClose();

        expect(component.isOpen).toBe(false);
        expect(emitSpy).toHaveBeenCalled();
    });

    it('onPricePlanSelected should use profile characteristics when present', async () => {
        const pricePlan = {
            id: 'pp-1',
            priceType: 'usage',
            prodSpecCharValueUse: [{ id: 'pc1', name: 'profile-char', productSpecCharacteristicValue: [] }],
        };
        vi.spyOn(component, 'filterCharacteristics').mockReturnValue(undefined);
        vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.onPricePlanSelected(pricePlan);

        expect(component.form.get('selectedPricePlan')?.value).toEqual(pricePlan);
        expect(component.hasProfile).toBe(true);
        expect(component.characteristics).toEqual(pricePlan.prodSpecCharValueUse);
        expect(component.selectedPricePlan).toEqual(pricePlan);
    });

    it('onPricePlanSelected should hide characteristics listed by the related constraint price', async () => {
        component.prodSpec = {
            productSpecCharacteristic: [
                { id: 'char-region', name: 'Region', productSpecCharacteristicValue: [{ value: 'EU', isDefault: true }] },
                { id: 'char-size', name: 'Size', productSpecCharacteristicValue: [{ value: 'Small', isDefault: true }] }
            ]
        } as any;
        const pricePlan = {
            id: 'pp-1',
            priceType: 'usage',
            popRelationship: [{ id: 'constraint-1', relationshipType: 'constraint' }]
        };
        priceServiceSpy.getProductPrice.mockResolvedValue({
            id: 'constraint-1',
            priceType: 'constraint',
            prodSpecCharValueUse: [{ id: 'char-size', name: 'Size' }]
        });
        vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.onPricePlanSelected(pricePlan);

        expect(component.filteredCharacteristics.map((characteristic) => characteristic.name)).toEqual(['Region']);
        expect(priceServiceSpy.getProductPrice).toHaveBeenCalledWith('constraint-1');
    });

    it('onPricePlanSelected should remove only the values listed by a partial constraint', async () => {
        component.prodSpec = {
            productSpecCharacteristic: [
                {
                    id: 'char-region',
                    name: 'Region',
                    productSpecCharacteristicValue: [
                        { value: 'EU', isDefault: true },
                        { value: 'US', isDefault: false }
                    ]
                },
                {
                    id: 'char-vcores',
                    name: 'vCores',
                    productSpecCharacteristicValue: [
                        { valueFrom: 1, valueTo: 386, isDefault: true }
                    ]
                }
            ]
        } as any;
        const pricePlan = {
            id: 'pp-1',
            priceType: 'usage',
            popRelationship: [{ id: 'constraint-1', relationshipType: 'constraint' }]
        };
        priceServiceSpy.getProductPrice.mockResolvedValue({
            id: 'constraint-1',
            priceType: 'constraint',
            prodSpecCharValueUse: [
                {
                    id: 'char-region',
                    name: 'Region',
                    productSpecCharacteristicValue: [{ value: 'EU' }]
                },
                {
                    id: 'char-vcores',
                    name: 'vCores',
                    productSpecCharacteristicValue: [{ valueFrom: 1, valueTo: 3 }]
                }
            ]
        });
        vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.onPricePlanSelected(pricePlan);

        expect(component.filteredCharacteristics[0].productSpecCharacteristicValue as any).toEqual([
            { value: 'US', isDefault: true }
        ]);
        expect(component.filteredCharacteristics[1].productSpecCharacteristicValue as any).toEqual([
            { valueFrom: 4, valueTo: 386, isDefault: true }
        ]);
    });

    it('onPricePlanSelected should load bundled usage metrics', async () => {
        component.prodSpec = { productSpecCharacteristic: [] } as any;
        const pricePlan = {
            id: 'pp-1',
            priceType: 'usage',
            bundledPopRelationship: [{ id: 'pop-1' }, { id: 'pop-2' }],
        };
        pricePlanMetricsSpy.getAppliedMetrics.mockResolvedValue([
            { priceId: 'pop-1', usageSpecId: 'usage-1', unitOfMeasure: 'GB', value: 0 },
        ]);
        vi.spyOn(component, 'filterCharacteristics').mockReturnValue(undefined);
        vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.onPricePlanSelected(pricePlan);

        expect(component.metrics.length).toBe(1);
        expect(component.metrics[0]).toEqual({
            priceId: 'pop-1',
            usageSpecId: 'usage-1',
            unitOfMeasure: 'GB',
            value: 0,
        });
    });

    it('onUsageSpecChange should update selected usage spec and reset selected unit', () => {
        component.selectedUnitOfMeasure = 'GB';

        component.onUsageSpecChange({ target: { value: 'usage-1' } } as any);

        expect(component.selectedUsageSpecId).toBe('usage-1');
        expect(component.selectedUnitOfMeasure).toBeNull();
    });

    it('onMetricChange should update metric value and trigger recalculation', () => {
        const metric = { value: 0, unitOfMeasure: 'GB', usageSpecId: 'u1' };
        const calculateSpy = vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        component.onMetricChange({ target: { valueAsNumber: 25 } } as any, metric);

        expect(metric.value).toBe(25);
        expect(calculateSpy).toHaveBeenCalled();
    });

    it('onValueChange should update form characteristic control and trigger recalculation', async () => {
        component.form.setControl('characteristics', (component as any).fb.group({
            c1: 1,
        }));
        component.filteredCharacteristics = [{ id: 'c1', name: 'Char 1', productSpecCharacteristicValue: [] }] as any;
        component.selectedPricePlan = { id: 'pp-1' };
        pricePlanMetricsSpy.getAppliedMetrics.mockResolvedValue([{ usageSpecId: 'u1', unitOfMeasure: 'GB', value: 0 }]);
        const calculateSpy = vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.onValueChange({ characteristicId: 'c1', selectedValue: 7 });

        expect(component.form.get('characteristics')?.get('c1')?.value).toBe(7);
        expect(pricePlanMetricsSpy.getAppliedMetrics).toHaveBeenCalled();
        const selectedCharsArg = vi.mocked(pricePlanMetricsSpy.getAppliedMetrics).mock.lastCall![1];
        expect(selectedCharsArg).toEqual([{ id: 'c1', value: 7 }]);
        expect(calculateSpy).toHaveBeenCalled();
    });

    it('onValueChange should update metrics using applied metrics service response', async () => {
        component.form.setControl('characteristics', (component as any).fb.group({
            c1: 'small',
        }));
        component.filteredCharacteristics = [{ id: 'c1', name: 'Size', productSpecCharacteristicValue: [] }] as any;
        component.selectedPricePlan = { id: 'pp-1' };
        pricePlanMetricsSpy.getAppliedMetrics.mockResolvedValue([{ usageSpecId: 'u2', unitOfMeasure: 'CPU', value: 0 }]);
        vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.onValueChange({ characteristicId: 'c1', selectedValue: 'large' });

        expect(component.metrics).toEqual([{ usageSpecId: 'u2', unitOfMeasure: 'CPU', value: 0 }]);
    });

    it('calculatePrice should return early for free offers', async () => {
        component.isFree = true;
        component.price = [{ stale: true } as never];
        component.isLoading = true;
        const updateSpy = vi.spyOn(component, 'updateOrderChars').mockReturnValue(undefined);

        await component.calculatePrice();

        expect(updateSpy).toHaveBeenCalled();
        expect(component.price).toEqual([]);
        expect(component.isLoading).toBe(false);
    });

    it('calculatePrice should call price service and map response price ids', async () => {
        component.isFree = false;
        component.isCustom = false;
        component.productOff = { id: 'off-1' } as any;
        component.selectedPricePlan = { id: 'pp-1' };
        component.form.patchValue({
            selectedPricePlan: { id: 'pp-1', href: 'pp-1', name: 'Plan 1' },
        });
        component.orderChars = [{ name: 'Range Main', value: 40, valueType: 'number' }];
        component.metrics = [{ usageSpecId: 'u1', unitOfMeasure: 'GB', value: 10 }];
        vi.spyOn(component, 'updateOrderChars').mockImplementation(() => { });
        priceServiceSpy.calculatePrice.mockReturnValue(of({
            orderTotalPrice: [
                { priceType: 'recurring', price: { taxIncludedAmount: { value: 12, unit: 'EUR' } } },
            ],
        }));

        await component.calculatePrice();

        expect(priceServiceSpy.calculatePrice).toHaveBeenCalled();
        expect(component.price.length).toBe(1);
        expect(component.price[0].id).toBe('pp-1');
        expect(component.isLoading).toBe(false);
    });

    it('calculatePrice should set isLoading false when price service fails', async () => {
        component.isFree = false;
        component.isCustom = false;
        component.productOff = { id: 'off-1' } as any;
        component.form.patchValue({
            selectedPricePlan: { id: 'pp-1', href: 'pp-1', name: 'Plan 1' },
        });
        vi.spyOn(component, 'updateOrderChars').mockImplementation(() => { });
        priceServiceSpy.calculatePrice.mockReturnValue(throwError(() => new Error('fail')));

        await component.calculatePrice();

        expect(component.isLoading).toBe(false);
    });

    it('createOrder should return early when form is invalid', async () => {
        component.form.patchValue({
            selectedPricePlan: null,
            tsAccepted: false,
        });
        const closeSpy = vi.spyOn(component, 'onClose').mockReturnValue(undefined);

        await component.createOrder();

        expect(cartServiceSpy.addItemShoppingCart).not.toHaveBeenCalled();
        expect(closeSpy).not.toHaveBeenCalled();
    });

    it('createOrder should set custom pricing payload when isCustom is true', async () => {
        component.isCustom = true;
        component.productOff = { id: 'off-1', name: 'Offer 1', href: 'off-1', attachment: [] } as any;
        component.form.patchValue({
            selectedPricePlan: { id: 'pp-custom' },
            tsAccepted: true,
        });
        component.price = [];
        vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.createOrder();

        const sentPayload = vi.mocked(cartServiceSpy.addItemShoppingCart).mock.lastCall![0] as {
            options: {
                pricing: unknown;
            };
        };
        expect(sentPayload.options.pricing).toEqual([{ id: 'pp-custom' }]);
    });

    it('getProductImage should return placeholder when there are no images', () => {
        component.images = [];
        expect(component.getProductImage()).toBe('https://placehold.co/600x400/svg');
    });

    it('getProductImage should return first image url when available', () => {
        component.images = [{ url: 'https://example.com/img.png' }] as any;
        expect(component.getProductImage()).toBe('https://example.com/img.png');
    });

    it('checkBuyerCountry should leave missingBuyerCountry false when acting as an individual', async () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue({ id: 'user-1', logged_as: 'user-1', organizations: [] } as any);

        await (component as any).checkBuyerCountry();

        expect(component.missingBuyerCountry).toBe(false);
        expect(accountServiceSpy.getOrgCountry).not.toHaveBeenCalled();
    });

    it('checkBuyerCountry should flag missingBuyerCountry when the logged-in org has no country set', async () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue({
            id: 'user-1',
            logged_as: 'org-1',
            organizations: [{ id: 'org-1', partyId: 'party-org-1' }],
        } as any);
        accountServiceSpy.getOrgCountry.mockResolvedValue(null);

        await (component as any).checkBuyerCountry();

        expect(component.buyerOrgPartyId).toBe('party-org-1');
        expect(accountServiceSpy.getOrgCountry).toHaveBeenCalledWith('party-org-1');
        expect(component.missingBuyerCountry).toBe(true);
    });

    it('checkBuyerCountry should leave missingBuyerCountry false when the logged-in org already has a country', async () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue({
            id: 'user-1',
            logged_as: 'org-1',
            organizations: [{ id: 'org-1', partyId: 'party-org-1' }],
        } as any);
        accountServiceSpy.getOrgCountry.mockResolvedValue('ES');

        await (component as any).checkBuyerCountry();

        expect(component.missingBuyerCountry).toBe(false);
    });

    it('onCountrySaved should close the modal, clear the flag and recalculate the price', async () => {
        component.showSetCountryModal = true;
        component.missingBuyerCountry = true;
        const calcSpy = vi.spyOn(component, 'calculatePrice').mockResolvedValue();

        await component.onCountrySaved();

        expect(component.showSetCountryModal).toBe(false);
        expect(component.missingBuyerCountry).toBe(false);
        expect(calcSpy).toHaveBeenCalled();
    });

    it('calculatePrice should not throw when no price plan is selected yet (e.g. right after onCountrySaved opens the drawer before a plan is picked)', async () => {
        component.isCustom = false;
        component.isFree = false;
        component.form.get('selectedPricePlan')?.setValue(null);
        priceServiceSpy.calculatePrice.mockClear();

        await expect(component.calculatePrice()).resolves.not.toThrow();

        expect(priceServiceSpy.calculatePrice).not.toHaveBeenCalled();
    });
});
