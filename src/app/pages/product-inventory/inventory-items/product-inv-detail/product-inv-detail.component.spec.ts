import type { MockedObject } from "vitest";
import { provideMarkdown } from 'ngx-markdown';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { Location } from '@angular/common';
import { ProductInventoryPaths } from '../../product-inventory.paths';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { ProductInventoryServiceService } from 'src/app/services/product-inventory-service.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { ProductInvDetailComponent } from './product-inv-detail.component';
import { LocaleDatePipe } from 'src/app/shared/pipes/locale-date.pipe';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('ProductInvDetailComponent', () => {
    let component: ProductInvDetailComponent;
    let fixture: ComponentFixture<ProductInvDetailComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [LocaleDatePipe, ProductInvDetailComponent],
            providers: [provideTranslateService(), provideRouter([]), provideMarkdown(), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(ProductInvDetailComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});

/** Without Zone.js, whenStable() does not wait for the promises of the mocked services: let them (and what follows them) settle. */
const settle = async (fixture: ComponentFixture<ProductInvDetailComponent>) => {
    for (let turn = 0; turn < 5; turn++) {
        await new Promise(resolve => setTimeout(resolve));
        fixture.detectChanges();
    }
    await fixture.whenStable();
};

describe('ProductInvDetailComponent as a route', () => {
    let inventory: MockedObject<ProductInventoryServiceService>;

    const create = async (state: any) => {
        history.replaceState(state, '');
        inventory = {
            getProduct: vi.fn().mockName("ProductInventoryServiceService.getProduct")
        } as unknown as MockedObject<ProductInventoryServiceService>;
        inventory.getProduct.mockResolvedValue({ id: 'inv-1', productOffering: { id: 'offer-1' } });
        // What follows reading the item is not what these tests are about
        const api = {
            getProductById: vi.fn().mockName("ApiServiceService.getProductById"),
            getProductSpecification: vi.fn().mockName("ApiServiceService.getProductSpecification"),
            getOfferingPrice: vi.fn().mockName("ApiServiceService.getOfferingPrice")
        };
        api.getProductById.mockRejectedValue(new Error('stop'));
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [LocaleDatePipe, ProductInvDetailComponent],
            providers: [provideTranslateService(),
                provideRouter([]),
                provideMarkdown(),
                { provide: ProductInventoryServiceService, useValue: inventory },
                { provide: ApiServiceService, useValue: api },
                { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'inv-1' } } } },
                provideHttpClient(withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ]
        }).compileComponents();
        const fixture = TestBed.createComponent(ProductInvDetailComponent);
        fixture.detectChanges();
        await settle(fixture);
        return fixture.componentInstance;
    };

    afterEach(() => history.replaceState(null, ''));

    it('shows the item handed over by the navigation first, and reads it again meanwhile', async () => {
        const handedOver = { id: 'inv-1', productOffering: { id: 'offer-1' }, name: 'handed over' };
        const component = await create({ inv: handedOver });
        // The item is read again once, in the background, and what it returns replaces the copy that was handed over
        expect(inventory.getProduct).toHaveBeenCalledTimes(1);
        expect(component.prod).toEqual({ id: 'inv-1', productOffering: { id: 'offer-1' } });
    });

    it('asks for the item by id when nothing was handed over (a reload, a shared link)', async () => {
        await create(null);
        expect(inventory.getProduct).toHaveBeenCalledWith('inv-1', expect.anything());
    });

    it('shows the item and flags it as unavailable when its offering cannot be read, instead of staying empty', async () => {
        vi.spyOn(console, 'error').mockReturnValue(undefined);
        const component = await create({ inv: { id: 'inv-1', productOffering: { id: 'offer-1' } } });

        expect(component.offeringUnavailable).toBe(true);
        expect(component.notFound).toBe(false);
        expect(component.loading).toBe(false);
    });

    it('goes to the list when it was opened by its address: there is no page of the app to go back to', async () => {
        const component = await create({ inv: { id: 'inv-1', productOffering: { id: 'offer-1' } } });
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
        const back = vi.spyOn(TestBed.inject(Location), 'back').mockReturnValue(undefined);
        vi.spyOn(router as any, 'lastSuccessfulNavigation', 'get').mockReturnValue((() => ({ previousNavigation: null })) as any);

        component.back();

        expect(navigate).toHaveBeenCalledWith([ProductInventoryPaths.products()]);
        expect(back).not.toHaveBeenCalled();
    });

    it('goes back in the history when the user came from another page of the app', async () => {
        const component = await create({ inv: { id: 'inv-1', productOffering: { id: 'offer-1' } } });
        const router = TestBed.inject(Router);
        const back = vi.spyOn(TestBed.inject(Location), 'back').mockReturnValue(undefined);
        vi.spyOn(router as any, 'lastSuccessfulNavigation', 'get').mockReturnValue((() => ({ previousNavigation: {} })) as any);

        component.back();

        expect(back).toHaveBeenCalled();
    });

    it('does not use an item handed over for another product', async () => {
        await create({ inv: { id: 'other', productOffering: { id: 'offer-2' } } });
        expect(inventory.getProduct).toHaveBeenCalled();
    });
});

