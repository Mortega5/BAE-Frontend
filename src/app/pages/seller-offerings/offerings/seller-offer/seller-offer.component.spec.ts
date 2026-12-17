import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { ActivatedRoute, convertToParamMap, Router, provideRouter } from '@angular/router';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { EventMessageService } from 'src/app/services/event-message.service';

import { SellerOfferComponent } from './seller-offer.component';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('SellerOfferComponent', () => {
    let component: SellerOfferComponent;
    let fixture: ComponentFixture<SellerOfferComponent>;
    let messages$: Subject<any>;
    let apiSpy: MockedObject<ApiServiceService>;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let routerSpy: MockedObject<Router>;
    let eventMessageSpy: MockedObject<EventMessageService>;

    beforeEach(async () => {
        messages$ = new Subject<any>();
        apiSpy = {
            getProductOfferByOwnerPaged: vi.fn().mockName("ApiServiceService.getProductOfferByOwnerPaged")
        } as unknown as MockedObject<ApiServiceService>;
        localStorageSpy = {
            getObject: vi.fn().mockName("LocalStorageService.getObject")
        } as unknown as MockedObject<LocalStorageService>;
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        eventMessageSpy = {
            messages$: messages$.asObservable()
        } as unknown as MockedObject<EventMessageService>;

        localStorageSpy.getObject.mockReturnValue({
            id: 'user-1',
            logged_as: 'user-1',
            partyId: 'party-user',
            organizations: [],
        } as any);

        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [SellerOfferComponent],
            providers: [provideTranslateService(),
                provideRouter([]),
                { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
                { provide: Router, useValue: routerSpy },
                { provide: ApiServiceService, useValue: apiSpy },
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: EventMessageService, useValue: eventMessageSpy },
                provideHttpClient(withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ]
        })
            .overrideComponent(SellerOfferComponent, {
            set: { template: '' },
        })
            .compileComponents();

        fixture = TestBed.createComponent(SellerOfferComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('ngOnInit should call initOffers', () => {
        const initSpy = vi.spyOn(component, 'initOffers').mockReturnValue(undefined);

        component.ngOnInit();

        expect(initSpy).toHaveBeenCalled();
    });

    it('constructor subscription should call initOffers on ChangedSession message', () => {
        const initSpy = vi.spyOn(component, 'initOffers').mockReturnValue(undefined);

        messages$.next({ type: 'ChangedSession' });

        expect(initSpy).toHaveBeenCalled();
    });

    it('ngOnDestroy should unsubscribe from ChangedSession stream', () => {
        const initSpy = vi.spyOn(component, 'initOffers').mockReturnValue(undefined);
        component.ngOnDestroy();

        messages$.next({ type: 'ChangedSession' });

        expect(initSpy).not.toHaveBeenCalled();
    });

    it('initOffers should set partyId from user login and refresh the table', () => {
        localStorageSpy.getObject.mockReturnValue({
            id: 'user-1',
            logged_as: 'user-1',
            partyId: 'party-user',
            organizations: [],
        } as any);
        const refreshSpy = vi.fn().mockName('refresh');
        (component as any).paginatedTable = { refresh: refreshSpy };

        component.initOffers();

        expect(component.partyId).toBe('party-user');
        expect(refreshSpy).toHaveBeenCalledWith(true);
    });

    it('initOffers should set partyId from logged organization', () => {
        localStorageSpy.getObject.mockReturnValue({
            id: 'user-1',
            logged_as: 'org-1',
            organizations: [{ id: 'org-1', partyId: 'party-org' }],
        } as any);
        const refreshSpy = vi.fn().mockName('refresh');
        (component as any).paginatedTable = { refresh: refreshSpy };

        component.initOffers();

        expect(component.partyId).toBe('party-org');
        expect(refreshSpy).toHaveBeenCalledWith(true);
    });

    it('fetchOffers should request paginated items without fetching price plans', async () => {
        component.partyId = 'party-user';
        const offers = [{ id: 'off-1' }, { id: 'off-2' }];
        apiSpy.getProductOfferByOwnerPaged.mockResolvedValue({
            items: offers,
            total: 2,
        } as any);

        const params = { limit: 10, offset: 0 };
        const result = await component.fetchOffers(params);

        expect(apiSpy.getProductOfferByOwnerPaged).toHaveBeenCalledWith(params, component.filter, ['Launched'], 'party-user', component.isBundle);
        expect(result.items).toBe(offers);
    });

    it('onTypeChange should set isBundle and refresh the table', () => {
        const refreshSpy = vi.fn().mockName('refresh');
        (component as any).paginatedTable = { refresh: refreshSpy };

        component.onTypeChange({ target: { value: 'simple' } } as unknown as Event);
        expect(component.isBundle).toBe(false);

        component.onTypeChange({ target: { value: 'bundle' } } as unknown as Event);
        expect(component.isBundle).toBe(true);

        component.onTypeChange({ target: { value: 'all' } } as unknown as Event);
        expect(component.isBundle).toBeUndefined();

        expect(refreshSpy).toHaveBeenCalledTimes(3);
        expect(refreshSpy).toHaveBeenCalledWith(true);
    });

    it('goToCreate should navigate to the new offer route', () => {
        component.goToCreate();
        expect(routerSpy.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.offers.new()]);
    });

    it('goToUpdate should navigate to the offer edit route', () => {
        component.goToUpdate('off-1');
        expect(routerSpy.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.offers.edit('off-1')]);
    });

    it('hasLongWord should detect words above threshold', () => {
        expect(component.hasLongWord('short words only', 10)).toBe(false);
        expect(component.hasLongWord('containsaveryverylongword here', 10)).toBe(true);
        expect(component.hasLongWord(undefined, 10)).toBe(false);
    });
});
