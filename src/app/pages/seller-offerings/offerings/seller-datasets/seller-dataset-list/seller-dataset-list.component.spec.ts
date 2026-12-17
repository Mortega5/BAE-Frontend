import type { MockedObject } from "vitest";
import { ApiServiceService } from 'src/app/services/product-service.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { convertToParamMap, ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { SellerDatasetListComponent } from './seller-dataset-list.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';

describe('SellerDatasetListComponent', () => {
    let component: SellerDatasetListComponent;
    let api: MockedObject<any>;
    let router: MockedObject<Router>;

    beforeEach(() => {
        api = {
            getProductOfferByOwnerPaged: vi.fn().mockName("ApiServiceService.getProductOfferByOwnerPaged")
        };
        api.getProductOfferByOwnerPaged.mockResolvedValue({ items: [], total: 0 });
        router = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        const localStorage = { getObject: () => ({ id: 'u', logged_as: 'u', partyId: 'party-1' }) };
        TestBed.configureTestingModule({
            providers: [
                { provide: ApiServiceService, useValue: api },
                { provide: LocalStorageService, useValue: localStorage },
                { provide: EventMessageService, useValue: { messages$: new Subject() } },
                { provide: ChangeDetectorRef, useValue: { markForCheck: () => { } } },
                { provide: Router, useValue: router },
                { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } }
            ]
        });
        component = TestBed.runInInjectionContext(() => new SellerDatasetListComponent());
        component.ngOnInit();
    });

    afterEach(() => { environment.SYSTEM_CATEGORIES = {}; });

    it('asks for the offers that carry the category of datasets, of the published tab, and returns the page the server answers', async () => {
        environment.SYSTEM_CATEGORIES = { dataset: 'urn:category:ds' };
        const page = { items: [{ id: 'offer-1' }], total: 25 };
        api.getProductOfferByOwnerPaged.mockResolvedValue(page);
        const params = { offset: 10, limit: 10 } as any;

        const result = await component.fetchDatasets(params);

        expect(api.getProductOfferByOwnerPaged).toHaveBeenCalledWith(params, { 'category.id': 'urn:category:ds' }, ['Launched'], 'party-1', false);
        expect(result).toBe(page);
    });

    it('lists nothing, never every offer, while the id of the category of datasets is not known', async () => {
        environment.SYSTEM_CATEGORIES = {};

        const result = await component.fetchDatasets({ offset: 0, limit: 10 } as any);

        expect(result).toEqual({ items: [], total: 0 });
        expect(api.getProductOfferByOwnerPaged).not.toHaveBeenCalled();
    });

    it('asks for the statuses of the tab: Deleted includes the legacy Obsolete', async () => {
        environment.SYSTEM_CATEGORIES = { dataset: 'urn:category:ds' };
        component.tabState.active = 'Retired';

        await component.fetchDatasets({ offset: 0, limit: 10 } as any);

        expect(vi.mocked(api.getProductOfferByOwnerPaged).mock.lastCall[2]).toEqual(['Retired', 'Obsolete']);
    });

    it('opens the offer form through the datasets routes, so going back returns to the datasets', () => {
        component.goToCreate();
        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasets.new()]);
        component.goToUpdate('urn:x:1');
        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasets.edit('urn:x:1')]);
    });
});
