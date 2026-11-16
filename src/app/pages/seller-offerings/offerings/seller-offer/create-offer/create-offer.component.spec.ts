import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { TranslateModule } from '@ngx-translate/core';
import { Router } from '@angular/router';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { environment } from 'src/environments/environment';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { CreateOfferComponent } from './create-offer.component';

describe('CreateOfferComponent', () => {
  let component: CreateOfferComponent;
  let fixture: ComponentFixture<CreateOfferComponent>;
  let router: Router;
  let localStorage: LocalStorageService;
  const openedFrom = (data: Record<string, boolean>) => { (component as any).route = { snapshot: { data } }; };
  const originalFlags = { datasets: environment.DATASETS_ENABLED, api: environment.API_ACCESS_ENABLED };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [CreateOfferComponent],
      imports: [HttpClientTestingModule, RouterTestingModule, TranslateModule.forRoot()]
    })
      .compileComponents();

    fixture = TestBed.createComponent(CreateOfferComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    localStorage = TestBed.inject(LocalStorageService);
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

    it('goes to the offers list', () => {
      openedFrom({});
      component.goBack();
      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.offers.list()]);
    });

    it('goes to the datasets list when opened from there', () => {
      environment.DATASETS_ENABLED = true;
      openedFrom({ dataset: true });
      expect(component.dataset).toBeTrue();
      component.goBack();
      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasets.list()]);
    });

    it('goes to the APIs list when opened from there', () => {
      environment.API_ACCESS_ENABLED = true;
      openedFrom({ api: true });
      expect(component.apiOffer).toBeTrue();
      component.goBack();
      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.apis.list()]);
    });
  });

  it('is not a dataset or an API offer when the sections are off, whatever the route says', () => {
    environment.DATASETS_ENABLED = false;
    environment.API_ACCESS_ENABLED = false;
    openedFrom({ dataset: true, api: true });
    expect(component.dataset).toBeFalse();
    expect(component.apiOffer).toBeFalse();
  });

  describe('initPartyInfo', () => {
    it('takes the party of the user when they are not acting as an organization', () => {
      spyOn(localStorage, 'getValidLoginInfo').and.returnValue({ id: 'u1', logged_as: 'u1', partyId: 'party-user', organizations: [] } as any);
      component.initPartyInfo();
      expect(component.partyId).toBe('party-user');
    });

    it('takes the party of the organization they act as', () => {
      spyOn(localStorage, 'getValidLoginInfo').and.returnValue({
        id: 'u1', logged_as: 'org-1', partyId: 'party-user', organizations: [{ id: 'org-1', partyId: 'party-org' }]
      } as any);
      component.initPartyInfo();
      expect(component.partyId).toBe('party-org');
    });

    it('keeps the party when nobody is logged in', () => {
      spyOn(localStorage, 'getValidLoginInfo').and.returnValue(null);
      component.partyId = 'kept';
      component.initPartyInfo();
      expect(component.partyId).toBe('kept');
    });
  });

  describe('the preview', () => {
    let form: any;
    beforeEach(() => {
      form = jasmine.createSpyObj('OfferComponent', ['saveDraft', 'publish', 'confirmUpdate', 'confirmLeave']);
      (component as any).offerForm = form;
    });

    it('keeps what the form asks to preview and how it will be submitted, and forgets it when closed', () => {
      component.onPreviewRequested({ name: 'Offer' }, 'create');
      expect(component.previewProductOff).toEqual({ name: 'Offer' });
      expect(component.previewSubmitMode).toBe('create');

      component.closePreview();
      expect(component.previewProductOff).toBeNull();
      expect(component.previewSubmitMode).toBeNull();
    });

    it('closes the preview and has the form save the offer as the user chose', () => {
      component.onPreviewRequested({ name: 'Offer' }, 'create');

      component.onPreviewSubmitted('draft');
      expect(form.saveDraft).toHaveBeenCalled();
      expect(component.previewProductOff).toBeNull();

      component.onPreviewSubmitted('publish');
      expect(form.publish).toHaveBeenCalled();

      component.onPreviewSubmitted('update');
      expect(form.confirmUpdate).toHaveBeenCalled();
    });

    it('asks the form before leaving, and lets leave without one', () => {
      form.confirmLeave.and.returnValue(false);
      expect(component.confirmLeave()).toBeFalse();

      (component as any).offerForm = undefined;
      expect(component.confirmLeave()).toBeTrue();
    });
  });
});
