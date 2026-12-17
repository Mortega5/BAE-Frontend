import type { MockedObject } from "vitest";
import { provideMarkdown } from 'ngx-markdown';
import { Location } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { LocaleDatePipe } from 'src/app/shared/pipes/locale-date.pipe';
import { EventMessageService } from 'src/app/services/event-message.service';
import { ProductInventoryServiceService } from 'src/app/services/product-inventory-service.service';
import { ProductInventoryPaths } from '../product-inventory.paths';
import { InventoryItemDetailComponent } from './inventory-item-detail.component';

describe('InventoryItemDetailComponent', () => {
    let inventory: MockedObject<ProductInventoryServiceService>;

    const SERVICE = {
        id: 'urn:ngsi-ld:service:1', name: 'Broker', description: 'A broker', state: 'active', startDate: '2026-11-17T09:30:00Z',
        serviceCharacteristic: [{ name: 'Throughput', value: 100, unitOfMeasure: 'msg/s' }, { name: 'Range', valueFrom: 1, valueTo: 5 }],
    };
    const RESOURCE = {
        id: 'urn:ngsi-ld:resource:1', name: 'Sensor', resourceStatus: 'available', startOperatingDate: '2026-11-17T09:30:00Z',
        resourceCharacteristic: [{ name: 'Zone', value: 'EU' }],
    };

    const create = async (kind: 'service' | 'resource', id: string, state: any = null): Promise<ComponentFixture<InventoryItemDetailComponent>> => {
        history.replaceState(state, '');
        inventory = {
            getServiceItem: vi.fn().mockName("ProductInventoryServiceService.getServiceItem"),
            getResourceItem: vi.fn().mockName("ProductInventoryServiceService.getResourceItem")
        } as unknown as MockedObject<ProductInventoryServiceService>;
        inventory.getServiceItem.mockResolvedValue(SERVICE);
        inventory.getResourceItem.mockResolvedValue(RESOURCE);
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [LocaleDatePipe, InventoryItemDetailComponent],
            providers: [provideTranslateService(),
                provideRouter([]),
                provideMarkdown(),
                { provide: ProductInventoryServiceService, useValue: inventory },
                { provide: ActivatedRoute, useValue: { snapshot: { data: { kind }, paramMap: { get: () => id } } } },
            ],
        }).compileComponents();
        const fixture = TestBed.createComponent(InventoryItemDetailComponent);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        return fixture;
    };
    const find = (fixture: ComponentFixture<InventoryItemDetailComponent>, cy: string) => fixture.nativeElement.querySelector(`[data-cy="${cy}"]`);

    afterEach(() => history.replaceState(null, ''));

    it('shows the service the list handed over, and updates it with what it is now', async () => {
        const fixture = await create('service', SERVICE.id, { item: { ...SERVICE, state: 'designed' } });

        expect(inventory.getServiceItem).toHaveBeenCalledTimes(1);
        expect(fixture.componentInstance.item?.state).toBe('active');
        expect(find(fixture, 'inventoryItemName').textContent).toContain('Broker');
    });

    it('keeps the item it was handed when it cannot be read again', async () => {
        history.replaceState({ item: { ...SERVICE, state: 'designed' } }, '');
        inventory = {
            getServiceItem: vi.fn().mockName("ProductInventoryServiceService.getServiceItem"),
            getResourceItem: vi.fn().mockName("ProductInventoryServiceService.getResourceItem")
        } as unknown as MockedObject<ProductInventoryServiceService>;
        inventory.getServiceItem.mockRejectedValue(new Error('down'));
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [LocaleDatePipe, InventoryItemDetailComponent],
            providers: [provideTranslateService(),
                provideRouter([]),
                provideMarkdown(),
                { provide: ProductInventoryServiceService, useValue: inventory },
                { provide: ActivatedRoute, useValue: { snapshot: { data: { kind: 'service' }, paramMap: { get: () => SERVICE.id } } } },
            ],
        }).compileComponents();
        const fixture = TestBed.createComponent(InventoryItemDetailComponent);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(fixture.componentInstance.item?.state).toBe('designed');
        expect(fixture.componentInstance.notFound).toBe(false);
    });

    it('goes back to the list of its kind when the user changes the organization', async () => {
        const fixture = await create('resource', RESOURCE.id);
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

        TestBed.inject(EventMessageService).emitChangedSession({} as any);

        expect(navigate).toHaveBeenCalledWith([ProductInventoryPaths.resources()]);
        fixture.destroy();
    });

    it('reads the service by its id when it is opened by its address', async () => {
        const fixture = await create('service', SERVICE.id);

        expect(inventory.getServiceItem).toHaveBeenCalledTimes(1);

        expect(inventory.getServiceItem).toHaveBeenCalledWith(SERVICE.id);
        expect(fixture.componentInstance.item).toBe(SERVICE);
    });

    it('reads a resource, not a service, when the route says it is one', async () => {
        const fixture = await create('resource', RESOURCE.id);

        expect(inventory.getResourceItem).toHaveBeenCalledWith(RESOURCE.id);
        expect(inventory.getServiceItem).not.toHaveBeenCalled();
        expect(fixture.componentInstance.kind).toBe('resource');
    });

    it('does not use an item that was handed over for another one', async () => {
        await create('service', SERVICE.id, { item: { ...SERVICE, id: 'urn:ngsi-ld:service:other' } });

        expect(inventory.getServiceItem).toHaveBeenCalled();
    });

    it('takes the state and the start date from the field of its kind', async () => {
        const service = (await create('service', SERVICE.id)).componentInstance;
        expect(service.state?.value).toBe('active');
        expect(service.startDate).toBe(SERVICE.startDate);

        TestBed.resetTestingModule();
        const resource = (await create('resource', RESOURCE.id)).componentInstance;
        expect(resource.state?.value).toBe('available');
        expect(resource.startDate).toBe(RESOURCE.startOperatingDate);
    });

    it('lists the characteristics with their value and unit, or their range', async () => {
        const component = (await create('service', SERVICE.id)).componentInstance;

        expect(component.characteristics).toEqual([
            { name: 'Throughput', description: undefined, values: ['100 (msg/s)'] },
            { name: 'Range', description: undefined, values: ['1 - 5'] },
        ]);
    });

    it('says so when it does not exist or is not the user\'s, instead of staying empty', async () => {
        inventory = undefined as any;
        history.replaceState(null, '');
        const fixture = await create('service', 'urn:ngsi-ld:service:missing');
        inventory.getServiceItem.mockRejectedValue({ status: 404 });
        vi.spyOn(console, 'error').mockReturnValue(undefined);

        await fixture.componentInstance.ngOnInit();
        fixture.detectChanges();

        expect(fixture.componentInstance.notFound).toBe(true);
        expect(find(fixture, 'inventoryItemNotFound')).not.toBeNull();
    });

    it('goes back in the history, or to the list of its kind when it was opened by its address', async () => {
        const component = (await create('resource', RESOURCE.id)).componentInstance;
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
        const back = vi.spyOn(TestBed.inject(Location), 'back').mockReturnValue(undefined);
        const navigation = vi.spyOn(router as any, 'lastSuccessfulNavigation', 'get').mockReturnValue(undefined as never);

        navigation.mockReturnValue((() => ({ previousNavigation: null })) as any);
        component.back();
        expect(navigate).toHaveBeenCalledWith([ProductInventoryPaths.resources()]);

        navigation.mockReturnValue((() => ({ previousNavigation: {} })) as any);
        component.back();
        expect(back).toHaveBeenCalledTimes(1);
    });
});
