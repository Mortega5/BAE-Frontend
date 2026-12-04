import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonComponent, ButtonVariant } from 'src/app/shared/button/button.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';

/** Small confirm/cancel modal, stacked above whatever else is open (e.g. an edit
 * modal asking "discard unsaved changes?" before it lets itself be closed). */
@Component({
    selector: 'app-confirm-modal',
    imports: [TranslateModule, ButtonComponent, ModalComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './confirm-modal.component.html'
})
export class ConfirmModalComponent {
  @Input() visible = false;
  @Input() title = '';
  @Input() message = '';
  @Input() confirmLabel = 'CONFIRM_MODAL._confirm';
  @Input() cancelLabel = 'CONFIRM_MODAL._cancel';
  @Input() confirmVariant: ButtonVariant = 'danger';
  @Input() cancelVariant: ButtonVariant = 'ghost';
  @Input() confirmDisabled = false;
  /** Optional third button that dismisses the modal like the close (X) button, emitting `closed`. */
  @Input() dismissLabel = '';
  /** true when the confirm button was clicked, false when the cancel button was clicked. */
  @Output() resolved = new EventEmitter<boolean>();
  /** Fired when the modal is dismissed without picking either button — backdrop
   * click, Escape, or the close (X) button. Left for the caller to interpret;
   * it carries no assumption about what "closed" should do. */
  @Output() closed = new EventEmitter<void>();
}
