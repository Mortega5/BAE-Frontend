import { Component, EventEmitter, forwardRef, Input, OnChanges, Output, SimpleChanges, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PolicyPlaceholder, PolicyTemplate } from 'src/app/models/policy-template.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { PlaceholderValues } from './policy-placeholders';

/** The input a placeholder is asked with: a choice where it has `options`, otherwise what its type is. `name` is the label and `description` the help. */
export function fieldOfPlaceholder(placeholder: PolicyPlaceholder): FormField {
  const base = { name: placeholder.key, label: placeholder.name, ...(placeholder.description ? { hint: placeholder.description } : {}) };
  if (placeholder.options?.length) {
    return {
      ...base, type: 'select', required: true, searchable: true, showSearch: false, placeholder: 'FORMS.ODRL_POLICY._values_select',
      options: placeholder.options.map((option) => ({ value: option, label: option })),
    };
  }
  switch (placeholder.type) {
    case 'number': return { ...base, type: 'number', required: true, placeholder: 'FORMS.ODRL_POLICY._values_number' };
    case 'boolean': return { ...base, type: 'boolean', defaultValue: false };
    case 'xsd:date': return { ...base, type: 'date', required: true };
    default: return { ...base, type: 'string', required: true, placeholder: 'FORMS.ODRL_POLICY._values_text' };
  }
}

/**
 * Asks for the values a predefined policy has placeholders for, one input each (built with the dynamic form). "Apply" is not enabled until
 * every one is filled. It does not put anything in the field: it says the values (`applied`) or that it was left (`cancelled`).
 */
@Component({
    selector: 'app-policy-values-modal',
    // The dynamic form draws the policy field, whose picker uses this modal: the reference is resolved when the component is used
    imports: [TranslateModule, ModalComponent, ButtonComponent, forwardRef(() => DynamicFormComponent)],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    @if (template) {
    <app-modal [visible]="true" width="max-w-xl" (closed)="cancelled.emit()">
      <div class="flex items-start justify-between gap-3">
        <h3 class="text-lg font-bold text-content">{{ 'FORMS.ODRL_POLICY._values_title' | translate: { name: template.name } }}</h3>
        <app-button type="button" variant="ghost" size="sm" prefixIcon="xmark" (click)="cancelled.emit()">
          <span class="sr-only">{{ 'CARD._close' | translate }}</span>
        </app-button>
      </div>
      @if (editedByHand) {
      <p class="mt-2 text-sm text-warning" role="status" data-cy="policyValuesEdited">{{ 'FORMS.ODRL_POLICY._values_edited_warning' | translate }}</p>
      }
      <div class="mt-4" data-cy="policyValuesForm">
        <app-dynamic-form [fields]="fields" [formGroup]="form" [columns]="1" />
      </div>
      <div appCardFooter class="flex w-full justify-end gap-3">
        <app-button type="button" variant="neutral" size="sm" (click)="cancelled.emit()">{{ 'FORMS.ODRL_POLICY._values_cancel' | translate }}</app-button>
        <app-button type="button" variant="primary" size="sm" dataCy="policyValuesApply" [disabled]="form.invalid" (click)="apply()">
          {{ 'FORMS.ODRL_POLICY._values_apply' | translate }}
        </app-button>
      </div>
    </app-modal>
    }
  `
})
export class PolicyValuesModalComponent implements OnChanges {
  /** The policy whose values are asked; the modal is open while there is one. */
  @Input() template?: PolicyTemplate;
  /** What was given before, to start from it (editing what was applied). */
  @Input() values: PlaceholderValues = {};
  /** Whether the text of the field was changed by hand since it was produced: applying will replace those changes. */
  @Input() editedByHand = false;
  @Output() applied = new EventEmitter<PlaceholderValues>();
  @Output() cancelled = new EventEmitter<void>();

  fields: FormField[] = [];
  form: FormGroup = new FormGroup({});

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['template'] || !this.template) return;
    this.fields = this.template.placeholders.map(fieldOfPlaceholder);
    this.form = buildFormGroup(this.fields);
    const known = Object.fromEntries(Object.entries(this.values).filter(([key]) => key in this.form.controls));
    this.form.patchValue(known);
  }

  apply(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.applied.emit(this.form.getRawValue() as PlaceholderValues);
  }
}
