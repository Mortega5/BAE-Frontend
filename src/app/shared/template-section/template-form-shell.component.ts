import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectorRef, Component, ContentChild, DoCheck, Input, TemplateRef, ViewChild, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { NotFoundStateComponent } from 'src/app/shared/not-found-state/not-found-state.component';
import { StepperStepDirective } from 'src/app/shared/stepper/stepper-step.directive';
import { StepperComponent } from 'src/app/shared/stepper/stepper.component';
import { SegmentedToggleComponent, SegmentedToggleOption } from 'src/app/shared/segmented-toggle/segmented-toggle.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';

/** What the shell reads of the page that it shows (a `TemplateFormPage`). */
export interface TemplateFormView {
  textKey: string;
  dataCyPrefix: string;
  isUpdate: boolean;
  loading: boolean;
  notFound: boolean;
  saving: boolean;
  canAdvance: boolean;
  canSave: boolean;
  /** Whether the user can change or remove this template: one that cannot (read-only, of the platform) has no Delete. */
  isEditable: boolean;
  /** Whether the page offers the switch that turns the template on or off for everybody (an administrator, on a template of the platform). */
  canSwitch: boolean;
  /** Whether the template is on. */
  enabled: boolean;
  setEnabled(enabled: boolean): Promise<void>;
  leaveNeedsConfirmation: boolean;
  showDeleteConfirm: boolean;
  deleteMessage: string;
  goBack(): void;
  save(): Promise<void>;
  onDeleteResolved(confirmed: boolean): Promise<void>;
}

/**
 * The view of the page that makes or edits a template of any kind: the way back, the title, the delete button when editing, the loading and
 * not-found states, a stepper with one step whose content is the `<ng-template #body>` that the kind puts inside this element, and the two modals (unsaved changes,
 * delete). It does nothing by itself: it shows what `page` says and tells it what the user does.
 */
@Component({
    selector: 'app-template-form-shell',
    imports: [NgTemplateOutlet, TranslatePipe, ButtonComponent, SegmentedToggleComponent, ConfirmModalComponent, LoadingSpinnerComponent, NotFoundStateComponent, StepperComponent,
        StepperStepDirective, UnsavedChangesModalComponent],
    template: `
    <div class="w-full flex-1 flex flex-col">
      <!-- Breadcrumb -->
      <div class="p-4">
        <app-button (click)="page.goBack()" variant="link" prefixIcon="chevron-left" [dataCy]="page.dataCyPrefix + 'Back'">
          {{ page.textKey + '._back' | translate }}
        </app-button>
      </div>
      <!-- End Breadcrumb -->

      <div class="flex items-center justify-between mb-6 gap-3">
        <h1 class="text-3xl font-extrabold text-content truncate">
          {{ page.textKey + (page.isUpdate ? '._update' : '._create') | translate }}
        </h1>
        @if (page.isUpdate && !page.notFound && !page.loading) {
        <div class="flex items-center gap-3 shrink-0">
          @if (page.canSwitch) {
          <!-- On or off for everybody: the same toggle as the portal uses for a choice between two views -->
          <app-segmented-toggle [options]="switchOptions" [value]="page.enabled ? 'on' : 'off'" [label]="page.textKey + '._state_label'"
            [dataCy]="page.dataCyPrefix + 'Enabled'" (valueChange)="page.setEnabled($event === 'on')" />
          }
          @if (page.isEditable) {
          <app-button type="button" variant="danger" size="sm" [dataCy]="'delete' + capitalized(page.dataCyPrefix)" [disabled]="page.saving"
            (click)="page.showDeleteConfirm = true">
            {{ page.textKey + '._delete' | translate }}
          </app-button>
          }
        </div>
        }
      </div>

      @if (page.loading) {
      <app-loading-spinner />
      } @else if (page.notFound) {
      <app-not-found-state [message]="page.textKey + '._not_found'" (back)="page.goBack()" />
      } @else {
      <app-stepper [allUnlocked]="page.isUpdate" [canAdvance]="page.canAdvance"
        [submitLabel]="page.textKey + (page.isUpdate ? '._update' : '._create')"
        [submitDisabled]="!page.canSave || page.saving" [submitAlwaysVisible]="page.isUpdate" (submitted)="page.save()">

        <ng-template [stepperStep]="page.textKey + '._step'" stepId="general">
          <div class="flex flex-col gap-5">
            <div>
              <h2 class="text-2xl font-bold text-content">{{ page.textKey + '._step' | translate }}</h2>
              <p class="text-sm text-content-muted mt-2">{{ page.textKey + '._step_desc' | translate }}</p>
            </div>
            <ng-container *ngTemplateOutlet="body ?? null"></ng-container>
          </div>
        </ng-template>

      </app-stepper>
      }
    </div>

    <app-unsaved-changes-modal [canSaveDraft]="page.canSave" saveMode="update" [blockUnload]="page.leaveNeedsConfirmation" />

    <app-confirm-modal [visible]="page.showDeleteConfirm" [title]="page.textKey + '._delete_confirm_title'"
      [message]="page.deleteMessage"
      [confirmLabel]="page.textKey + '._delete'" cancelLabel="CONFIRM_MODAL._cancel" confirmVariant="danger"
      (resolved)="page.onDeleteResolved($event)" (closed)="page.showDeleteConfirm = false" />
  `
})
export class TemplateFormShellComponent implements DoCheck {
  @Input({ required: true }) page!: TemplateFormView;
  private readonly cdr = inject(ChangeDetectorRef);
  private pageSignature = '';

  /** The page is one object that changes in place (it is the page component itself), so an OnPush view cannot see it change by its reference:
   * what the view reads of it is compared on every check of the page, and the view is marked when it differs. */
  ngDoCheck(): void {
    const p = this.page;
    if (!p) return;
    const signature = [p.textKey, p.dataCyPrefix, p.isUpdate, p.loading, p.notFound, p.saving, p.canAdvance, p.canSave, p.isEditable, p.canSwitch, p.enabled,
      p.leaveNeedsConfirmation, p.showDeleteConfirm, p.deleteMessage].join('|');
    if (signature !== this.pageSignature) {
      this.pageSignature = signature;
      this.cdr.markForCheck();
    }
  }
  /** The content of the step: an `<ng-template #body>` inside this element. A template and not projected content, so that its controls are made
   * when the step is shown and not before (projected content is made with the page, even while it is loading). */
  @ContentChild('body') body?: TemplateRef<unknown>;
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;

  /** Asks the user whether to leave with unsaved changes; `saveDraft` saves them first when they choose so. */
  confirmLeave(saveDraft: () => void): boolean | Promise<boolean> {
    return this.unsavedChangesModal?.confirm(saveDraft) ?? true;
  }

  /** `credentialConfig` → `CredentialConfig`, for the `data-cy` of the delete button (`deleteCredentialConfig`). */
  /** The two segments of the switch, by the namespace of the texts of the kind (`_state_on`, `_state_off`); the same array every time. */
  private switchSegments?: SegmentedToggleOption[];
  get switchOptions(): SegmentedToggleOption[] {
    return (this.switchSegments ??= [
      { value: 'on', label: `${this.page.textKey}._state_on`, dataCy: `${this.page.dataCyPrefix}EnabledOn` },
      { value: 'off', label: `${this.page.textKey}._state_off`, dataCy: `${this.page.dataCyPrefix}EnabledOff` },
    ]);
  }

  capitalized(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
}
