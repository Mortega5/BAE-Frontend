import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideMarkdown } from 'ngx-markdown';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { TabDirective } from 'src/app/shared/tabs/tab.directive';
import { TabsComponent } from 'src/app/shared/tabs/tabs.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { ModalStubComponent } from 'src/app/shared/testing/modal-stub.component';
import { OfferPreviewModalComponent } from './offer-preview-modal.component';

describe('OfferPreviewModalComponent', () => {
  let fixture: ComponentFixture<OfferPreviewModalComponent>;
  let component: OfferPreviewModalComponent;
  const tabs = () => fixture.nativeElement.querySelectorAll('[role="tab"]');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    imports: [TabsComponent, TabDirective, OfferPreviewModalComponent],
    schemas: [NO_ERRORS_SCHEMA],
    providers: [provideTranslateService(), provideRouter([]), provideMarkdown(), provideHttpClient(), provideHttpClientTesting()],
})
    .overrideComponent(OfferPreviewModalComponent, { remove: { imports: [ModalComponent] }, add: { imports: [ModalStubComponent] } })
    .compileComponents();
    fixture = TestBed.createComponent(OfferPreviewModalComponent);
    component = fixture.componentInstance;
    component.previewProductOff = { id: 'preview', name: 'Offer' };
  });

  it('shows the details and the card tabs, starting on the details', () => {
    fixture.detectChanges();

    expect(tabs().length).toBe(2);
    expect(component.activeTab).toBe('details');
    expect(fixture.nativeElement.querySelector('[data-cy=createConfirmDesc]')).toBeNull();
  });

  it('switches to the card preview when its tab is pressed', () => {
    fixture.detectChanges();

    (tabs()[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.activeTab).toBe('card');
  });

  it('only asks what to do with the offer, with nothing to preview, when the product does not exist yet', () => {
    component.confirmOnly = true;
    component.submitMode = 'create';
    fixture.detectChanges();

    expect(tabs().length).toBe(0);
    expect(fixture.nativeElement.querySelector('app-product-details')).toBeNull();
    expect(fixture.nativeElement.querySelector('bae-off-card')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-cy=createConfirmDesc]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-cy=previewSaveDraft]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-cy=confirmPublish]')).not.toBeNull();
  });
});