describe('ProductInvDetailComponent loaded', () => {
    const API_SPEC = {
        id: 'svc-1', name: 'Energy API', description: 'The API',
        specCharacteristic: [
            { name: 'apiUrl', characteristicValueSpecification: [{ value: 'https://api.example.org' }] },
            { name: 'apiOperations', characteristicValueSpecification: [{ value: [{ id: 'op1', action: 'read', path: '/items' }] }] },
        ],
    };
    const offering = {
        id: 'offer-1', name: 'Hourly energy', description: 'Short text', version: '1.2', lastUpdate: '2026-01-28T10:00:00Z',
        category: [{ id: 'cat-1', name: 'Energy' }],
        productSpecification: { id: 'spec-1' },
        productOfferingTerm: [
            { name: 'License', description: 'MIT license text' },
            { name: 'terms-file', description: 'https://media.example.org/f/abc_Conditions.pdf' },
        ],
        serviceLevelAgreement: { name: '99.9% availability' },
    };
    const spec: any = {
        id: 'spec-1', description: 'The long description of the product',
        attachment: [
            { name: 'Profile Picture', attachmentType: 'Picture', url: 'https://media.example.org/logo.png' },
            { id: 'a1', name: 'Manual.pdf', attachmentType: 'Document', url: 'https://media.example.org/manual.pdf' },
        ],
        serviceSpecification: [{ id: 'svc-1' }],
        resourceSpecification: [],
        relatedParty: [{ id: 'urn:ngsi-ld:organization:seller', role: 'Seller' }],
    };
    afterEach(() => { delete (spec as any).productSpecCharacteristic; history.replaceState(null, ''); });
    let api: MockedObject<ApiServiceService>;
    let accounts: MockedObject<AccountServiceService>;

    const create = async (item: any, sellerFails = false, fresh?: any) => {
        api = {
            getProductById: vi.fn().mockName("ApiServiceService.getProductById"),
            getProductSpecification: vi.fn().mockName("ApiServiceService.getProductSpecification"),
            getServiceSpec: vi.fn().mockName("ApiServiceService.getServiceSpec"),
            getResourceSpec: vi.fn().mockName("ApiServiceService.getResourceSpec"),
            getOfferingPrice: vi.fn().mockName("ApiServiceService.getOfferingPrice")
        } as unknown as MockedObject<ApiServiceService>;
        api.getProductById.mockResolvedValue(offering as any);
        api.getProductSpecification.mockResolvedValue(spec as any);
        api.getServiceSpec.mockResolvedValue(API_SPEC);
        accounts = {
            getOrgInfo: vi.fn().mockName("AccountServiceService.getOrgInfo")
        } as unknown as MockedObject<AccountServiceService>;
        if (sellerFails)
            accounts.getOrgInfo.mockRejectedValue(new Error('down'));
        else
            accounts.getOrgInfo.mockResolvedValue({ tradingName: 'Acme Energy' } as unknown as Awaited<ReturnType<AccountServiceService['getOrgInfo']>>);
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [LocaleDatePipe, ProductInvDetailComponent],
            providers: [provideTranslateService(),
                provideRouter([]),
                provideMarkdown(),
                { provide: ApiServiceService, useValue: api },
                { provide: AccountServiceService, useValue: accounts },
                { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => item.id } } } },
                // What the item is when it is read again
                { provide: ProductInventoryServiceService, useValue: { getProduct: () => (fresh ? Promise.resolve(fresh) : Promise.reject(new Error('down'))) } },
                provideHttpClient(withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ]
        }).compileComponents();
        // The list hands over the item it already has
        history.replaceState({ inv: item }, '');
        const fixture = TestBed.createComponent(ProductInvDetailComponent);
        fixture.detectChanges();
        await settle(fixture);
        fixture.detectChanges();
        return fixture;
    };
    const item = { id: 'inv-1', status: 'active', startDate: '2026-11-17T09:30:00Z', productOffering: { id: 'offer-1' }, productCharacteristic: [{ name: 'Zone', value: 'EU' }] };
    const find = (fixture: ComponentFixture<ProductInvDetailComponent>, cy: string) => fixture.nativeElement.querySelector(`[data-cy="${cy}"]`);

    it('shows what the product is: a small thumbnail, its name, and where it is read', async () => {
        const fixture = await create(item);
        const component = fixture.componentInstance;

        expect(component.thumbnail).toBe('https://media.example.org/logo.png');
        expect(find(fixture, 'inventoryName').textContent).toContain('Hourly energy');
        expect(component.access?.url).toBe('https://api.example.org');
        expect(find(fixture, 'inventoryThumbnail').className).toContain('size-20');
    });

    it('has the documents, the license, the files of conditions and the SLA of the offering', async () => {
        const component = (await create(item)).componentInstance;

        expect(component.attatchments.map(att => att.name)).toEqual(['Manual.pdf']);
        expect(component.licenseTerm?.description).toBe('MIT license text');
        expect(component.termsFiles.map(file => file.name)).toEqual(['Conditions.pdf']);
        expect(component.sla).toBe('99.9% availability');
    });

    it('tells who sells it, once it has been read', async () => {
        const fixture = await create(item);

        expect(accounts.getOrgInfo).toHaveBeenCalledWith('urn:ngsi-ld:organization:seller');
        expect(fixture.componentInstance.sellerName).toBe('Acme Energy');
    });

    it('shows the product even when the seller cannot be read', async () => {
        vi.spyOn(console, 'error').mockReturnValue(undefined);
        const fixture = await create(item, true);

        expect(fixture.componentInstance.sellerName).toBe('');
        expect(find(fixture, 'inventorySeller')).toBeNull();
        expect(find(fixture, 'inventoryName').textContent).toContain('Hourly energy');
    });

    it('does not ask for the prices: the purchase is not changed from here', async () => {
        await create(item);

        expect(api.getOfferingPrice).not.toHaveBeenCalled();
    });

    it('lists what the product is made of, with nothing to open', async () => {
        const fixture = await create(item);

        expect(find(fixture, 'inventoryComponents')).not.toBeNull();
        expect(fixture.componentInstance.serviceSpecs.map(service => service.name)).toEqual(['Energy API']);
        expect(find(fixture, 'toggleInventoryComponents')).toBeNull();
    });

    it('shows what the buyer configured and what the product includes, apart', async () => {
        spec.productSpecCharacteristic = [
            { name: 'Zone', configurable: true, description: 'Where it comes from', productSpecCharacteristicValue: [{ value: 'EU' }, { value: 'US' }] },
            { name: 'Granularity', configurable: false, productSpecCharacteristicValue: [{ value: 15, unitOfMeasure: 'min' }] },
            { name: 'authorizationPolicy', valueType: 'authorizationPolicy', configurable: false, productSpecCharacteristicValue: [{ value: [{}] }] },
        ] as any;
        const fixture = await create(item);

        expect(fixture.componentInstance.features.configured).toEqual([{ name: 'Zone', description: 'Where it comes from', values: ['EU'] }]);
        expect(fixture.componentInstance.features.included).toEqual([{ name: 'Granularity', description: undefined, values: ['15 (min)'] }]);
        expect(find(fixture, 'inventoryConfigured')).not.toBeNull();
        expect(find(fixture, 'inventoryIncluded')).not.toBeNull();
    });

    it('has no features section when there is nothing to show', async () => {
        const fixture = await create({ ...item, productCharacteristic: [] });

        expect(find(fixture, 'inventoryConfigured')).toBeNull();
        expect(find(fixture, 'inventoryIncluded')).toBeNull();
    });

    it('updates the item with what it is now, which may have changed since the list', async () => {
        spec.productSpecCharacteristic = [{ name: 'Zone', configurable: true, productSpecCharacteristicValue: [{ value: 'EU' }, { value: 'US' }] }] as any;
        const component = (await create(item, false, { ...item, status: 'suspended', productCharacteristic: [{ name: 'Zone', value: 'US' }] })).componentInstance;

        expect(component.prod.status).toBe('suspended');
        expect(component.features.configured.map(row => row.values)).toEqual([['US']]);
    });

    it('keeps the item it was handed when it cannot be read again', async () => {
        const component = (await create(item)).componentInstance;

        expect(component.prod.status).toBe('active');
        expect(component.notFound).toBe(false);
    });

    it('goes back to the list when the user changes the organization: the product is no longer theirs to see', async () => {
        const fixture = await create(item);
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

        TestBed.inject(EventMessageService).emitChangedSession({} as any);

        expect(navigate).toHaveBeenCalledWith([ProductInventoryPaths.products()]);
        fixture.destroy();
    });

    it('cuts a long description until the reader asks for the rest', async () => {
        const fixture = await create(item);
        const component = fixture.componentInstance;
        expect(component.isLongDescription).toBe(false);

        component.productOff = { ...component.productOff!, description: 'x'.repeat(400) };

        expect(component.isLongDescription).toBe(true);
    });
});
