import { convertToParamMap, ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { SellerDatasetListComponent } from './seller-dataset-list.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';

describe('SellerDatasetListComponent', () => {
  let component: SellerDatasetListComponent;
  let api: jasmine.SpyObj<any>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiServiceService', ['getProductOfferByOwnerPaged']);
    api.getProductOfferByOwnerPaged.and.resolveTo({ items: [], total: 0 });
    router = jasmine.createSpyObj('Router', ['navigate']);
    const localStorage = { getObject: () => ({ id: 'u', logged_as: 'u', partyId: 'party-1' }) };
    component = new SellerDatasetListComponent(api, localStorage as any, { messages$: new Subject() } as any, router,
      { snapshot: { queryParamMap: convertToParamMap({}) } } as unknown as ActivatedRoute);
    component.ngOnInit();
  });

  it('asks for the offers marked as datasets, of the published tab, and returns the page the server answers', async () => {
    const page = { items: [{ id: 'offer-1' }], total: 25 };
    api.getProductOfferByOwnerPaged.and.resolveTo(page);
    const params = { offset: 10, limit: 10 } as any;

    const result = await component.fetchDatasets(params);

    expect(api.getProductOfferByOwnerPaged).toHaveBeenCalledWith(params, { offerKind: 'dataset' }, ['Launched'], 'party-1', false);
    expect(result).toBe(page);
  });

  it('asks for the statuses of the tab: Deleted includes the legacy Obsolete', async () => {
    component.tabState.active = 'Retired';

    await component.fetchDatasets({ offset: 0, limit: 10 } as any);

    expect(api.getProductOfferByOwnerPaged.calls.mostRecent().args[2]).toEqual(['Retired', 'Obsolete']);
  });

  it('opens the offer form through the datasets routes, so going back returns to the datasets', () => {
    component.goToCreate();
    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasets.new()]);
    component.goToUpdate('urn:x:1');
    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasets.edit('urn:x:1')]);
  });
});
