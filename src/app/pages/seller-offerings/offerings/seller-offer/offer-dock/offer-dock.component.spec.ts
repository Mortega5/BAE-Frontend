import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { OfferDockComponent } from './offer-dock.component';
import { OfferDockState } from './offer-dock-state';

describe('OfferDockState', () => {
  it('opens an offer, closes it when the same one is picked again and switches when another is', () => {
    const state = new OfferDockState();
    expect(state.selected).toBeUndefined();
    expect(state.tableMaxHeight).toBeNull();

    state.toggle({ id: 'a' });
    expect(state.selected.id).toBe('a');
    expect(state.tableMaxHeight).toContain('calc(100vh');

    state.toggle({ id: 'b' });
    expect(state.selected.id).toBe('b');

    state.toggle({ id: 'b' });
    expect(state.selected).toBeUndefined();
  });

  it('close should leave nothing selected', () => {
    const state = new OfferDockState();
    state.toggle({ id: 'a' });
    state.close();
    expect(state.selected).toBeUndefined();
  });
});

describe('OfferDockComponent', () => {
  let fixture: ComponentFixture<OfferDockComponent>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate']);
    await TestBed.configureTestingModule({
      imports: [OfferDockComponent, TranslateModule.forRoot()],
      providers: [{ provide: Router, useValue: routerSpy }],
    }).overrideComponent(OfferDockComponent, { set: { template: '' } }).compileComponents();
    fixture = TestBed.createComponent(OfferDockComponent);
  });

  it('goToCreateCustom should open the custom offer route with the offer id and the party id', () => {
    fixture.componentInstance.partyId = 'party-9';
    fixture.componentInstance.goToCreateCustom({ id: 'off-2' });

    expect(routerSpy.navigate).toHaveBeenCalledWith(
      [SellerOfferingsPaths.offers.custom()],
      { queryParams: { offerId: 'off-2', partyId: 'party-9' } }
    );
  });
});
