import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { faXmark } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { Subject, merge } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { CREDENTIALS_SCHEMA_LOCATION } from 'src/app/models/product-characteristics';
import { FormField } from 'src/app/models/formFields/form-field.model';
import type { CharacteristicValueSpecification } from 'src/app/models/tmf/product-catalog';
import { TableColumn } from 'src/app/models/table-column.model';
import { jsonValidator, noWhitespaceValidator } from 'src/app/validators/validators';
import { CharacteristicValueSpecFormComponent, CharValueType, JSON_VALUE_TYPES } from '../characteristic-value-spec/characteristic-value-spec-form.component';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';
import { TableInputComponent } from '../table-input/table-input.component';
import { ButtonComponent } from '../../button/button.component';
import { TruncateValuePipe } from '../../pipes/truncate-value.pipe';


export interface CharacteristicFormValue {
  name: string;
  description: string;
  configurable: boolean;
  valueType: CharValueType;
  values: CharacteristicValueSpecification[];
  /** `@schemaLocation` for value types backed by a fixed JSON schema (e.g. dataspace config
   * types). Computed automatically from `valueType`; consumers just pass it through. */
  schemaLocation?: string;
}

const ALL_BASE_TYPE_OPTIONS = [
  { value: 'string', label: 'CHAR_SPEC._type_string' },
  { value: 'number', label: 'CHAR_SPEC._type_number' },
  { value: 'range', label: 'CHAR_SPEC._type_range' },
  { value: 'boolean', label: 'CHAR_SPEC._type_boolean' },
  { value: 'object', label: 'CHAR_SPEC._type_object' },
];

const EXTRA_VALUE_TYPE_OPTIONS = [
  { value: 'credentialsConfiguration', label: 'CHAR_SPEC._type_credentials_configuration' },
  { value: 'authorizationPolicy', label: 'CHAR_SPEC._type_authorization_policy' },
];

/** Value types edited as a single JSON blob via the code editor (like 'object'), capped at
 * exactly one saved value since they represent one fixed config, not a set of alternatives. */
const SINGLE_VALUE_JSON_TYPES: CharValueType[] = ['credentialsConfiguration', 'authorizationPolicy'];

/** Value types capped at exactly one saved value, full stop — no add/list flow, edited in
 * place. Includes the JSON types above plus 'range': the logic-proxy's own validation
 * (tmfUtils.validateCharacteristics) rejects any characteristic whose values include a
 * valueFrom/valueTo pair when there's more than one value, so letting the UI "add" a second
 * range was always going to 422 on save — a single band is the only shape the backend accepts. */
const SINGLE_VALUE_TYPES: CharValueType[] = [...SINGLE_VALUE_JSON_TYPES, 'range'];

const SCHEMA_LOCATIONS: Partial<Record<CharValueType, string>> = {
  credentialsConfiguration: CREDENTIALS_SCHEMA_LOCATION,
  authorizationPolicy: 'https://raw.githubusercontent.com/FIWARE/contract-management/refs/heads/policy-support/schemas/odrl/policyCharacteristic.json',
};

@Component({
    selector: 'app-specification-characteristic-form',
    templateUrl: './specification-characteristic-form.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormsModule, ReactiveFormsModule, TranslatePipe, DynamicFormComponent, CharacteristicValueSpecFormComponent, TableInputComponent, ButtonComponent]
})
export class SpecificationCharacteristicFormComponent implements OnInit, OnChanges, OnDestroy {

  @Input() editingKey: unknown = null;
  /** True while the parent's modal/drawer hosting this form is visible. Needed
   * alongside editingKey: creating a new characteristic twice in a row (save, then
   * "add new" again) keeps editingKey at null both times, so Angular never reports
   * it as changed - watching this transitioning to true instead catches that reopen
   * and resets the form to blank rather than leaving the previous entry's data. */
  @Input() isOpen = false;
  @Input() initialName = '';
  @Input() initialDescription = '';
  @Input() initialConfigurable = false;
  /** When set, the characteristic is configurable or not by where it is edited, so the form does not ask and always writes this. */
  @Input() lockedConfigurable?: boolean;
  @Input() initialValueType: CharValueType = 'string';
  @Input() initialValues: CharacteristicValueSpecification[] = [];
  @Input() readonly = false;
  @Input() supportedTypes: CharValueType[] = [];
  @Input() maxObjectChars = 80
  @Output() formChange = new EventEmitter<CharacteristicFormValue>();

  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();
  private valueFormDestroy$ = new Subject<void>();

