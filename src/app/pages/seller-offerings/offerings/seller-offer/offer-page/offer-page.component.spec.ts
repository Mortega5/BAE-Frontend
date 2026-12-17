import type { Mock } from "vitest";
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { environment } from 'src/environments/environment';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { OfferPageComponent } from './offer-page.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('OfferPageComponent', () => {
    let component: OfferPageComponent;
    let fixture: ComponentFixture<OfferPageComponent>;
    let router: Router;
    let api: ApiServiceService;
    let localStorage: LocalStorageService;
    let messages$: Subject<any>;
    const originalFlags = { datasets: environment.DATASETS_ENABLED, api: environment.API_ACCESS_ENABLED };

    /** The route the page was opened with: the section (route data) and, when editing, the id of the offer */
    const openedAs = (data: Record<string, boolean> = {}, id?: string) => {
        (component as any).route = { snapshot: { data, paramMap: { has: (key: string) => key === 'id' && !!id, get: () => id ?? null } } };
    };

    beforeEach(async () => {
        messages$ = new Subject<any>();
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [OfferPageComponent],
            providers: [provideTranslateService(), provideRouter([]), { provide: EventMessageService, useValue: { messages$: messages$.asObservable() } }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        }).compileComponents();

        fixture = TestBed.createComponent(OfferPageComponent);
        component = fixture.componentInstance;
        router = TestBed.inject(Router);
        api = TestBed.inject(ApiServiceService);
        localStorage = TestBed.inject(LocalStorageService);
        vi.spyOn(localStorage, 'getValidLoginInfo').mockReturnValue({ id: 'u1', logged_as: 'u1', partyId: 'party-user', organizations: [] } as any);
    });

    afterEach(() => {
        environment.DATASETS_ENABLED = originalFlags.datasets;
        environment.API_ACCESS_ENABLED = originalFlags.api;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('making an offer or editing one', () => {
        it('makes one when the route has no id, and does not load anything', async () => {
            openedAs({});
            const load = vi.spyOn(api, 'getProductById').mockReturnValue(undefined as never);

            await component.ngOnInit();

            expect(component.isUpdate).toBe(false);
            expect(component.notFound).toBe(false);
            expect(load).not.toHaveBeenCalled();
            expect(component.partyId).toBe('party-user');
        });

        it('edits the one of the route, loading it', async () => {
            openedAs({}, 'offer-9');
            const load = vi.spyOn(api, 'getProductById').mockResolvedValue({ id: 'offer-9', name: 'Offer' } as any);

            await component.ngOnInit();

            expect(component.isUpdate).toBe(true);
            expect(load).toHaveBeenCalledWith('offer-9');
            expect(component.offer?.name).toBe('Offer');
            expect(component.loading).toBe(false);
            expect(component.notFound).toBe(false);
        });

        it('is not found when the offer cannot be loaded', async () => {
            openedAs({}, 'offer-9');
            vi.spyOn(api, 'getProductById').mockRejectedValue(new Error('404'));
            vi.spyOn(console, 'error').mockReturnValue(undefined);

            await component.ngOnInit();

            expect(component.offer).toBeUndefined();
            expect(component.notFound).toBe(true);
        });
    });

    describe('the section it was opened from', () => {
        beforeEach(() => vi.spyOn(router, 'navigate').mockReturnValue(undefined as never));

        it('goes back to the offers list', () => {
            openedAs({});
            component.goBack();
            expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.offers.list()]);
        });

        it('goes back to the datasets list when it was opened from there', () => {
            environment.DATASETS_ENABLED = true;
            openedAs({ dataset: true });
            expect(component.dataset).toBe(true);
            component.goBack();
            expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasets.list()]);
        });

        it('goes back to the APIs list when it was opened from there', () => {
            environment.API_ACCESS_ENABLED = true;
            openedAs({ api: true });
            expect(component.apiOffer).toBe(true);
            component.goBack();
            expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.apis.list()]);
        });

        it('goes back to the section of an offer that is edited from it too', () => {
            environment.DATASETS_ENABLED = true;
            openedAs({ dataset: true }, 'offer-1');
            component.goBack();
            expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasets.list()]);
        });

        it('is not a dataset or an API when those sections are off, whatever the route says', () => {
            environment.DATASETS_ENABLED = false;
            environment.API_ACCESS_ENABLED = false;
            openedAs({ dataset: true, api: true });
            expect(component.dataset).toBe(false);
            expect(component.apiOffer).toBe(false);
        });
    });

    describe('the party', () => {
        it('is the one of the organization the user acts as', () => {
            (localStorage.getValidLoginInfo as Mock).mockReturnValue({
                id: 'u1', logged_as: 'org-1', partyId: 'party-user', organizations: [{ id: 'org-1', partyId: 'party-org' }]
            });
            component.initPartyInfo();
            expect(component.partyId).toBe('party-org');
        });

        it('is kept when nobody is logged in, or the organization is not known', () => {
            component.partyId = 'kept';
            (localStorage.getValidLoginInfo as Mock).mockReturnValue(null);
            component.initPartyInfo();
            expect(component.partyId).toBe('kept');

            (localStorage.getValidLoginInfo as Mock).mockReturnValue({ id: 'u1', logged_as: 'org-2', organizations: [] });
            component.initPartyInfo();
            expect(component.partyId).toBe('kept');
        });

        it('sends the user back when they change to an organization that does not own the offer being edited', () => {
            openedAs({}, 'offer-1');
            component.offer = { id: 'offer-1', relatedParty: [{ id: 'party-other', role: environment.SELLER_ROLE, '@referredType': '' }] };
            const info = vi.spyOn(TestBed.inject(NotificationService), 'showInfo').mockReturnValue(undefined);
            vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

            messages$.next({ type: 'ChangedSession' });

            expect(info).toHaveBeenCalled();
            expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.offers.list()]);
        });

        it('does not send anyone back while making an offer', () => {
            openedAs({});
            vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

            messages$.next({ type: 'ChangedSession' });

            expect(router.navigate).not.toHaveBeenCalled();
        });
    });

    describe('the preview', () => {
        let form: any;
        beforeEach(() => {
            form = {
                saveDraft: vi.fn().mockName("OfferComponent.saveDraft"),
                publish: vi.fn().mockName("OfferComponent.publish"),
                confirmUpdate: vi.fn().mockName("OfferComponent.confirmUpdate"),
                confirmLeave: vi.fn().mockName("OfferComponent.confirmLeave")
            };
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

        it('closes the preview and has the form save, publish or update the offer as the user chose', () => {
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
            form.confirmLeave.mockReturnValue(false);
            expect(component.confirmLeave()).toBe(false);

            (component as any).offerForm = undefined;
            expect(component.confirmLeave()).toBe(true);
        });
    });
});
