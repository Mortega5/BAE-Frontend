import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';

import { Router, provideRouter } from '@angular/router';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { SellerCatalogsComponent } from './seller-catalogs.component';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { LoginInfo } from 'src/app/models/interfaces';
import { EventMessageService } from 'src/app/services/event-message.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('SellerCatalogsComponent', () => {
    let component: SellerCatalogsComponent;
    let fixture: ComponentFixture<SellerCatalogsComponent>;
    let router: Router;
    let api: ApiServiceService;
    let localStorage: LocalStorageService;
    let eventMessage: EventMessageService;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [SellerCatalogsComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(SellerCatalogsComponent);
        component = fixture.componentInstance;
        router = TestBed.inject(Router);
        api = TestBed.inject(ApiServiceService);
        localStorage = TestBed.inject(LocalStorageService);
        eventMessage = TestBed.inject(EventMessageService);
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('goToCreate should emit seller create catalog event', () => {
        vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

        component.goToCreate();

        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.catalogues.new()]);
    });

    it('goToUpdate should emit seller update catalog event', () => {
        const cat = { id: 'cat-1' };
        vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

        component.goToUpdate(cat.id);

        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.catalogues.edit(cat.id)]);
    });

    it('initCatalogs should resolve the partyId for a directly logged-in user', () => {
        vi.spyOn(localStorage, 'getObject').mockReturnValue({
            id: 'user-1',
            logged_as: 'user-1',
            partyId: 'party-user-1',
            organizations: []
        });

        component.initCatalogs();

        expect(component.partyId).toBe('party-user-1');
    });

    it('initCatalogs should resolve the partyId for the currently impersonated organization', () => {
        vi.spyOn(localStorage, 'getObject').mockReturnValue({
            id: 'user-1',
            logged_as: 'org-1',
            organizations: [{ id: 'org-1', partyId: 'party-org-1' }]
        });

        component.initCatalogs();

        expect(component.partyId).toBe('party-org-1');
    });

    it('a ChangedSession event should reload the catalogs for the new party', () => {
        vi.spyOn(localStorage, 'getObject').mockReturnValueOnce({ id: 'user-1', logged_as: 'user-1', partyId: 'party-user-1', organizations: [] }).mockReturnValueOnce({ id: 'user-1', logged_as: 'org-2', organizations: [{ id: 'org-2', partyId: 'party-org-2' }] });
        component.initCatalogs();
        expect(component.partyId).toBe('party-user-1');

        eventMessage.emitChangedSession({} as LoginInfo);

        expect(component.partyId).toBe('party-org-2');
    });

    it('fetchCatalogs should request catalogs for the resolved party filtered by status', async () => {
        component.partyId = 'party-1';
        component.filter = { name: 'cloud' };
        const getCatalogsSpy = vi.spyOn(api, 'getCatalogsByUserPaged').mockResolvedValue({ items: [], total: 0 });

        component.tabState.active = 'Active';

        await component.fetchCatalogs({ limit: 10, offset: 0 });

        expect(getCatalogsSpy).toHaveBeenCalledWith({ limit: 10, offset: 0 }, { name: 'cloud' }, ['Active'], 'party-1');
    });

    it('fetchCatalogs should ask for the statuses of the active tab, Deleted including the legacy Obsolete', async () => {
        component.partyId = 'party-1';
        component.tabState.active = 'Retired';
        const getCatalogsSpy = vi.spyOn(api, 'getCatalogsByUserPaged').mockResolvedValue({ items: [], total: 0 });

        await component.fetchCatalogs({ limit: 10, offset: 0 });

        expect(vi.mocked(getCatalogsSpy).mock.lastCall![2]).toEqual(['Retired', 'Obsolete']);
    });

    it('hasLongWord should detect long words and handle undefined', () => {
        expect(component.hasLongWord('short words', 20)).toBe(false);
        expect(component.hasLongWord('averyveryverylongword', 10)).toBe(true);
        expect(component.hasLongWord(undefined, 10)).toBe(false);
    });
});
