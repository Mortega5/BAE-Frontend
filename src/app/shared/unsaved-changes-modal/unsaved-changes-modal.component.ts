import { Component, ChangeDetectorRef, HostListener, Input, ChangeDetectionStrategy, inject } from '@angular/core';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';

/** "Leave without saving?" prompt for create forms: stay, discard, or save a draft first.
 * The host form calls `confirm()` from its `confirmLeave()` (see unsavedChangesGuard). */
@Component({
    selector: 'app-unsaved-changes-modal',
    imports: [ConfirmModalComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './unsaved-changes-modal.component.html'
})
export class UnsavedChangesModalComponent {
  /** Whether the form is complete enough to be saved (as a draft when creating). */
  @Input() canSaveDraft = false;
  /** 'draft' when creating (save keeps a draft), 'update' when editing (save applies the changes). */
  @Input() saveMode: 'draft' | 'update' = 'draft';
  /** Also warn on reload/tab close. The browser only allows its own generic dialog there. */
  @Input() blockUnload = false;

  visible = false;
  private readonly cdr = inject(ChangeDetectorRef);
  private resolveChoice?: (leave: boolean) => void;
  private saveDraft?: () => void;

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.blockUnload) return;
    event.preventDefault();
    event.returnValue = '';
  }

  get message(): string {
    if (this.saveMode === 'update') {
      return this.canSaveDraft ? 'UNSAVED_CHANGES._message_update' : 'UNSAVED_CHANGES._message_update_invalid';
    }
    return this.canSaveDraft ? 'UNSAVED_CHANGES._message' : 'UNSAVED_CHANGES._message_no_draft';
  }

  /** Resolves true when the seller discards their changes and the navigation may go on.
   * Saving resolves false: the form navigates away itself once it has saved. */
  confirm(saveDraft: () => void): Promise<boolean> {
    this.saveDraft = saveDraft;
    this.visible = true;
    // Called by the host form (a router guard), not by an event of this view
    this.cdr.markForCheck();
    return new Promise(resolve => this.resolveChoice = resolve);
  }

  onResolved(save: boolean): void {
    const saveDraft = this.saveDraft;
    this.finish(!save);
    if (save) saveDraft?.();
  }

  onClosed(): void {
    this.finish(false);
  }

  private finish(leave: boolean): void {
    this.visible = false;
    this.resolveChoice?.(leave);
    this.resolveChoice = undefined;
    this.saveDraft = undefined;
  }
}
