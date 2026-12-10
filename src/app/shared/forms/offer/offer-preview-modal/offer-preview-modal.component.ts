import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ModalComponent } from '../../../modal/modal.component';
import { ButtonComponent } from '../../../button/button.component';
import { TabsComponent } from '../../../tabs/tabs.component';
import { TabDirective } from '../../../tabs/tab.directive';
import { ProductDetailsComponent } from '../../../../pages/product-details/product-details.component';
import { CardComponent } from '../../../card/card.component';
import { TranslatePipe } from '@ngx-translate/core';
import type { PreviewProductOffering } from '../offer.model';

@Component({
    selector: 'app-offer-preview-modal',
    templateUrl: './offer-preview-modal.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ModalComponent, ButtonComponent, TabsComponent, TabDirective, ProductDetailsComponent, CardComponent, TranslatePipe]
})
export class OfferPreviewModalComponent {

  @Input() previewProductOff: PreviewProductOffering | null = null;
  /** Set when the preview is the last step before saving: shows the create (draft/publish) or update actions. */
  @Input() submitMode: 'create' | 'update' | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<'draft' | 'publish' | 'update'>();

  /** The product the offer sells does not exist yet (a dataset or an API is made when the offer is saved), so there is nothing real to
   * preview: the modal only asks whether to save the offer as a draft or to publish it. */
  @Input() confirmOnly = false;

  activeTab: 'details' | 'card' = 'details';

  submit(action: 'draft' | 'publish' | 'update'): void {
    this.activeTab = 'details';
    this.submitted.emit(action);
  }

  close(): void {
    this.activeTab = 'details';
    this.closed.emit();
  }
}
