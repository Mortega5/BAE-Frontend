import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { environment } from 'src/environments/environment';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { UpdateOfferComponent } from './update-offer.component';

describe('UpdateOfferComponent', () => {
  let component: UpdateOfferComponent;
  let fixture: ComponentFixture<UpdateOfferComponent>;
  let router: Router;
  let api: ApiServiceService;
  const openedFrom = (data: Record<string, boolean>, id = 'offer-1') => {
    (component as any).route = { snapshot: { data, paramMap: { get: () => id } } };
  };
  const originalFlags = { datasets: environment.DATASETS_ENABLED, api: environment.API_ACCESS_ENABLED };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [HttpClientTestingModule, RouterTestingModule, TranslateModule.forRoot()],
      declarations: [UpdateOfferComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UpdateOfferComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    api = TestBed.inject(ApiServiceService);
    spyOn(TestBed.inject(LocalStorageService), 'getValidLoginInfo').and.returnValue({ id: 'u1', logged_as: 'u1', partyId: 'party-user', organizations: [] } as any);
  });

  afterEach(() => {
    environment.DATASETS_ENABLED = originalFlags.datasets;
    environment.API_ACCESS_ENABLED = originalFlags.api;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('goBack', () => {
    beforeEach(() => spyOn(router, 'navigate'));

    it('goes to the offers list, or to the one of datasets or APIs when it was opened from there', () => {
      openedFrom({});
      component.goBack();
      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.offers.list()]);

      environment.DATASETS_ENABLED = true;
      openedFrom({ dataset: true });
      component.goBack();
      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasets.list()]);

      environment.API_ACCESS_ENABLED = true;
      openedFrom({ api: true });
      component.goBack();
      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.apis.list()]);
    });
  });

  describe('loading the offer', () => {
    it('loads the offer of the route and takes the party of the user', async () => {
      openedFrom({}, 'offer-9');
      const spy = spyOn(api, 'getProductById').and.resolveTo({ id: 'offer-9', name: 'Offer' } as any);

      await component.ngOnInit();

      expect(spy).toHaveBeenCalledWith('offer-9');
      expect(component.offer.name).toBe('Offer');
      expect(component.loading).toBeFalse();
      expect(component.notFound).toBeFalse();
      expect(component.partyId).toBe('party-user');
    });

    it('is not found when the offer cannot be loaded', async () => {
      openedFrom({});
      spyOn(api, 'getProductById').and.rejectWith(new Error('404'));
      spyOn(console, 'error');

      await component.ngOnInit();

      expect(component.offer).toBeUndefined();
      expect(component.notFound).toBeTrue();
    });
  });

  describe('the preview', () => {
    let form: any;
    beforeEach(() => {
      form = jasmine.createSpyObj('OfferComponent', ['saveDraft', 'publish', 'confirmUpdate', 'confirmLeave']);
      (component as any).offerForm = form;
    });

    it('closes the preview and has the form save or update the offer as the user chose', () => {
      component.onPreviewRequested({ name: 'Offer' }, 'update');
      expect(component.previewProductOff).toEqual({ name: 'Offer' });
      expect(component.previewSubmitMode).toBe('update');

      component.onPreviewSubmitted('update');
      expect(component.previewProductOff).toBeNull();
      expect(form.confirmUpdate).toHaveBeenCalled();

      component.onPreviewSubmitted('publish');
      expect(form.publish).toHaveBeenCalled();
    });

    it('asks the form before leaving, and lets leave without one', () => {
      form.confirmLeave.and.returnValue(false);
      expect(component.confirmLeave()).toBeFalse();

      (component as any).offerForm = undefined;
      expect(component.confirmLeave()).toBeTrue();
    });
  });
});
