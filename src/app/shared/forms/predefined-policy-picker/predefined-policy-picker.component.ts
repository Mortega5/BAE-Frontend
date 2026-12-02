import { Component, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { PolicyTemplate, PolicyUse } from 'src/app/models/policy-template.model';
import { SelectOption } from 'src/app/models/formFields/form-field.model';
import { PolicyTemplateCatalog } from 'src/app/services/policy-template-catalog.service';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { SearchSelectComponent } from 'src/app/shared/search-select/search-select.component';
import { appliesTo, policiesFor, renewPolicyIds } from './predefined-policies';

/**
 * Loads a predefined ODRL policy into a policy field: a searchable list of the organisation's predefined policies. It COPIES: it tells the
 * field the text of the policy (`picked`, with its own id renewed: see `renewPolicyIds`) and the list only shows the last one copied, so changing or
 * removing the policy afterwards never touches what was copied (the tooltip says so). When the field already has text it asks before replacing it.
 * It is meant for the title's line of the field, so it is only the list: the width is the host's.
 *
 * A field that is for one use (`use`) is first offered the policies that name that use or none, and "Show all" adds the others: the user
 * decides what is valid where, so the rest is one click away. Without a use every policy is offered. Nothing is drawn when there are none.
 */
@Component({
  selector: 'app-predefined-policy-picker',
  standalone: true,
  imports: [TranslateModule, SearchSelectComponent, ConfirmModalComponent],
  template: `
    @if (all.length > 0) {
    <div data-cy="predefinedPolicyPicker" [attr.title]="'FORMS.ODRL_POLICY._predefined_copy_notice' | translate">
      <app-search-select #select [options]="options" placeholder="FORMS.ODRL_POLICY._predefined_placeholder"
        dataCy="predefinedPolicySelect" (selectionChange)="onPick($event)">
        @if (canToggle) {
        <label searchSelectFooter class="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-content-secondary">
          <input type="checkbox" data-cy="predefinedPolicyShowAll" [checked]="showAll" (change)="showAll = $any($event.target).checked"
            class="h-4 w-4 rounded border-line-input bg-surface-muted checked:bg-primary-100 focus:ring-primary-100" />
          <span>{{ 'FORMS.ODRL_POLICY._predefined_show_all' | translate }}</span>
          @if (!showAll) {
          <span class="text-content-muted">{{ 'FORMS.ODRL_POLICY._predefined_hidden' | translate: { count: hiddenCount } }}</span>
          }
        </label>
        }
      </app-search-select>
    </div>
    }

    <app-confirm-modal [visible]="!!pending" confirmVariant="primary" [title]="'FORMS.ODRL_POLICY._predefined_replace_title' | translate"
      [message]="'FORMS.ODRL_POLICY._predefined_replace_message' | translate: { name: pending?.name }"
      confirmLabel="FORMS.ODRL_POLICY._predefined_replace_confirm" (resolved)="onReplaceResolved($event)" />
  `,
})
export class PredefinedPolicyPickerComponent implements OnInit {
  /** What the field is for, or `true` when it is not for one use in particular (every policy is offered, with no "Show all"). */
  @Input() use: PolicyUse | true | undefined;
  /** Whether the field already has text, which would be replaced. */
  @Input() hasContent = false;
  /** The text of the policy that was chosen, to be written into the field. */
  @Output() picked = new EventEmitter<string>();

  @ViewChild('select') private select?: SearchSelectComponent;

  all: PolicyTemplate[] = [];
  showAll = false;
  /** The policy chosen while the field has text: it is only copied once the user agrees to replace it. */
  pending?: PolicyTemplate;
  /** The policy that the list shows: the last one copied. Only what was copied from, not a link. */
  private applied = '';

  constructor(private readonly catalog: PolicyTemplateCatalog, private readonly translate: TranslateService) {}

  async ngOnInit(): Promise<void> {
    this.all = await this.catalog.list();
  }

  private get usage(): PolicyUse | undefined {
    return typeof this.use === 'string' ? this.use : undefined;
  }

  /** What the list offers now. */
  get options(): SelectOption[] {
    return policiesFor(this.all, this.usage, this.showAll).map((template) => ({
      value: template.id,
      label: template.name,
      subtitle: this.subtitleOf(template),
    }));
  }

  /** How many policies are not offered until "Show all". */
  get hiddenCount(): number {
    return this.all.length - policiesFor(this.all, this.usage, false).length;
  }

  /** Whether "Show all" is worth drawing: the field is for one use and there is something it hides (or it is showing it). */
  get canToggle(): boolean {
    return this.usage !== undefined && (this.hiddenCount > 0 || this.showAll);
  }

  onPick(id: string | null): void {
    const template = this.all.find((candidate) => candidate.id === id);
    if (!template) return;
    if (this.hasContent) {
      this.pending = template;
      return;
    }
    this.copy(template);
  }

  onReplaceResolved(confirmed: boolean): void {
    const template = this.pending;
    this.pending = undefined;
    if (confirmed && template) this.copy(template);
    // The list shows the last one copied, and goes back to it when the user does not agree to replace
    else this.select?.writeValue(this.applied || null);
  }

  private copy(template: PolicyTemplate): void {
    this.applied = template.id;
    this.picked.emit(JSON.stringify(renewPolicyIds(template.policy), null, 2));
  }

  /** Shows where the policy applies, along with its description when it has one. */
  private subtitleOf(template: PolicyTemplate): string | undefined {
    const uses = template.appliesTo.length
      ? template.appliesTo.map((use) => this.translate.instant(`POLICY_TEMPLATES._use_${use}`)).join(', ')
      : this.translate.instant('POLICY_TEMPLATES._applies_to_all');
    return [uses, template.description].filter((part) => !!part).join(' · ') || undefined;
  }
}
