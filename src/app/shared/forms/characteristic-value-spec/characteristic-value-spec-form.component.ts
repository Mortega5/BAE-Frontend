import { Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { environment } from 'src/environments/environment';
import { CredentialConfigFieldsComponent } from '../credential-config-fields/credential-config-fields.component';
import { CredentialConfigPickerComponent } from '../credential-config-picker/credential-config-picker.component';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';

export type CharValueType = 'string' | 'number' | 'range' | 'boolean' | 'object' | 'credentialsConfiguration' | 'authorizationPolicy';

/** Value types whose data is JSON-shaped and edited with the same code-editor field as 'object'. */
export const JSON_VALUE_TYPES: CharValueType[] = ['object', 'credentialsConfiguration', 'authorizationPolicy'];

@Component({
    selector: 'app-characteristic-value-spec-form',
    templateUrl: './characteristic-value-spec-form.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [DynamicFormComponent, CredentialConfigFieldsComponent, CredentialConfigPickerComponent, TranslateModule]
})
export class CharacteristicValueSpecFormComponent implements OnInit {
  @Input() valueType!: CharValueType;
  @Input() form!: FormGroup;
  @Input() readonly: boolean = false;
  /** Whether the owning characteristic is configurable — when it is, its value gets
   * filled in downstream, so the value field(s) below aren't mandatory here either.
   * Purely cosmetic (the "*" marker): the actual required-ness lives on `form`'s own
   * validators, set by the caller. */
  @Input() configurable: boolean = false;

  /** The advanced section is always closed to begin with, even when there is a configuration to show: the forms that sell something (an API, a dataset) keep it so. */
  @Input() startClosed = false;
  /** The advanced section of a credentials configuration: closed, unless the characteristic already has a configuration to show (and `startClosed` is not set). */
  advancedOpen = false;

  ngOnInit(): void {
    const value = this.form?.get('value')?.value;
    this.advancedOpen = !this.startClosed && typeof value === 'string' && value.trim() !== '';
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
          { type: 'odrlPolicy', name: 'value', label: 'CHAR_SPEC._value', required: valueRequired, readonly: ro, colSpan: 3, predefined: 'authorization', dataCy: 'charOdrlPolicyValue' }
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
