import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideRouter, Router } from '@angular/router';
import { Observable, of } from 'rxjs';

import { CatalogsComponent } from './catalogs.component';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { ThemeService } from 'src/app/services/theme.service';
import { ProviderService } from 'src/app/services/provider.service';
import { environment } from 'src/environments/environment';

describe('CatalogsComponent', () => {
    let component: CatalogsComponent;
    let fixture: ComponentFixture<CatalogsComponent>;
    let apiServiceSpy: MockedObject<ApiServiceService>;
    let accServiceSpy: MockedObject<AccountServiceService>;
    let providerServiceSpy: MockedObject<ProviderService>;
    let themeServiceStub: {
        currentTheme$: Observable<any>;
    };
    let routerSpy: MockedObject<Router>;

    const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

    beforeEach(async () => {
        apiServiceSpy = {
            getLaunchedCatalogsPage: vi.fn().mockName("ApiServiceService.getLaunchedCatalogsPage")
        } as unknown as MockedObject<ApiServiceService>;
        apiServiceSpy.getLaunchedCatalogsPage.mockResolvedValue({ items: [], filteredPaginationToken: null });

        accServiceSpy = {
            getOrgInfo: vi.fn().mockName("AccountServiceService.getOrgInfo")
        } as unknown as MockedObject<AccountServiceService>;
        accServiceSpy.getOrgInfo.mockResolvedValue({} as any);

        providerServiceSpy = {
            getProviderDirectoryPage: vi.fn().mockName("ProviderService.getProviderDirectoryPage")
        } as unknown as MockedObject<ProviderService>;
        providerServiceSpy.getProviderDirectoryPage.mockResolvedValue({ items: [], total: 0 });

        themeServiceStub = { currentTheme$: of(null) };


        await TestBed.configureTestingModule({
            imports: [CatalogsComponent],
            providers: [provideTranslateService(),
                { provide: ApiServiceService, useValue: apiServiceSpy },
                { provide: AccountServiceService, useValue: accServiceSpy },
                { provide: ProviderService, useValue: providerServiceSpy },
                { provide: ThemeService, useValue: themeServiceStub },
                provideRouter([]),
            ],
            schemas: [NO_ERRORS_SCHEMA],
        }).compileComponents();

        routerSpy = TestBed.inject(Router) as MockedObject<Router>;
        vi.spyOn(routerSpy, 'navigate').mockResolvedValue(true);

        fixture = TestBed.createComponent(CatalogsComponent);
        component = fixture.componentInstance;
    });

    // The zoneless fixture renders by itself the first time a test awaits, which runs ngOnInit (and its request for providers).
    // Let that happen before the test arranges its own mocks, so it only counts what the test does.
    const settleFirstRender = async () => {
        await fixture.whenStable();
        vi.mocked(apiServiceSpy.getLaunchedCatalogsPage).mockClear();
    };

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('provider directory (catalog management disabled)', () => {
        beforeEach(() => {
            (component as any).directoryMode = 'provider';
        });

        it('should list organizations instead of catalogues and page with the total', async () => {
            providerServiceSpy.getProviderDirectoryPage.mockResolvedValue({
                items: [{
                        id: 'urn:org:1', tradingName: 'Acme',
                        partyCharacteristic: [{ name: 'description', value: 'We sell things' }, { name: 'logo', value: 'logo.png' }],
                    }],
                total: 3,
            });

            await component.getProviders(false);

            expect(apiServiceSpy.getLaunchedCatalogsPage).not.toHaveBeenCalled();
            expect(providerServiceSpy.getProviderDirectoryPage).toHaveBeenCalledWith(expect.objectContaining({ offset: 0 }));
            expect(component.providers).toEqual([
                { id: 'urn:org:1', name: 'Acme', description: 'We sell things', logo: 'logo.png', owner: '' },
            ]);
            expect(component.catalogTotal).toBe(3);
            expect(component.page_check).toBe(true);
        });

        it('should open the organization page from a card', () => {
            component.goToProvider('urn:org:1');
            expect(routerSpy.navigate).toHaveBeenCalledWith(['/org-details', 'urn:org:1']);
        });
    });

    it('ngOnInit should subscribe to the theme and request providers', () => {
        vi.spyOn(component, 'getProviders').mockReturnValue(undefined as never);

        component.ngOnInit();

        expect(component.getProviders).toHaveBeenCalledWith(false);
        expect(component.marketplaceHomeUrl).toBe('/search');
    });

    it('ngOnInit should apply theme-driven header component and fallback logo when the theme emits', () => {
        const headerComponent = class {
        };
        themeServiceStub.currentTheme$ = of({
            name: 'dome',
            links: { marketplaceHomeUrl: '/dome-home' },
            catalogs: { sections: { header: headerComponent }, cards: { fallbackLogoUrl: 'assets/fallback.svg' } },
        } as any);

        component.ngOnInit();

        expect(component.marketplaceHomeUrl).toBe('/dome-home');
        expect(component.catalogsHeaderComponent).toBe(headerComponent);
        expect(component.defaultCatalogLogoUrl).toBe('assets/fallback.svg');
    });

    it('ngOnInit should fall back to the theme logo when the theme has no catalogs fallback logo', () => {
        themeServiceStub.currentTheme$ = of({
            name: 'bae',
            assets: { defaultLogoUrl: 'assets/themes/bae/bae-logo.svg' },
        } as any);

        component.ngOnInit();

        expect(component.defaultCatalogLogoUrl).toBe('assets/themes/bae/bae-logo.svg');
    });

    it('ngOnInit should reset filter and reload providers when the search field is cleared', () => {
        vi.spyOn(component, 'getProviders').mockReturnValue(undefined as never);
        component.searchField.setValue('seed');

        component.ngOnInit();
        expect(component.getProviders).toHaveBeenCalledWith(false);

        component.filter = 'seed';
        component.searchField.setValue('');

        expect(component.filter).toBeUndefined();
        expect(component.getProviders).toHaveBeenCalledTimes(2);
    });

    it('getProviders should load the first page, filter out the default catalog and prefetch the next page when a token is returned', async () => {
        await settleFirstRender();
        const defaultCatalog = { id: environment.DFT_CATALOG_ID, name: 'Default' } as any;
        const customCatalog = { id: 'custom-cat', name: 'Custom', description: 'desc' } as any;
        const nextCatalog = { id: 'next-cat', name: 'Next' } as any;

        apiServiceSpy.getLaunchedCatalogsPage.mockImplementation((page: any) => {
            if (page === 0)
                return Promise.resolve({ items: [defaultCatalog, customCatalog], filteredPaginationToken: 'tok-1' });
            return Promise.resolve({ items: [nextCatalog], filteredPaginationToken: null });
        });

        await component.getProviders(false);
        await flushPromises();

        expect(apiServiceSpy.getLaunchedCatalogsPage).toHaveBeenCalledTimes(2);
        expect(vi.mocked(apiServiceSpy.getLaunchedCatalogsPage).mock.calls[0]).toEqual([0, undefined, component.CATALOG_LIMIT, null, null, '-lastUpdate']);
        expect(vi.mocked(apiServiceSpy.getLaunchedCatalogsPage).mock.calls[1]).toEqual([component.CATALOG_LIMIT, undefined, component.CATALOG_LIMIT, 'tok-1', null, '-lastUpdate']);

        expect(component.providers.map(p => p.id)).toEqual(['custom-cat']);
        expect(component.totalCount).toBe(1);
        expect(component.page).toBe(component.CATALOG_LIMIT * 2);
        expect(component.page_check).toBe(true);
        expect(component.loading).toBe(false);
        expect(component.loading_more).toBe(false);
    });

    it('getProviders should show the owner from relatedParty and then fill name and logo from the organization once per owner', async () => {
        const owner = { id: 'urn:ngsi-ld:organization:o1', role: 'Seller', name: 'Owner (relatedParty)', '@referredType': 'Organization' };
        apiServiceSpy.getLaunchedCatalogsPage.mockResolvedValue({
            items: [
                { id: 'c1', name: 'Cat 1', relatedParty: [owner] },
                { id: 'c2', name: 'Cat 2', relatedParty: [owner] },
            ],
            filteredPaginationToken: null,
        });
        let resolveOrg!: (org: any) => void;
        accServiceSpy.getOrgInfo.mockReturnValue(new Promise(resolve => { resolveOrg = resolve; }));

        await component.getProviders(false);

        expect(component.providers.map(p => p.owner)).toEqual(['Owner (relatedParty)', 'Owner (relatedParty)']);
        expect(accServiceSpy.getOrgInfo).toHaveBeenCalledTimes(1);

        resolveOrg({
            tradingName: 'Owner Org',
            partyCharacteristic: [{ name: 'logo', value: 'logo.png' }],
        });
        await flushPromises();

        expect(component.providers.map(p => [p.owner, p.logo])).toEqual([
            ['Owner Org', 'logo.png'],
            ['Owner Org', 'logo.png'],
        ]);
    });

    it('getProviders should page with limit/offset and expose the total when the proxy returns X-Total-Count and no token', async () => {
        const limit = component.CATALOG_LIMIT;
        const page = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${from + i}`, name: `Cat ${from + i}` }));
        apiServiceSpy.getLaunchedCatalogsPage.mockReturnValueOnce(Promise.resolve({ items: page(0, limit), filteredPaginationToken: null, total: limit + 1 })).mockReturnValueOnce(Promise.resolve({ items: page(limit, 1), filteredPaginationToken: null, total: limit + 1 }));

        await component.getProviders(false);

        expect(component.catalogTotal).toBe(limit + 1);
        expect(component.totalCount).toBe(limit);
        expect(component.page_check).toBe(true);

        await component.next();

        expect(vi.mocked(apiServiceSpy.getLaunchedCatalogsPage).mock.calls[1]).toEqual([limit, undefined, limit, null, null, '-lastUpdate']);
        expect(component.totalCount).toBe(limit + 1);
        expect(component.page_check).toBe(false);
    });

    it('getProviders should not count the hidden default catalog in the total', async () => {
        apiServiceSpy.getLaunchedCatalogsPage.mockResolvedValue({
            items: [{ id: environment.DFT_CATALOG_ID, name: 'Default' }, { id: 'c1', name: 'Cat 1' }],
            filteredPaginationToken: null,
            total: 2,
        });

        await component.getProviders(false);

        expect(component.totalCount).toBe(1);
        expect(component.catalogTotal).toBe(1);
    });

    it('getProviders should keep the total unknown when the proxy pages with a filtered-pagination token', async () => {
        apiServiceSpy.getLaunchedCatalogsPage.mockResolvedValue({ items: [{ id: 'c1' }], filteredPaginationToken: 'tok', total: 40 });

        await component.getProviders(false);

        expect(component.catalogTotal).toBeNull();
    });

    it('getProviders should skip requesting the next page while already loading more', async () => {
        component.page_check = true;
        component.loading_more = true;

        await component.getProviders(true);

        expect(apiServiceSpy.getLaunchedCatalogsPage).not.toHaveBeenCalled();
    });

    it('next should reveal the buffered page and keep prefetching while a token remains', async () => {
        await settleFirstRender();
        const firstCatalog = { id: 'cat-1', name: 'First' } as any;
        const secondCatalog = { id: 'cat-2', name: 'Second' } as any;
        const thirdCatalog = { id: 'cat-3', name: 'Third' } as any;

        apiServiceSpy.getLaunchedCatalogsPage.mockReturnValueOnce(Promise.resolve({ items: [firstCatalog], filteredPaginationToken: 'tok-1' })).mockReturnValueOnce(Promise.resolve({ items: [secondCatalog], filteredPaginationToken: 'tok-2' }));
        await component.getProviders(false);
        await flushPromises();

        expect(component.providers.map(p => p.id)).toEqual(['cat-1']);
        expect(component.page_check).toBe(true);

        apiServiceSpy.getLaunchedCatalogsPage.mockResolvedValue({ items: [thirdCatalog], filteredPaginationToken: null });

        await component.next();
        await flushPromises();

        expect(apiServiceSpy.getLaunchedCatalogsPage).toHaveBeenCalledTimes(3);
        expect(vi.mocked(apiServiceSpy.getLaunchedCatalogsPage).mock.calls[2]).toEqual([component.CATALOG_LIMIT * 2, undefined, component.CATALOG_LIMIT, 'tok-2', null, '-lastUpdate']);
        expect(component.providers.map(p => p.id)).toEqual(['cat-1', 'cat-2']);
        expect(component.page_check).toBe(true);
    });

    it('filterProviders should trim the search value and reload from the first page', () => {
        vi.spyOn(component, 'getProviders').mockReturnValue(undefined as never);
        component.searchField.setValue('  my-catalog  ');

        component.filterProviders();

        expect(component.filter).toBe('my-catalog');
        expect(component.getProviders).toHaveBeenCalledWith(false);
    });

    it('toggleSortDropdown should flip the dropdown visibility', () => {
        const event = {
            stopPropagation: vi.fn().mockName("Event.stopPropagation")
        };

        component.toggleSortDropdown(event as unknown as Event);
        expect(component.showSortDropdown).toBe(true);

        component.toggleSortDropdown(event as unknown as Event);
        expect(component.showSortDropdown).toBe(false);
        expect(event.stopPropagation).toHaveBeenCalledTimes(2);
    });

    it('selectSort should update the sort option, close the dropdown and reload providers', () => {
        const event = {
            stopPropagation: vi.fn().mockName("Event.stopPropagation")
        };
        vi.spyOn(component, 'getProviders').mockReturnValue(undefined as never);

        component.selectSort('name_asc', event as unknown as Event);

        expect(component.sortOption).toBe('name_asc');
        expect(component.showSortDropdown).toBe(false);
        expect(component.getProviders).toHaveBeenCalledWith(false);
    });

    it('getProviders should ask the backend to sort by the selected option instead of sorting client-side', async () => {
        component.sortOption = 'name_asc';
        await component.getProviders(false);
        expect(vi.mocked(apiServiceSpy.getLaunchedCatalogsPage).mock.lastCall![5]).toBe('name');

        component.sortOption = 'name_desc';
        await component.getProviders(false);
        expect(vi.mocked(apiServiceSpy.getLaunchedCatalogsPage).mock.lastCall![5]).toBe('-name');

        component.sortOption = 'recent';
        await component.getProviders(false);
        expect(vi.mocked(apiServiceSpy.getLaunchedCatalogsPage).mock.lastCall![5]).toBe('-lastUpdate');
    });

    it('next should request the next page of providers', () => {
        vi.spyOn(component, 'getProviders').mockResolvedValue();

        component.next();

        expect(component.getProviders).toHaveBeenCalledWith(true);
    });

    it('goToProvider should navigate to the catalogue search route', () => {
        component.goToProvider('cat-123');

        expect(routerSpy.navigate).toHaveBeenCalledWith(['/search/catalogue', 'cat-123']);
    });

    it('onClick should close an open sort dropdown', () => {
        component.showSortDropdown = true;
        const cdrSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);

        component.onClick();

        expect(component.showSortDropdown).toBe(false);
        expect(cdrSpy).toHaveBeenCalled();
    });

    it('onClick should do nothing when the sort dropdown is closed', () => {
        component.showSortDropdown = false;
        const cdrSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);

        component.onClick();

        expect(cdrSpy).not.toHaveBeenCalled();
    });

});
