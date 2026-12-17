import { Component, EventEmitter, forwardRef, Input, OnChanges, OnInit, Output, SimpleChanges, ViewChild, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { SelectOption } from 'src/app/models/formFields/form-field.model';
import { PolicyTemplateCatalog } from 'src/app/services/policy-template-catalog.service';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { SearchSelectComponent } from 'src/app/shared/search-select/search-select.component';
import { fillPlaceholders, PlaceholderValues } from './policy-placeholders';
import { PolicyValuesModalComponent } from './policy-values-modal.component';
import { renewPolicyIds } from './predefined-policies';

/**
 * Loads a predefined ODRL policy into a policy field: a searchable list of the predefined policies. It COPIES: it tells the
 * field the text of the policy (`picked`, with its own id renewed: see `renewPolicyIds`) and the list only shows the last one copied, so changing or
 * removing the policy afterwards never touches what was copied (the tooltip says so). When the field already has text it asks before replacing it.
 * It is meant for the title's line of the field, so it is only the list: the width is the host's.
 *
 * Every policy is offered, whatever the field is for: the user decides what is valid where. Nothing is drawn when there are none.
 */
@Component({
  selector: 'app-predefined-policy-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The modal draws a dynamic form, which draws the policy field this picker belongs to: a cycle, so the modal is resolved when used
  imports: [TranslatePipe, SearchSelectComponent, ConfirmModalComponent, ButtonComponent, forwardRef(() => PolicyValuesModalComponent)],
  template: `
    @if (all.length > 0) {
    <div class="flex items-center gap-1.5" data-cy="predefinedPolicyPicker">
    <div class="min-w-0 flex-1" [attr.title]="'FORMS.ODRL_POLICY._predefined_copy_notice' | translate">
      <app-search-select #select [options]="options" placeholder="FORMS.ODRL_POLICY._predefined_placeholder"
        dataCy="predefinedPolicySelect" (selectionChange)="onPick($event)">
      </app-search-select>
    </div>
    @if (canEditValues) {
    <app-button type="button" variant="neutral" size="sm" prefixIcon="pencil" class="shrink-0" dataCy="predefinedPolicyEditValues"
      (click)="editValues()">{{ 'FORMS.ODRL_POLICY._edit_values' | translate }}</app-button>
    }
    </div>
    }

    <app-policy-values-modal [template]="asking" [values]="askValues" [editedByHand]="editedByHand" (applied)="onValuesApplied($event)"
      (cancelled)="onValuesCancelled()" />

    <app-confirm-modal [visible]="!!pending" confirmVariant="primary" [title]="'FORMS.ODRL_POLICY._predefined_replace_title' | translate"
      [message]="'FORMS.ODRL_POLICY._predefined_replace_message' | translate: { name: pending?.name }"
      confirmLabel="FORMS.ODRL_POLICY._predefined_replace_confirm" (resolved)="onReplaceResolved($event)" />
  `,
})
export class PredefinedPolicyPickerComponent implements OnInit, OnChanges {
  /** The list is the one of the marketplace's own PAP, not the one of the organisation's contract management. */
  @Input() local = false;
  /** Whether the field already has text, which would be replaced. */
  @Input() hasContent = false;
  /** The text the field has now, to tell whether it was changed by hand since a policy with values was applied. */
  @Input() currentText = '';
  /** The text of the policy that was chosen, to be written into the field. */
  @Output() picked = new EventEmitter<string>();

  @ViewChild('select') private select?: SearchSelectComponent;

  all: PolicyTemplate[] = [];
  /** The policy chosen while the field has text: it is only copied once the user agrees to replace it. */
  pending?: PolicyTemplate;
  /** The policy that the list shows: the last one copied. Only what was copied from, not a link. */
  private appliedId = '';
  /** What the last policy with values produced, in memory only: the policy, the values given and the text. It lets the values be edited again
   * while the page is open; nothing stored remembers it. */
  private applied?: { template: PolicyTemplate; values: PlaceholderValues; text: string };
  /** The policy whose values are being asked (the modal is open while there is one), and what it starts from. */
  asking?: PolicyTemplate;
  askValues: PlaceholderValues = {};
  editedByHand = false;

  private readonly catalog = inject(PolicyTemplateCatalog);
  private readonly cdr = inject(ChangeDetectorRef);

  async ngOnInit(): Promise<void> {
    this.all = await this.catalog.list(this.local);
    this.cdr.markForCheck();
  }

  /** The source of the dataset can change while the field stays: the list is then the other one. */
  async ngOnChanges(changes: SimpleChanges): Promise<void> {
    if (changes['local'] && !changes['local'].firstChange) {
      this.all = await this.catalog.list(this.local);
      this.cdr.markForCheck();
    }
  }

  /** What the list offers. */
  get options(): SelectOption[] {
    return this.all.map((template) => ({ value: template.id, label: template.name, subtitle: template.description || undefined }));
  }

  onPick(value: unknown): void {
    const id = value as string | null;
    const template = this.all.find((candidate) => candidate.id === id);
    if (!template) return;
    if (this.hasContent) {
      this.pending = template;
      return;
    }
    this.start(template);
  }

  /** Whether the policy that was applied had values, which can be edited again. */
  get canEditValues(): boolean {
    return !!this.applied;
  }

  editValues(): void {
    if (!this.applied) return;
    this.askValues = this.applied.values;
    this.editedByHand = this.currentText.trim() !== this.applied.text.trim();
    this.asking = this.applied.template;
  }

  onValuesApplied(values: PlaceholderValues): void {
    const template = this.asking;
    this.asking = undefined;
    if (!template) return;
    // Renewed first: an id with a placeholder is kept, and then receives the value that was given
    const text = JSON.stringify(fillPlaceholders(renewPolicyIds(template.odrl), template.placeholders, values), null, 2);
    this.appliedId = template.id;
    this.applied = { template, values, text };
    this.picked.emit(text);
  }

  onValuesCancelled(): void {
    this.asking = undefined;
    this.select?.writeValue(this.appliedId || null);
  }

  /** A policy with values asks for them first; one without is copied as it is. */
  private start(template: PolicyTemplate): void {
    if (template.placeholders?.length) {
      this.askValues = {};
      this.editedByHand = false;
      this.asking = template;
    } else {
      this.copy(template);
    }
  }

  onReplaceResolved(confirmed: boolean): void {
    const template = this.pending;
    this.pending = undefined;
    if (confirmed && template) this.start(template);
    // The list shows the last one copied, and goes back to it when the user does not agree to replace
    else this.select?.writeValue(this.appliedId || null);
  }

  private copy(template: PolicyTemplate): void {
    this.appliedId = template.id;
    this.applied = undefined;
    this.picked.emit(JSON.stringify(renewPolicyIds(template.odrl), null, 2));
  }
}
