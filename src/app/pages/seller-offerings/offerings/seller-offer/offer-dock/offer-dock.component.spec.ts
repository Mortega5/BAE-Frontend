import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { OfferDockComponent } from './offer-dock.component';

describe('OfferDockComponent', () => {
    let fixture: ComponentFixture<OfferDockComponent>;
    let routerSpy: MockedObject<Router>;

    beforeEach(async () => {
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        await TestBed.configureTestingModule({
            imports: [OfferDockComponent],
            providers: [provideTranslateService(), { provide: Router, useValue: routerSpy }],
        }).overrideComponent(OfferDockComponent, { set: { template: '' } }).compileComponents();
        fixture = TestBed.createComponent(OfferDockComponent);
    });

    it('goToCreateCustom should open the custom offer route with the offer id and the party id', () => {
        fixture.componentInstance.partyId = 'party-9';
        fixture.componentInstance.goToCreateCustom({ id: 'off-2' });

        expect(routerSpy.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.offers.custom()], { queryParams: { offerId: 'off-2', partyId: 'party-9' } });
    });
});