  headerForm = new FormGroup({
    name: new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100), noWhitespaceValidator] }),
    description: new FormControl<string>('', { nonNullable: true }),
    configurable: new FormControl<boolean>(false, { nonNullable: true }),
    valueType: new FormControl<CharValueType>('string', { nonNullable: true })
  });

  valueForm: FormGroup = this.buildValueForm();
  savedValues: CharacteristicValueSpecification[] = [];

  private get valueTypeOptions() {
    if (!this.supportedTypes.length) return ALL_BASE_TYPE_OPTIONS;
    const options = [...ALL_BASE_TYPE_OPTIONS, ...EXTRA_VALUE_TYPE_OPTIONS];
    return options.filter(o => this.supportedTypes.includes(o.value as CharValueType));
  }

  get headerFields(): FormField[] {
    const ro = this.readonly;
    const fields: FormField[] = [
      { type: 'string', name: 'name', label: 'CHAR_SPEC._char_name', required: true, maxLength: 100, colSpan: 1, readonly: ro, dataCy: 'charName', placeholder: this.lockedConfigurable === false ? 'CHAR_SPEC._metadata_name_placeholder' : 'CHAR_SPEC._char_name_placeholder' },
      { type: 'select', name: 'valueType', label: 'CHAR_SPEC._value_type', options: this.valueTypeOptions, readonly: ro, colSpan: 1, dataCy: 'charType' },
      { type: 'textarea', name: 'description', label: 'CHAR_SPEC._description', readonly: ro, colSpan: 2, dataCy: 'charDescription', placeholder: 'CHAR_SPEC._description_placeholder' },
    ];
    if (this.lockedConfigurable === undefined) {
      fields.push({ type: 'boolean', name: 'configurable', label: 'CHAR_SPEC._make_optional', readonly: ro, colSpan: 2 });
    }
    return fields;
  }

  get valueType(): CharValueType {
    return this.headerForm.get('valueType')!.value;
  }

  get isConfigurable(): boolean {
    return this.headerForm.get('configurable')!.value;
  }

  get canAdd(): boolean {
    return this.valueForm.valid;
  }

  /** Types capped at exactly one saved value (a fixed JSON config, or a range — see
   * SINGLE_VALUE_TYPES) rather than a set of alternatives — no "pick a default" concept. */
  get isSingleValueType(): boolean {
    return SINGLE_VALUE_TYPES.includes(this.valueType);
  }

  private readonly truncateValuePipe = new TruncateValuePipe();

  /** Metadata is fixed (not configurable) by where it is edited: its values are all kept, so none of them is picked as the default. */
  get isMetadata(): boolean {
    return this.lockedConfigurable === false;
  }

  get defaultValue(): CharacteristicValueSpecification | null {
    return this.savedValues.find(v => v.isDefault) ?? null;
  }

  /** table-input emits null when its radio is clicked while already selected; ignore that instead of clearing the default. */
  onDefaultChange(value: CharacteristicValueSpecification | null): void {
    if (!value) return;
    const index = this.savedValues.indexOf(value);
    if (index !== -1) this.setDefault(index);
  }

  get columns(): TableColumn<CharacteristicValueSpecification>[] {
    const valueColumns: TableColumn<CharacteristicValueSpecification>[] = (() => {
      switch (this.valueType) {
        case 'string':
          return [{ header: 'CHAR_SPEC._value', getValue: (v: CharacteristicValueSpecification) => v.value, cellClass: () => 'break-all' }];
        case 'number':
          return [
            { header: 'CHAR_SPEC._value', getValue: (v: CharacteristicValueSpecification) => v.value, cellClass: () => 'break-all' },
            { header: 'CHAR_SPEC._unit', getValue: (v: CharacteristicValueSpecification) => v.unitOfMeasure },
          ];
        case 'range':
          return [
            { header: 'CHAR_SPEC._value_from', getValue: (v: CharacteristicValueSpecification) => v.valueFrom },
            { header: 'CHAR_SPEC._value_to', getValue: (v: CharacteristicValueSpecification) => v.valueTo },
            { header: 'CHAR_SPEC._unit', getValue: (v: CharacteristicValueSpecification) => v.unitOfMeasure },
          ];
        case 'boolean':
          return [{ header: 'CHAR_SPEC._value', getValue: (v: CharacteristicValueSpecification) => v.value ? 'CHAR_SPEC._true' : 'CHAR_SPEC._false' }];
        default:
          if (JSON_VALUE_TYPES.includes(this.valueType)) {
            return [{
              header: 'CHAR_SPEC._value', getValue: (v: CharacteristicValueSpecification) => this.truncateValuePipe.transform(v.value),
              cellClass: () => 'font-mono text-xs break-all',
            }];
          }
          return [];
      }
    })();

    const cols: TableColumn<CharacteristicValueSpecification>[] = [...valueColumns];
    if (!this.readonly && this.valueType !== 'boolean') {
      cols.push({
        header: '', type: 'actions', width: 'w-24',
        actions: [{
          icon: faXmark, tooltip: '_delete', dataCy: 'removeCharValue',
          buttonClass: '!w-7 !h-7 bg-red-500 hover:bg-red-600 focus:ring-red-300',
          onClick: (v: CharacteristicValueSpecification) => this.removeValue(this.savedValues.indexOf(v)),
        }],
      });
    }
    return cols;
  }

  ngOnChanges(changes: SimpleChanges): void {
    // A parent editing a *different* characteristic while this form is already open
    // (showCreateChar staying true) rebinds these inputs without recreating this
    // component, so ngOnInit alone would never pick up the new values. Watching
    // editingId specifically (instead of the initial* values) avoids re-applying
    // — and clobbering in-progress edits — every time an unrelated change-detection
    // pass happens to produce a new array/object reference for those bindings.
    //
    // editingKey alone misses one case: creating a new characteristic, saving it,
    // then opening "add new" again - editingKey is null both times, so Angular never
    // reports it as changed. isOpen transitioning to true catches that reopen too.
    if (changes['editingKey'] || (changes['isOpen'] && this.isOpen)) {
      this.applyInitialValue();
    }
  }

  ngOnInit(): void {
    this.headerForm.get('valueType')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.savedValues = this.valueType === 'boolean' ? this.defaultBooleanValues() : [];
        this.setValueForm(this.buildValueForm());
        this.emitFormChange();
      });

    this.headerForm.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.emitFormChange());

    // A value is only mandatory when the characteristic itself is fixed (not
    // configurable) — toggling it updates the existing controls in place instead
    // of rebuilding valueForm, which would wipe out whatever the user already typed.
    this.headerForm.get('configurable')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.updateValueRequiredValidators());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.valueFormDestroy$.complete();
  }

  private applyInitialValue(): void {
    // When adding a new characteristic (not editing an existing one), default to the first
    // of the offered types instead of initialValueType's own fallback — the caller's fallback
    // may not even be a valid option for this consumer's supportedTypes (e.g. dataspace config
    // characteristics don't support 'string').
    const defaultValueType = this.editingKey == null && this.supportedTypes.length
      ? this.supportedTypes[0]
      : this.initialValueType;
    this.headerForm.patchValue({
      name: this.initialName,
      description: this.initialDescription,
      configurable: this.lockedConfigurable ?? this.initialConfigurable,
      valueType: defaultValueType,
    }, { emitEvent: false });
    this.setValueForm(this.buildValueForm());
    this.savedValues = this.initialValues.length > 0
      ? [...this.initialValues]
      : this.valueType === 'boolean' ? this.defaultBooleanValues() : [];

    // Single-value types have no add/list flow — the existing value (if any) loads
    // straight into the editor so editing it in place is what updates it.
    if (this.isSingleValueType && this.savedValues.length > 0) {
      const patch = JSON_VALUE_TYPES.includes(this.valueType)
        ? { value: JSON.stringify(this.savedValues[0].value, null, 2) }
        : this.savedValues[0];
      this.valueForm.patchValue(patch, { emitEvent: false });
    }

    // Emit right away so a consumer pre-filling this form via initialName/initialValues/etc.
    // (edit mode) doesn't have to wait for a user edit before its "save" button enables.
    this.emitFormChange();
  }

  addValue(): void {
    if (!this.canAdd) return;
    const raw = { ...this.valueForm.value, isDefault: this.savedValues.length === 0 };
    const newValue: CharacteristicValueSpecification = JSON_VALUE_TYPES.includes(this.valueType)
      ? { ...raw, value: JSON.parse(raw.value) }
      : raw;
    this.savedValues = [...this.savedValues, newValue];
    this.setValueForm(this.buildValueForm());
    this.emitFormChange();
  }

  /** (Re)binds `valueForm`, wiring live auto-sync for single-value JSON types — those have no
   * add/list flow, so editing the code editor directly is what updates the saved value. */
  private setValueForm(form: FormGroup): void {
    this.valueFormDestroy$.next();
    this.valueForm = form;
    // The template reads the value form's validity (the add button); its controls are edited by children
    merge(form.valueChanges, form.statusChanges)
      .pipe(takeUntil(this.valueFormDestroy$), takeUntil(this.destroy$))
      .subscribe(() => this.cdr.markForCheck());
    if (this.isSingleValueType) {
      form.valueChanges
        .pipe(takeUntil(this.valueFormDestroy$), takeUntil(this.destroy$))
        .subscribe(() => this.syncSingleValue());
    }
  }

  private syncSingleValue(): void {
    if (!this.valueForm.valid) return;
    this.savedValues = JSON_VALUE_TYPES.includes(this.valueType)
      ? [{ isDefault: true, value: JSON.parse(this.valueForm.value.value) }]
      : [{ isDefault: true, ...this.valueForm.value }];
    this.emitFormChange();
  }

  removeValue(index: number): void {
    this.savedValues = this.savedValues.filter((_, i) => i !== index);
    this.emitFormChange();
  }

  setDefault(index: number): void {
    this.savedValues = this.savedValues.map((v, i) => ({ ...v, isDefault: i === index }));
    this.emitFormChange();
  }

  private defaultBooleanValues(): CharacteristicValueSpecification[] {
    return [
      { isDefault: true, value: true },
      { isDefault: false, value: false },
    ];
  }

  private emitFormChange(): void {
    this.formChange.emit({
      name: this.headerForm.get('name')!.value,
      description: this.headerForm.get('description')!.value,
      configurable: this.headerForm.get('configurable')!.value,
      valueType: this.valueType,
      values: this.savedValues,
      schemaLocation: SCHEMA_LOCATIONS[this.valueType],
    });
  }

  /** A value is only mandatory when the characteristic is fixed (not configurable) —
   * a configurable one lets the actual value be filled in downstream. */
  private requiredUnlessConfigurable(): ValidatorFn[] {
    return this.isConfigurable ? [] : [Validators.required];
  }

  /** Re-applies requiredUnlessConfigurable() to the current valueForm's controls in
   * place (rather than rebuilding the form via buildValueForm()), so toggling
   * "configurable" doesn't wipe out whatever the user already typed. */
  private updateValueRequiredValidators(): void {
    const required = this.requiredUnlessConfigurable();
    switch (this.valueType) {
      case 'string': {
        const value = this.valueForm.get('value');
        value?.setValidators(required);
        value?.updateValueAndValidity({ emitEvent: false });
        break;
      }
      case 'number': {
        const value = this.valueForm.get('value');
        const unitOfMeasure = this.valueForm.get('unitOfMeasure');
        value?.setValidators(required);
        value?.updateValueAndValidity({ emitEvent: false });
        unitOfMeasure?.setValidators(required);
        unitOfMeasure?.updateValueAndValidity({ emitEvent: false });
        break;
      }
      case 'range': {
        const valueFrom = this.valueForm.get('valueFrom');
        const valueTo = this.valueForm.get('valueTo');
        valueFrom?.setValidators(required);
        valueFrom?.updateValueAndValidity({ emitEvent: false });
        valueTo?.setValidators(required);
        valueTo?.updateValueAndValidity({ emitEvent: false });
        break;
      }
      case 'boolean':
        break;
      default: {
        const value = this.valueForm.get('value');
        value?.setValidators([...required, jsonValidator]);
        value?.updateValueAndValidity({ emitEvent: false });
        break;
      }
    }
  }

  private buildValueForm(): FormGroup {
    const required = this.requiredUnlessConfigurable();
    switch (this.valueType) {
      case 'string':
        return new FormGroup({
          isDefault: new FormControl<boolean>(false, { nonNullable: true }),
          value: new FormControl<string>('', { nonNullable: true, validators: required })
        });
      case 'number':
        return new FormGroup({
          isDefault: new FormControl<boolean>(false, { nonNullable: true }),
          value: new FormControl<number | null>(null, { validators: required }),
          unitOfMeasure: new FormControl<string>('', { nonNullable: true, validators: required })
        });
      case 'range':
        return new FormGroup({
          isDefault: new FormControl<boolean>(false, { nonNullable: true }),
          valueFrom: new FormControl<number | null>(null, { validators: required }),
          valueTo: new FormControl<number | null>(null, { validators: required }),
          unitOfMeasure: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] })
        });
      case 'boolean':
        return new FormGroup({
          isDefault: new FormControl<boolean>(false, { nonNullable: true }),
          value: new FormControl<boolean>(false, { nonNullable: true })
        });
      default:
        return new FormGroup({
          isDefault: new FormControl<boolean>(false, { nonNullable: true }),
          value: new FormControl<string>('', { nonNullable: true, validators: [...required, jsonValidator] })
        });
    }
  }
}
