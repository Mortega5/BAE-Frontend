import { Component, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PLACEHOLDER_KEY, PLACEHOLDER_TYPES, PolicyPlaceholder } from 'src/app/models/policy-template.model';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { placeholderMismatches, tokensOf } from 'src/app/shared/forms/predefined-policy-picker/policy-placeholders';

/** The error of the control that holds the placeholders: a token that is not a valid key, or a placeholder with no name. */
export const placeholdersValidator = (policyText: () => string) => (control: AbstractControl): ValidationErrors | null => {
  const list = (control.value ?? []) as PolicyPlaceholder[];
  if (placeholderMismatches(policyText(), list).some((one) => one.problem === 'invalid')) return { invalidKey: true };
  return list.some((one) => !one.name?.trim()) ? { blankName: true } : null;
};

interface Row {
  key: string;
  /** Open by default; closing a row only hides it, its values are still there (and still checked). */
  open: boolean;
  group: FormGroup;
  subscription: Subscription;
}

const fieldsOf = (): FormField[] => [
  { type: 'string', name: 'name', label: 'POLICY_TEMPLATES._ph_name', required: true, maxLength: 100, colSpan: 4, dataCy: 'placeholderName' },
  {
    type: 'select', name: 'type', label: 'POLICY_TEMPLATES._ph_type', defaultValue: 'string', required: true, colSpan: 1, dataCy: 'placeholderType',
    options: PLACEHOLDER_TYPES.map((type) => ({ value: type, label: `POLICY_TEMPLATES._ph_type_${type.replace(':', '_')}` })),
  },
  { type: 'string', name: 'description', label: 'POLICY_TEMPLATES._ph_description', maxLength: 500, colSpan: 5, dataCy: 'placeholderDescription' },
  {
    type: 'multiValueString', name: 'options', label: 'POLICY_TEMPLATES._ph_options', hint: 'POLICY_TEMPLATES._ph_options_hint', defaultValue: [],
    addLabel: 'POLICY_TEMPLATES._ph_options_add', maxLength: 200, colSpan: 5, dataCy: 'placeholderOptions',
  },
];

/**
 * Describes the values a predefined policy asks for. The placeholders are not typed in: they are the `{{KEY}}` tokens of the policy text (`odrlText`),
 * one row for each, so a placeholder with no token or a token with no placeholder cannot happen here. The rows the seller filled in are kept while
 * the text changes and a row goes when its token does. Its result is the list in `control` (what the form sends).
 */
@Component({
  selector: 'app-placeholders-editor',
  standalone: true,
  imports: [TranslateModule, DynamicFormComponent],
  template: `
    <section class="flex flex-col gap-3" data-cy="placeholdersEditor">
      <div>
        <h3 class="text-sm font-medium text-content">{{ 'POLICY_TEMPLATES._ph_title' | translate }}</h3>
        <p class="text-xs text-content-muted">{{ 'POLICY_TEMPLATES._ph_hint' | translate: { example: example } }}</p>
      </div>
      @for (bad of invalidKeys; track bad) {
      <p class="text-sm text-danger" role="alert" data-cy="placeholderInvalid">{{ 'POLICY_TEMPLATES._ph_invalid_key' | translate: { key: bad } }}</p>
      }
      @for (row of rows; track row.key) {
      <div class="rounded-xl border border-line bg-surface" [attr.data-cy]="'placeholder-' + row.key">
        <h4>
          <button type="button" (click)="row.open = !row.open" [attr.data-cy]="'placeholderToggle-' + row.key" [attr.aria-expanded]="row.open"
            [attr.aria-controls]="'placeholder-body-' + row.key" class="flex w-full items-center justify-between gap-3 p-4 text-left">
            <span class="flex min-w-0 items-baseline gap-3">
              <code class="shrink-0 text-sm text-primary-100 dark:text-primary-50">{{ marker(row.key) }}</code>
              <span class="truncate text-sm text-content-muted">{{ row.group.get('name')?.value }}</span>
            </span>
            <svg class="h-4 w-4 shrink-0 text-primary-100 transition-transform duration-500 ease-out dark:text-primary-50"
              [style.transform]="row.open ? 'rotateX(180deg)' : 'rotateX(0deg)'" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24"
              height="24" fill="none" viewBox="0 0 24 24">
              <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m19 9-7 7-7-7" />
            </svg>
          </button>
        </h4>
        <div [id]="'placeholder-body-' + row.key" class="grid transition-[grid-template-rows] duration-300 ease-out"
          [style.grid-template-rows]="row.open ? '1fr' : '0fr'">
          <div class="overflow-hidden">
            <div class="p-4 pt-0">
              <app-dynamic-form [fields]="fields" [formGroup]="row.group" [columns]="5" />
            </div>
          </div>
        </div>
      </div>
      } @empty {
      <p class="text-sm text-content-muted" data-cy="placeholdersEmpty">{{ 'POLICY_TEMPLATES._ph_empty' | translate: { example: example } }}</p>
      }
    </section>
  `,
})
export class PlaceholdersEditorComponent implements OnChanges, OnDestroy {
  /** Holds the list of placeholders (`PolicyPlaceholder[]`); the policy text is read from `odrlText`. */
  @Input({ required: true }) control!: AbstractControl;
  @Input() odrlText = '';

  /** What a marker looks like, given to the texts as a value: written in them it would be taken as one of theirs. */
  readonly example = '{{' + 'KEY' + '}}';
  readonly fields = fieldsOf();

  marker(key: string): string {
    return '{{' + key + '}}';
  }

  rows: Row[] = [];
  invalidKeys: string[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['odrlText'] || changes['control']) this.sync();
  }

  ngOnDestroy(): void {
    this.rows.forEach((row) => row.subscription.unsubscribe());
  }

  private sync(): void {
    const tokens = tokensOf(this.odrlText);
    this.invalidKeys = tokens.filter((token) => !PLACEHOLDER_KEY.test(token));
    const known = new Map(((this.control.value ?? []) as PolicyPlaceholder[]).map((one) => [one.key, one]));
    const valid = tokens.filter((token) => !this.invalidKeys.includes(token));
    const kept = new Map(this.rows.map((row) => [row.key, row]));

    for (const [key, row] of kept) if (!valid.includes(key)) row.subscription.unsubscribe();
    this.rows = valid.map((key) => kept.get(key) ?? this.makeRow(key, known.get(key)));
    // After the check of this pass: the form that holds the control has already shown its state
    Promise.resolve().then(() => this.publish());
  }

  private makeRow(key: string, definition?: PolicyPlaceholder): Row {
    const group = buildFormGroup(this.fields);
    group.patchValue(
      { name: definition?.name ?? key, type: definition?.type ?? 'string', description: definition?.description ?? '', options: definition?.options ?? [] },
      { emitEvent: false }
    );
    return { key, open: true, group, subscription: group.valueChanges.subscribe(() => { this.control.markAsDirty(); this.publish(); }) };
  }

  private publish(): void {
    const list: PolicyPlaceholder[] = this.rows.map(({ key, group }) => {
      const value = group.getRawValue();
      const description = String(value['description'] ?? '').trim();
      const options = ((value['options'] ?? []) as string[]).map((option) => option.trim()).filter((option) => option !== '');
      return {
        key,
        name: String(value['name'] ?? '').trim(),
        type: value['type'] ?? 'string',
        ...(description ? { description } : {}),
        ...(options.length ? { options } : {}),
      };
    });
    this.control.setValue(list);
  }
}
