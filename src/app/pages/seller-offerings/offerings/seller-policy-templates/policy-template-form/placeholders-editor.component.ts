import { AfterViewInit, Component, Input, OnChanges, OnDestroy, SimpleChanges, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { RevealComponent } from 'src/app/shared/animations/reveal.component';
import { PLACEHOLDER_KEY, PLACEHOLDER_TYPES, PlaceholderType, PolicyPlaceholder } from 'src/app/models/policy-template.model';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { placeholderMismatches, tokensOf, valueFitsType } from 'src/app/shared/forms/predefined-policy-picker/policy-placeholders';

/** The options of a placeholder that cannot be a value of its type (a number that is not one, a date that is not `YYYY-MM-DD`…). */
export const badOptionsOf = (placeholder: PolicyPlaceholder): string[] =>
  (placeholder.options ?? []).filter((option) => !valueFitsType(placeholder.type, option));

/** The error of the control that holds the placeholders: a token that is not a valid key, or a placeholder with no name. */
export const placeholdersValidator = (policyText: () => string) => (control: AbstractControl): ValidationErrors | null => {
  const list = (control.value ?? []) as PolicyPlaceholder[];
  if (placeholderMismatches(policyText(), list).some((one) => one.problem === 'invalid')) return { invalidKey: true };
  if (list.some((one) => !one.name?.trim())) return { blankName: true };
  return list.some((one) => badOptionsOf(one).length > 0) ? { badOption: true } : null;
};

interface Row {
  key: string;
  /** The field of the allowed values it shows now: it follows its type, and a yes/no has none. */
  optionsFields: FormField[];
  /** The type the fields were made for. */
  type: string;
  /** The options that do not fit the type chosen, for the message. */
  badOptions: string[];
  /** Open by default; closing a row only hides it, its values are still there (and still checked). */
  open: boolean;
  group: FormGroup;
  subscription: Subscription;
}

const baseFields = (): FormField[] => [
  { type: 'string', name: 'name', label: 'POLICY_TEMPLATES._ph_name', required: true, maxLength: 100, colSpan: 4, dataCy: 'placeholderName' },
  {
    type: 'select', name: 'type', label: 'POLICY_TEMPLATES._ph_type', defaultValue: 'string', required: true, colSpan: 1, dataCy: 'placeholderType',
    options: PLACEHOLDER_TYPES.map((type) => ({ value: type, label: `POLICY_TEMPLATES._ph_type_${type.replace(':', '_')}` })),
  },
  { type: 'string', name: 'description', label: 'POLICY_TEMPLATES._ph_description', maxLength: 500, colSpan: 5, dataCy: 'placeholderDescription' },
];

/** The input of the allowed values follows the type: numbers and dates are typed as such, and a yes/no has nothing to choose from. */
const optionsField = (type: string): FormField | undefined => {
  if (type === 'boolean') return undefined;
  return {
    type: 'multiValueString', name: 'options', label: 'POLICY_TEMPLATES._ph_options', hint: 'POLICY_TEMPLATES._ph_options_hint', defaultValue: [],
    addLabel: 'POLICY_TEMPLATES._ph_options_add', maxLength: 200, colSpan: 5, dataCy: 'placeholderOptions',
    inputType: type === 'number' ? 'number' : type === 'xsd:date' ? 'date' : 'text',
  };
};

/** The field of the allowed values apart from the others: it comes and goes with the type (a yes/no has none), and it is animated when it does. */
const optionsFieldsOf = (type: string): FormField[] => {
  const field = optionsField(type);
  return field ? [field] : [];
};

/**
 * Describes the values a predefined policy asks for. The placeholders are not typed in: they are the `{{KEY}}` tokens of the policy text (`odrlText`),
 * one row for each, so a placeholder with no token or a token with no placeholder cannot happen here. The rows the seller filled in are kept while
 * the text changes and a row goes when its token does. Its result is the list in `control` (what the form sends).
 */
@Component({
    selector: 'app-placeholders-editor',
    imports: [TranslatePipe, DynamicFormComponent, RevealComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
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
              @if (row.optionsFields.length > 0) {
              <!-- The space above is inside the animated block (it is the gap of the form above), so it grows with it instead of jumping -->
              <app-reveal [animate.enter]="animationsOn ? 'anim-reveal-in' : ''" [animate.leave]="animationsOn ? 'anim-reveal-out' : ''">
                <div class="pt-4"><app-dynamic-form [fields]="row.optionsFields" [formGroup]="row.group" [columns]="5" /></div>
              </app-reveal>
              }
              @if (row.badOptions.length > 0) {
              <p class="mt-2 text-sm text-danger" role="alert" data-cy="placeholderBadOptions">{{ 'POLICY_TEMPLATES._ph_bad_options' | translate: { type: (typeLabel(row.group.get('type')?.value) | translate), values: row.badOptions.join(', ') } }}</p>
              }
            </div>
          </div>
        </div>
      </div>
      } @empty {
      <p class="text-sm text-content-muted" data-cy="placeholdersEmpty">{{ 'POLICY_TEMPLATES._ph_empty' | translate: { example: example } }}</p>
      }
    </section>
  `
})
export class PlaceholdersEditorComponent implements OnChanges, AfterViewInit, OnDestroy {
  /** Holds the list of placeholders (`PolicyPlaceholder[]`); the policy text is read from `odrlText`. */
  @Input({ required: true }) control!: AbstractControl;
  @Input() odrlText = '';

  /** What a marker looks like, given to the texts as a value: written in them it would be taken as one of theirs. */
  readonly example = '{{' + 'KEY' + '}}';
  /** Every field a row can have, to build its form group (the row then shows the ones its type has). */
  readonly fields = baseFields();
  /** The fields the group is made from: the base ones and the allowed values. */
  private readonly allFields = [...baseFields(), ...optionsFieldsOf('string')];
  /** The animations are off until the first view is there, so the rows of a template that was loaded do not all open one by one. */
  animationsOn = false;

  typeLabel(type: string): string {
    return `POLICY_TEMPLATES._ph_type_${String(type).replace(':', '_')}`;
  }

  marker(key: string): string {
    return '{{' + key + '}}';
  }

  private readonly cdr = inject(ChangeDetectorRef);
  rows: Row[] = [];
  private statusSubscription?: Subscription;
  invalidKeys: string[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['control']) {
      // The page disables the whole form when the template cannot be changed (one of the platform): the rows follow it
      this.statusSubscription?.unsubscribe();
      this.statusSubscription = this.control.statusChanges.subscribe(() => this.followDisabled());
    }
    if (changes['odrlText'] || changes['control']) this.sync();
  }

  ngAfterViewInit(): void {
    // After the first pass: from then on a block that comes or goes animates
    setTimeout(() => {
      this.animationsOn = true;
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.statusSubscription?.unsubscribe();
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

  /** The rows can be changed only while what holds them can. */
  private followDisabled(): void {
    for (const { group } of this.rows) {
      if (this.control.disabled && group.enabled) group.disable({ emitEvent: false });
      else if (this.control.enabled && group.disabled) group.enable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  private makeRow(key: string, definition?: PolicyPlaceholder): Row {
    const group = buildFormGroup(this.allFields);
    group.patchValue(
      { name: definition?.name ?? key, type: definition?.type ?? 'string', description: definition?.description ?? '', options: definition?.options ?? [] },
      { emitEvent: false }
    );
    const row: Row = { key, open: true, badOptions: [], group, optionsFields: [], type: '', subscription: new Subscription() };
    if (this.control.disabled) group.disable({ emitEvent: false });
    row.type = group.get('type')?.value ?? 'string';
    row.optionsFields = optionsFieldsOf(row.type);
    row.subscription = group.valueChanges.subscribe(() => {
      this.followType(row);
      this.control.markAsDirty();
      this.publish();
    });
    return row;
  }

  /** When the type changes the allowed values change with it: those that are not of the new type go, and a yes/no keeps none. */
  private followType(row: Row): void {
    const type: string = row.group.get('type')?.value ?? 'string';
    if (type === row.type) return;
    row.type = type;
    row.optionsFields = optionsFieldsOf(type);
    const kept = ((row.group.get('options')?.value ?? []) as string[]).filter((option) => type !== 'boolean' && valueFitsType(type as PlaceholderType, option));
    row.group.get('options')?.setValue(kept, { emitEvent: false });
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
    this.rows.forEach((row, index) => (row.badOptions = badOptionsOf(list[index]!)));
    this.control.setValue(list);
    this.cdr.markForCheck();
  }
}
