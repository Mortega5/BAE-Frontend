import type { MockedObject } from "vitest";
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { CreateTenderModalComponent } from './create-tender-modal.component';
import { QuoteService } from 'src/app/features/quotes/services/quote.service';
import { NotificationService } from 'src/app/services/notification.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { Provider, ProviderService } from 'src/app/services/provider.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { AccountServiceService } from 'src/app/services/account-service.service';

// The modal renders in the CDK overlay container, not inside the fixture.
const queryOverlay = (selector: string): any => document.querySelector(selector);

describe('CreateTenderModalComponent', () => {
    beforeEach(() => {
        vi.useFakeTimers({ advanceTimeDelta: 1, shouldAdvanceTime: true });
    });
    afterEach(() => {
        vi.useRealTimers();
    });
    let fixture: ComponentFixture<CreateTenderModalComponent>;
    let component: CreateTenderModalComponent;
    let quoteService: MockedObject<QuoteService>;
    let notificationService: MockedObject<NotificationService>;
    let providerService: MockedObject<ProviderService>;

    beforeEach(async () => {
        quoteService = {
            addAttachmentToQuote: vi.fn().mockName("QuoteService.addAttachmentToQuote"),
            createTenderingQuote: vi.fn().mockName("QuoteService.createTenderingQuote"),
            deleteQuote: vi.fn().mockName("QuoteService.deleteQuote"),
            getTenderingQuotesByUser: vi.fn().mockName("QuoteService.getTenderingQuotesByUser"),
            updateQuoteDate: vi.fn().mockName("QuoteService.updateQuoteDate")
        } as unknown as MockedObject<QuoteService>;
        notificationService = {
            showError: vi.fn().mockName("NotificationService.showError"),
            showSuccess: vi.fn().mockName("NotificationService.showSuccess")
        } as unknown as MockedObject<NotificationService>;
        providerService = {
            getProviderCountryOptions: vi.fn().mockName("ProviderService.getProviderCountryOptions"),
            getProvidersForTender: vi.fn().mockName("ProviderService.getProvidersForTender"),
            getProvidersForTenderNew: vi.fn().mockName("ProviderService.getProvidersForTenderNew")
        } as unknown as MockedObject<ProviderService>;

        quoteService.getTenderingQuotesByUser.mockReturnValue(of([]));
        providerService.getProviderCountryOptions.mockReturnValue(of([]));
        providerService.getProvidersForTenderNew.mockReturnValue(of([]));
        providerService.getProvidersForTender.mockReturnValue(of([]));

        await TestBed.configureTestingModule({
            imports: [CreateTenderModalComponent],
            providers: [provideTranslateService(),
                { provide: QuoteService, useValue: quoteService },
                { provide: NotificationService, useValue: notificationService },
                { provide: LocalStorageService, useValue: { getObject: () => ({}) } },
                { provide: ProviderService, useValue: providerService },
                { provide: ApiServiceService, useValue: { getDefaultCategories: () => Promise.resolve([]), getCategoriesByParentId: () => Promise.resolve([]) } },
                { provide: AccountServiceService, useValue: { getOrgInfo: () => Promise.resolve({ tradingName: 'Known Provider' }) } },
                { provide: Router, useValue: { navigate: vi.fn().mockName('navigate') } },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(CreateTenderModalComponent);
        component = fixture.componentInstance;
    });

    afterEach(() => fixture.destroy());

    it('shows a compact tender setup summary in the provider selection step', () => {
        component.isOpen = true;
        component.customerId = 'customer-1';
        component.tenderCreationStep = 3;
        component.tenderTitle = 'Test ASD';
        component.expectedCompletionDate = '2026-05-30';
        component.requestedCompletionDate = '2026-05-23';
        component.existingAttachment = { name: 'test-file-pdf.pdf' } as any;

        fixture.detectChanges();

        const summary = queryOverlay('[aria-label="Tender setup summary"]');

        expect(summary).not.toBeNull();
        expect(summary.querySelectorAll('[data-summary-item]').length).toBe(3);
        expect(summary.textContent).toContain('Test ASD');
        expect(summary.textContent).toContain('test-file-pdf.pdf');
    });

    it('keeps the provider step layout from creating horizontal overflow', () => {
        component.isOpen = true;
        component.customerId = 'customer-1';
        component.tenderCreationStep = 3;

        fixture.detectChanges();

        const body = queryOverlay('[data-testid="tender-modal-body"]');

        expect(body).not.toBeNull();
        expect(body.className).toContain('overflow-x-hidden');
        // The provider step uses app-stepper's own actions plus the extra "save providers" one
        expect(queryOverlay('[data-cy="stepperSubmit"]')).not.toBeNull();
        expect(queryOverlay('[data-cy="tenderSaveProviders"]')).not.toBeNull();
    });

    it('closes filter dropdowns when clicking elsewhere in the modal', () => {
        component.isOpen = true;
        component.customerId = 'customer-1';
        component.tenderCreationStep = 3;
        component.showCountryDropdown = true;

        fixture.detectChanges();

        const summary = queryOverlay('[aria-label="Tender setup summary"]');
        summary.dispatchEvent(new Event('click', { bubbles: true }));
        fixture.detectChanges();

        expect(component.showCountryDropdown).toBe(false);
    });

    it('marks selected provider candidates with a distinct active row surface', () => {
        component.isOpen = true;
        component.customerId = 'customer-1';
        component.tenderCreationStep = 3;
        component.availableProviders = [
            {
                selected: true,
                provider: {
                    id: 'provider-1',
                    tradingName: 'SELLER ORG',
                    externalReference: [{ name: '56b80389-eb92-490a-9c92-c06dde069924' }],
                },
            },
        ];

        fixture.detectChanges();

        const selectedRow = queryOverlay('[data-testid="tender-provider-candidate"]');

        expect(selectedRow).not.toBeNull();
        expect(selectedRow.getAttribute('data-selected')).not.toBeNull();
        expect(selectedRow.className).toContain('bg-surface-selected');
    });

    it('shows the uploaded PDF in the provider step summary immediately after step 2 is saved', async () => {
        const selectedFile = new File(['pdf'], 'Tender-request.pdf', { type: 'application/pdf' });
        quoteService.updateQuoteDate.mockReturnValue(of({ id: 'coordinator-1' } as any));
        quoteService.addAttachmentToQuote.mockReturnValue(of({
            id: 'coordinator-1',
            quoteItem: [{
                    attachment: [{
                            name: 'Tender-request.pdf',
                            mimeType: 'application/pdf',
                            content: 'urn:ngsi-ld:DocumentSpecification:tender-request',
                            url: 'https://bucket.example.test/tender/Tender-request.pdf',
                            size: { amount: 3 },
                        }],
                }],
        } as any));

        component.isOpen = true;
        component.customerId = 'customer-1';
        component.createdQuoteId = 'coordinator-1';
        component.tenderTitle = 'Tender with attachment';
        component.requestedCompletionDate = '2026-06-01';
        component.expectedCompletionDate = '2026-06-10';
        component.selectedPdfFile = selectedFile;

        component.proceedToProviderSelection();
        await vi.advanceTimersByTimeAsync(0);
        fixture.detectChanges();

        const summary = queryOverlay('[aria-label="Tender setup summary"]');

        expect(component.tenderCreationStep).toBe(3);
        expect(component.pdfAttachmentSet).toBe(true);
        expect(component.existingAttachment?.name).toBe('Tender-request.pdf');
        expect(component.existingAttachment?.url).toBe('https://bucket.example.test/tender/Tender-request.pdf');
        expect(summary.textContent).toContain('Tender-request.pdf');
    });

    it('reloads provider candidates on filter changes without entering the invite-saving state', () => {
        const providers$ = new Subject<Provider[]>();
        providerService.getProvidersForTenderNew.mockReturnValue(providers$);
        component.isOpen = true;
        component.customerId = 'customer-1';
        component.currentUserId = 'customer-1';
        component.createdQuoteId = 'coordinator-1';
        component.tenderCreationStep = 3;

        component.emitFilters();

        expect(component.tenderLoading).toBe(false);
        expect(component.providerInviteSaving).toBe(false);
        expect(quoteService.createTenderingQuote).not.toHaveBeenCalled();

        providers$.next([]);
        providers$.complete();
    });

    it('removes saved providers from the candidate list after manual invite', async () => {
        const selectedProvider = { id: 'provider-1', tradingName: 'Provider One' } as Provider;
        const otherProvider = { id: 'provider-2', tradingName: 'Provider Two' } as Provider;
        vi.spyOn(component.tenderUpdated, 'emit').mockReturnValue(undefined);
        quoteService.createTenderingQuote.mockReturnValue(of({ id: 'quote-1' } as any));
        component.currentUserId = 'customer-1';
        component.createdQuoteId = 'coordinator-1';
        component.tenderProviders = [selectedProvider, otherProvider];
        component._safeInvitedList = [selectedProvider];
        component.selectedProviders = new Set(['provider-1']);
        component.availableProviders = [
            { provider: selectedProvider, selected: true },
            { provider: otherProvider, selected: false },
        ];

        component.saveProvidersList();
        await vi.advanceTimersByTimeAsync(0);

        expect(component.invitedProviders.map(invited => invited.provider.id)).toEqual(['provider-1']);
        expect(component.selectedProviders.size).toBe(0);
        expect(component.availableProviders.map(candidate => candidate.provider.id)).toEqual(['provider-2']);
        expect(component.tenderUpdated.emit).toHaveBeenCalled();
    });

    it('treats a gateway timeout while removing an invited provider as a completed delete and refreshes candidates', () => {
        const provider = { id: 'provider-1', tradingName: 'Provider One' } as Provider;
        quoteService.deleteQuote.mockReturnValue(throwError(() => ({ status: 504, statusText: 'OK' })));
        component.currentUserId = 'customer-1';
        component.createdQuoteId = 'coordinator-1';
        component.invitedProviders = [{ provider, quoteId: 'quote-1' }];
        component.tenderProviders = [provider];
        component.availableProviders = [];

        component.removeInvitedProvider('quote-1', 'provider-1');
        component.genericConfirmCallback?.();

        expect(component.invitedProviders).toEqual([]);
        expect(component.availableProviders.map(candidate => candidate.provider.id)).toEqual(['provider-1']);
        expect(notificationService.showSuccess).toHaveBeenCalledWith('TENDERS.CREATE._invite_removed');
        expect(notificationService.showError).not.toHaveBeenCalled();
    });

    it('validates the dates form and mirrors it into the fields the save logic reads', () => {
        component.ngOnInit();
        const year = new Date().getFullYear();

        component.datesForm.patchValue({ start: `${year + 1}-05-10`, end: `${year + 1}-05-01` });
        expect(component.requestedCompletionDate).toBe(`${year + 1}-05-10`);
        expect(component.datesForm.controls.end.errors?.['endBeforeStart']).toBe(true);

        component.datesForm.controls.end.setValue(`${year + 30}-01-01`);
        expect(component.datesForm.controls.end.errors?.['yearRange']).toBe(true);

        component.datesForm.controls.end.setValue(`${year + 1}-06-01`);
        expect(component.datesForm.controls.end.valid).toBe(true);
        expect(component.expectedCompletionDate).toBe(`${year + 1}-06-01`);
    });
});
