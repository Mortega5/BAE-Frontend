import type { Mock, MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { ActivatedRoute, NavigationStart, Router } from '@angular/router';
import { Subject } from 'rxjs';

import { SearchComponent } from './search.component';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { LocalStorageService } from '../../services/local-storage.service';
import { EventMessageService } from '../../services/event-message.service';
import { SearchStateService } from '../../services/search-state.service';
import { LoginServiceService } from 'src/app/services/login-service.service';
import { ThemeService } from 'src/app/services/theme.service';
import { environment } from 'src/environments/environment';

describe('SearchComponent', () => {
    let component: SearchComponent;
    let fixture: ComponentFixture<SearchComponent>;
    let apiSpy: MockedObject<ApiServiceService>;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let eventMessageSpy: MockedObject<EventMessageService>;
    let stateMock: {
        sort: string;
        products: any[];
        page: number;
        page_check: boolean;
        total: number;
        keywords: string | undefined;
        selectedCategoryId: string | null;
        selectedCatalogId: string | null;
        activeCategoryName: string | null;
        offerTab: 'public' | 'private';
        publicPage: number;
        privatePage: number;
        hasState: Mock;
        save: Mock;
        clear: Mock;
    };
    let routerSpy: MockedObject<Router>;
    let routeParamGetSpy: Mock;
    let routeQueryParams: Record<string, string>;
    let messages$: Subject<any>;
    let routerEvents$: Subject<any>;

    const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

    beforeEach(async () => {
        apiSpy = {
            getProductsDetails: vi.fn().mockName("ApiServiceService.getProductsDetails"),
            getOfferingsPaged: vi.fn().mockName("ApiServiceService.getOfferingsPaged"),
            getCategoriesByParentId: vi.fn().mockName("ApiServiceService.getCategoriesByParentId"),
            getDefaultCategories: vi.fn().mockName("ApiServiceService.getDefaultCategories"),
            getCatalogsPaged: vi.fn().mockName("ApiServiceService.getCatalogsPaged")
        } as unknown as MockedObject<ApiServiceService>;
        localStorageSpy = {
            getObject: vi.fn().mockName("LocalStorageService.getObject"),
            getValidLoginInfo: vi.fn().mockName("LocalStorageService.getValidLoginInfo"),
            getItem: vi.fn().mockName("LocalStorageService.getItem"),
            removeItem: vi.fn().mockName("LocalStorageService.removeItem"),
            setItem: vi.fn().mockName("LocalStorageService.setItem"),
            setObject: vi.fn().mockName("LocalStorageService.setObject")
        } as unknown as MockedObject<LocalStorageService>;
        eventMessageSpy = {} as MockedObject<EventMessageService>;
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate"),
            events: undefined as never
        } as unknown as MockedObject<Router>;
        messages$ = new Subject<any>();
        (eventMessageSpy as any).messages$ = messages$.asObservable();

        routerEvents$ = new Subject<any>();
        Object.defineProperty(routerSpy, 'events', { value: routerEvents$.asObservable() });

        routeParamGetSpy = vi.fn().mockName('paramMap.get').mockReturnValue(null);
        routeQueryParams = {};

        stateMock = {
            products: [],
            page: 0,
            page_check: true,
            total: 0,
            keywords: undefined,
            selectedCategoryId: null,
            selectedCatalogId: null,
            activeCategoryName: null,
            offerTab: 'public',
            sort: 'recent',
            publicPage: 1,
            privatePage: 1,
            hasState: vi.fn().mockName('hasState').mockReturnValue(false),
            save: vi.fn().mockName('save'),
            clear: vi.fn().mockName('clear'),
        };

        apiSpy.getOfferingsPaged.mockResolvedValue({ items: [], total: 0 });
        apiSpy.getProductsDetails.mockImplementation((async (items: any[]) => items) as any);
        apiSpy.getDefaultCategories.mockResolvedValue([]);
        apiSpy.getCategoriesByParentId.mockResolvedValue([]);
        apiSpy.getCatalogsPaged.mockResolvedValue({ items: [], total: 0 });
        localStorageSpy.getObject.mockImplementation((key: string) => {
            if (key === 'login_items')
                return {};
            if (key === 'feedback')
                return {};
            return {};
        });
        localStorageSpy.getItem.mockReturnValue(null);
        localStorageSpy.getValidLoginInfo.mockReturnValue(null);
        vi.spyOn(window, 'scrollTo').mockReturnValue(undefined);

        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [SearchComponent],
            providers: [provideTranslateService(),
                { provide: ApiServiceService, useValue: apiSpy },
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: EventMessageService, useValue: eventMessageSpy },
                { provide: SearchStateService, useValue: stateMock },
                { provide: LoginServiceService, useValue: {} },
                { provide: ThemeService, useValue: { currentTheme$: new Subject<any>().asObservable() } },
                { provide: Router, useValue: routerSpy },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            paramMap: { get: routeParamGetSpy },
                            queryParamMap: { get: (key: string) => routeQueryParams[key] ?? null },
                        },
                    },
                },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(SearchComponent);
        component = fixture.componentInstance;
    });

    afterEach(() => {
        routerEvents$.complete();
        messages$.complete();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('constructor should close feedback when CloseFeedback event arrives', () => {
        component.feedback = true;

        messages$.next({ type: 'CloseFeedback' });

        expect(component.feedback).toBe(false);
    });

    it('ngOnInit should mark navigation target on router navigation events', async () => {
        await component.ngOnInit();

        routerEvents$.next(new NavigationStart(1, '/search/urn:ngsi-ld:product-offering:1'));
        expect((component as any).navigatingToDetail).toBe(true);

        routerEvents$.next(new NavigationStart(2, '/search'));
        expect((component as any).navigatingToDetail).toBe(false);
    });

    describe('non-AI mode', () => {
        beforeEach(() => {
        });

        it('ngOnInit should load category/catalog options and both offering sections', async () => {
            localStorageSpy.getValidLoginInfo.mockReturnValue({ id: 'u1', logged_as: 'u1', partyId: 'party-1', organizations: [] } as any);
            apiSpy.getDefaultCategories.mockResolvedValue([{ id: 'cat-1', name: 'Cat 1' }] as any);
            apiSpy.getCatalogsPaged.mockResolvedValue({ items: [{ id: 'catalog-1', name: 'Catalog 1' }], total: 1 });
            apiSpy.getOfferingsPaged.mockImplementation(async (opts: any) => {
                return opts.visibility === 'private'
                    ? { items: [{ id: 'priv-1' }], total: 1 }
                    : { items: [{ id: 'pub-1' }], total: 1 };
            });

            await component.ngOnInit();
            await flushPromises();

            expect(component.categoryOptions).toEqual([{ value: 'cat-1', label: 'Cat 1' }]);
            expect(component.catalogOptions).toEqual([{ value: 'catalog-1', label: 'Catalog 1' }]);
            expect(component.publicItems).toEqual([{ id: 'pub-1' }] as any);
            expect(component.privateItems).toEqual([{ id: 'priv-1' }] as any);
            expect(component.publicTotal).toBe(1);
            expect(component.privateTotal).toBe(1);
        });

        it('ngOnInit should take the filters from the URL and the saved pages from matching state', async () => {
            localStorageSpy.getValidLoginInfo.mockReturnValue({ id: 'u1', logged_as: 'u1', partyId: 'party-1', organizations: [] } as any);
            apiSpy.getDefaultCategories.mockResolvedValue([{ id: 'cat-1', name: 'Cat 1' }] as any);
            routeQueryParams = { category: 'cat-1', catalog: 'catalog-1', tab: 'private' };
            stateMock.hasState.mockReturnValue(true);
            stateMock.selectedCategoryId = 'cat-1';
            stateMock.selectedCatalogId = 'catalog-1';
            stateMock.publicPage = 2;
            stateMock.privatePage = 3;

            await component.ngOnInit();
            await flushPromises();

            expect(component.selectedCategoryId).toBe('cat-1');
            expect(component.selectedCatalogId).toBe('catalog-1');
            expect(component.activeCategoryName).toBe('Cat 1');
            expect(component.offerTab).toBe('private');
            // Restoring saved state re-fetches every item up to the saved page in one
            // request (offset 0, limit = page * pageSize), not just that page's slice —
            // "load more" appends, so coming back needs the whole accumulated list.
            expect(apiSpy.getOfferingsPaged).toHaveBeenCalledWith(expect.objectContaining({ offset: 0, limit: 2 * component.PUBLIC_LIMIT, visibility: 'public' }));
            expect(apiSpy.getOfferingsPaged).toHaveBeenCalledWith(expect.objectContaining({ offset: 0, limit: 3 * component.PRIVATE_LIMIT, visibility: 'private' }));
        });

        it('loadPublicOfferings should request the right offset/limit and save state', async () => {
            apiSpy.getOfferingsPaged.mockResolvedValue({ items: [{ id: 'p1' }], total: 25 });

            await component.loadPublicOfferings(2);

            expect(apiSpy.getOfferingsPaged).toHaveBeenCalledWith({
                limit: 2 * component.PUBLIC_LIMIT,
                offset: 0,
                categoryIds: undefined,
                catalogId: undefined,
                keywords: undefined,
                visibility: 'public',
                orderBy: 'lastUpdate',
                orderDirection: 'desc',
            });
            expect(component.publicItems).toEqual([{ id: 'p1' }] as any);
            expect(component.publicTotal).toBe(25);
            expect(component.publicPage).toBe(2);
            expect(stateMock.save).toHaveBeenCalled();
        });

        it('loadPrivateOfferings should request the right offset/limit when logged in', async () => {
            localStorageSpy.getValidLoginInfo.mockReturnValue({ id: 'u1', logged_as: 'u1', partyId: 'party-1', organizations: [] } as any);
            apiSpy.getOfferingsPaged.mockResolvedValue({ items: [{ id: 'p1' }], total: 3 });

            await component.loadPrivateOfferings(1);

            expect(apiSpy.getOfferingsPaged).toHaveBeenCalledWith({
                limit: component.PRIVATE_LIMIT,
                offset: 0,
                categoryIds: undefined,
                catalogId: undefined,
                keywords: undefined,
                visibility: 'private',
                orderBy: 'lastUpdate',
                orderDirection: 'desc',
            });
            expect(component.privateItems).toEqual([{ id: 'p1' }] as any);
            expect(component.privateTotal).toBe(3);
        });

        it('loadPrivateOfferings should skip the request entirely when logged out', async () => {
            localStorageSpy.getValidLoginInfo.mockReturnValue(null);
            component.privateItems = [{ id: 'stale' }] as any;
            component.privateTotal = 5;

            await component.loadPrivateOfferings(1);

            expect(apiSpy.getOfferingsPaged).not.toHaveBeenCalled();
            expect(component.privateItems).toEqual([]);
            expect(component.privateTotal).toBe(0);
        });

        it('loadMorePublicOfferings should do nothing once every item is already loaded', async () => {
            component.publicItems = [{ id: 'p1' }] as any;
            component.publicTotal = component.publicItems.length; // nothing left to load
            apiSpy.getOfferingsPaged.mockClear();

            await component.loadMorePublicOfferings();

            expect(apiSpy.getOfferingsPaged).not.toHaveBeenCalled();
        });

        it('loadMorePublicOfferings should append the next chunk after what is already shown', async () => {
            component.publicItems = [{ id: 'p1' }] as any;
            component.publicTotal = component.PUBLIC_LIMIT * 3;
            component.publicPage = 1;
            apiSpy.getOfferingsPaged.mockResolvedValue({ items: [{ id: 'p2' }], total: component.PUBLIC_LIMIT * 3 });

            await component.loadMorePublicOfferings();

            expect(apiSpy.getOfferingsPaged).toHaveBeenCalledWith(expect.objectContaining({
                limit: component.PUBLIC_LIMIT,
                offset: 1, // one item already loaded
            }));
            expect(component.publicPage).toBe(2);
            expect(component.publicItems).toEqual([{ id: 'p1' }, { id: 'p2' }] as any);
        });

        describe('sort', () => {
            let searchEnabled: boolean;
            beforeEach(() => {
                searchEnabled = environment.SEARCH_ENABLED;
                localStorageSpy.getValidLoginInfo.mockReturnValue({ id: 'u1', logged_as: 'u1', partyId: 'party-1', organizations: [] } as any);
            });
            afterEach(() => { environment.SEARCH_ENABLED = searchEnabled; });

            const lastRequests = () => vi.mocked(apiSpy.getOfferingsPaged).mock.calls.map(args => args[0]);

            it('asks for the latest first by default, in both sections', async () => {
                await component.ngOnInit();

                expect(lastRequests().length).toBeGreaterThan(0);
                for (const request of lastRequests()) {
                    expect(request).toEqual(expect.objectContaining({ orderBy: 'lastUpdate', orderDirection: 'desc' }));
                }
            });

            it('takes the sort from the URL', async () => {
                routeQueryParams['sort'] = 'name_desc';

                await component.ngOnInit();

                expect(component.sort).toBe('name_desc');
                expect(lastRequests()[0]).toEqual(expect.objectContaining({ orderBy: 'name', orderDirection: 'desc' }));
            });

            it('ignores a sort in the URL that does not exist', async () => {
                routeQueryParams['sort'] = 'nonsense';

                await component.ngOnInit();

                expect(component.sort).toBe('recent');
            });

            it('selectSort should refresh both sections in that order and keep it in the URL', async () => {
                // The zoneless fixture renders by itself the first time the test awaits (its own ngOnInit); let it finish so it does not add requests after the clear
                await fixture.whenStable();
                await component.ngOnInit();
                apiSpy.getOfferingsPaged.mockClear();
                routerSpy.navigate.mockClear();

                component.selectSort('name_asc');
                await Promise.resolve();
                await new Promise(resolve => setTimeout(resolve));

                expect(lastRequests().length).toBeGreaterThan(0);
                for (const request of lastRequests()) {
                    expect(request).toEqual(expect.objectContaining({ orderBy: 'name', orderDirection: 'asc', offset: 0 }));
                }
                expect(routerSpy.navigate).toHaveBeenCalledWith(['/search'], expect.objectContaining({
                    queryParams: expect.objectContaining({ sort: 'name_asc' }),
                }));
            });

            it('leaves the default sort out of the URL', async () => {
                await component.ngOnInit();
                routerSpy.navigate.mockClear();

                component.selectSort('recent');

                expect(routerSpy.navigate).toHaveBeenCalledWith(['/search'], expect.objectContaining({
                    queryParams: expect.objectContaining({ sort: null }),
                }));
            });

            it('keeps the relevance of a search engine unless a name is chosen', async () => {
                environment.SEARCH_ENABLED = true;
                component.keywords = 'sensor';

                await component.loadPublicOfferings(1);
                expect(lastRequests()[lastRequests().length - 1].orderBy).toBeUndefined();

                component.sort = 'name_asc';
                await component.loadPublicOfferings(1);
                expect(lastRequests()[lastRequests().length - 1]).toEqual(expect.objectContaining({ orderBy: 'name', orderDirection: 'asc' }));
            });
        });

        it('onCategoryChange should set the filter and refresh both sections', async () => {
            component.categoryOptions = [{ value: 'cat-1', label: 'Cat 1' }];
            apiSpy.getOfferingsPaged.mockClear();
            apiSpy.getOfferingsPaged.mockResolvedValue({ items: [], total: 0 });

            await component.onCategoryChange('cat-1');

            expect(component.selectedCategoryId).toBe('cat-1');
            expect(component.activeCategoryName).toBe('Cat 1');
            expect(apiSpy.getOfferingsPaged).toHaveBeenCalledWith(expect.objectContaining({ categoryIds: ['cat-1'], offset: 0 }));
        });

        it('onCatalogChange should set the filter and refresh both sections', async () => {
            apiSpy.getOfferingsPaged.mockClear();
            apiSpy.getOfferingsPaged.mockResolvedValue({ items: [], total: 0 });

            await component.onCatalogChange('catalog-1');

            expect(component.selectedCatalogId).toBe('catalog-1');
            expect(apiSpy.getOfferingsPaged).toHaveBeenCalledWith(expect.objectContaining({ catalogId: 'catalog-1' }));
        });

        it('selectOfferTab should switch the active tab and persist state', () => {
            component.offerTab = 'public';

            component.selectOfferTab('private');

            expect(component.offerTab).toBe('private');
            expect(stateMock.save).toHaveBeenCalledWith(expect.objectContaining({ offerTab: 'private' }));
        });

        it('showOfferTabs should stay visible on the private tab even when it has no results', () => {
            component.privateTotal = 0;
            component.offerTab = 'public';
            expect(component.showOfferTabs).toBe(false);
            component.offerTab = 'private';
            expect(component.showOfferTabs).toBe(true);
        });

        it('hasPrivateOfferings should reflect privateTotal', () => {
            component.privateTotal = 0;
            expect(component.hasPrivateOfferings).toBe(false);
            component.privateTotal = 2;
            expect(component.hasPrivateOfferings).toBe(true);
        });

        it('onUnifiedSearch should set keywords, sync the URL and refresh both sections', async () => {
            component.searchField.setValue('kubernetes');
            const syncSpy = vi.spyOn(component, 'syncUrl').mockImplementation(() => {
            });
            apiSpy.getOfferingsPaged.mockResolvedValue({ items: [], total: 0 });

            await component.onUnifiedSearch();

            expect(component.keywords).toBe('kubernetes');
            expect(syncSpy).toHaveBeenCalled();
            expect(apiSpy.getOfferingsPaged).toHaveBeenCalledWith(expect.objectContaining({ keywords: 'kubernetes' }));
        });

        it('onUnifiedSearch should clear keywords when search field is empty', async () => {
            component.searchField.setValue('');
            vi.spyOn(component, 'syncUrl').mockImplementation(() => {
            });

            await component.onUnifiedSearch();

            expect(component.keywords).toBeUndefined();
        });
    });

    it('syncUrl should write the search and non-default filters as query params', () => {
        component.keywords = 'ai';
        component.selectedCategoryId = 'cat-1';
        component.selectedCatalogId = null;
        component.offerTab = 'public';

        component.syncUrl();

        expect(routerSpy.navigate).toHaveBeenCalledWith(['/search'], {
            queryParams: { keyword: 'ai', category: 'cat-1', catalog: null, tab: null, sort: null },
            replaceUrl: true,
        });
    });

    it('onClick should close drawer when open', () => {
        component.showDrawer = true;

        component.onClick();

        expect(component.showDrawer).toBe(false);
    });

    it('ngOnDestroy should clear state when not navigating to detail', () => {
        (component as any).navigatingToDetail = false;

        component.ngOnDestroy();

        expect(stateMock.clear).toHaveBeenCalled();
    });

    it('ngOnDestroy should skip cleanup when navigating to product detail', () => {
        (component as any).navigatingToDetail = true;

        component.ngOnDestroy();

        expect(stateMock.clear).not.toHaveBeenCalled();
    });
});
