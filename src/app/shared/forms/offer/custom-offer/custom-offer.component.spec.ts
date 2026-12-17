import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CustomOfferComponent } from './custom-offer.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CustomOfferComponent', () => {
    let component: CustomOfferComponent;
    let fixture: ComponentFixture<CustomOfferComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [CustomOfferComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(CustomOfferComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('shows the preview before creating, then creates the offer with the status chosen there', () => {
        const create = vi.spyOn(component, 'createOffer').mockResolvedValue();
        const preview = vi.spyOn(component.submitPreviewRequested, 'emit').mockReturnValue(undefined);
        component.offer = {
            name: 'Base offer', description: 'desc', category: [{ id: 'cat-1' }],
            productOfferingTerm: [{ name: 'License', description: 'terms' }],
        };
        component.productOfferForm.patchValue({ partyInfo: { tradingName: 'Acme' } });

        component.askPublishOrDraft();
        expect(preview).toHaveBeenCalledWith(expect.objectContaining({
            name: 'Base offer - Acme',
            productOfferingTerm: expect.arrayContaining([{ name: 'License', description: 'terms' }]),
        }));
        expect(create).not.toHaveBeenCalled();

        component.publish();
        expect(create).toHaveBeenCalledWith('Launched');

        component.saveDraft();
        expect(create).toHaveBeenCalledWith('Active');
    });
});
