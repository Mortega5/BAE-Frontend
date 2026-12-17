import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { environment } from 'src/environments/environment';
import { CredentialConfigFieldsComponent } from '../credential-config-fields/credential-config-fields.component';
import { CredentialConfigPickerComponent } from '../credential-config-picker/credential-config-picker.component';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';

export type CharValueType = 'string' | 'number' | 'range' | 'boolean' | 'object' | 'credentialsConfiguration' | 'authorizationPolicy';

/** Value types whose data is JSON-shaped and edited with the same code-editor field as 'object'. */
export const JSON_VALUE_TYPES: CharValueType[] = ['object', 'credentialsConfiguration', 'authorizationPolicy'];

@Component({
  selector: 'app-characteristic-value-spec-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './characteristic-value-spec-form.component.html',
  imports: [DynamicFormComponent, CredentialConfigFieldsComponent, CredentialConfigPickerComponent, TranslatePipe, ButtonComponent, ModalComponent],
})
export class CharacteristicValueSpecFormComponent {
  @Input() valueType!: CharValueType;
  @Input() form!: FormGroup;
  @Input() readonly = false;
  /** Whether the owning characteristic is configurable — when it is, its value gets
   * filled in downstream, so the value field(s) below aren't mandatory here either.
   * Purely cosmetic (the "*" marker): the actual required-ness lives on `form`'s own
   * validators, set by the caller. */
  @Input() configurable = false;

  /** The modal that edits a credentials configuration. */
  modalOpen = false;
  /** What the configuration was when the modal opened: what it goes back to when the edit is not accepted. */
  private before = '';

  /** What the line of a credentials configuration says of it: none when it is empty; the type and how many claims it asks for when it is JSON. */
  get summary(): { type: string; claims: number; readable: boolean } | undefined {
    const text = String(this.form?.get('value')?.value ?? '').trim();
    if (!text) return undefined;
    try {
      const config = JSON.parse(text);
      const claims = Array.isArray(config?.claims) ? config.claims.length : 0;
      return { type: typeof config?.credentialsType === 'string' ? config.credentialsType : '', claims, readable: true };
    } catch {
      return { type: '', claims: 0, readable: false };
    }
  }

  open(): void {
    this.before = String(this.form.controls['value'].value ?? '');
    this.modalOpen = true;
  }

  accept(): void {
    this.modalOpen = false;
  }

  /** Closing without accepting leaves the configuration as it was. */
  cancel(): void {
    if (!this.readonly && this.form.controls['value'].value !== this.before) this.form.controls['value'].setValue(this.before);
    this.modalOpen = false;
  }

  clear(): void {
    this.form.controls['value'].setValue('');
    this.form.controls['value'].markAsDirty();
  }

  /** A credential configuration can be filled from a template of the organisation (a copy), while the feature is on. */
  get showTemplatePicker(): boolean {
    return environment.CREDENTIAL_TEMPLATES_ENABLED && !this.readonly && this.valueType === 'credentialsConfiguration';
  }

  get fields(): FormField[] {
    const ro = this.readonly;
    const valueRequired = !this.configurable;
    switch (this.valueType) {
      case 'string':
        return [
          { type: 'string', name: 'value', label: 'CHAR_SPEC._value', required: valueRequired, readonly: ro, dataCy: 'charStringValue', placeholder: 'CHAR_SPEC._value_placeholder' }
        ];
      case 'number':
        return [
          { type: 'number', name: 'value', label: 'CHAR_SPEC._value', required: valueRequired, readonly: ro, colSpan: 2, dataCy: 'charNumberValue', placeholder: 'CHAR_SPEC._value_placeholder' },
          { type: 'string', name: 'unitOfMeasure', label: 'CHAR_SPEC._unit', required: valueRequired, readonly: ro, colSpan: 1, dataCy: 'charNumberUnit', placeholder: 'CHAR_SPEC._unit_placeholder' }
        ];
      case 'range':
        return [
          { type: 'number', name: 'valueFrom', label: 'CHAR_SPEC._value_from', required: valueRequired, readonly: ro, colSpan: 1, dataCy: 'charRangeFrom', placeholder: 'CHAR_SPEC._value_from_placeholder' },
          { type: 'number', name: 'valueTo', label: 'CHAR_SPEC._value_to', required: valueRequired, readonly: ro, colSpan: 1, dataCy: 'charRangeTo', placeholder: 'CHAR_SPEC._value_to_placeholder' },
          { type: 'string', name: 'unitOfMeasure', label: 'CHAR_SPEC._unit', required: true, readonly: ro, colSpan: 1, dataCy: 'charRangeUnit', placeholder: 'CHAR_SPEC._unit_placeholder' }
        ];
      case 'authorizationPolicy':
        return [
          { type: 'odrlPolicy', name: 'value', label: 'CHAR_SPEC._value', required: valueRequired, readonly: ro, colSpan: 3, predefined: true, dataCy: 'charOdrlPolicyValue' }
        ];
      default:
        if (JSON_VALUE_TYPES.includes(this.valueType)) {
          return [
            { type: 'code', name: 'value', label: 'CHAR_SPEC._value', language: 'json', formatOnPaste: true, formatButton: true, required: valueRequired, readonly: ro, colSpan: 3, minHeight: '140px', lineNumbers: false, placeholder: '{"key": "value"}' }
          ];
        }
        return [];
    }
  }
}
