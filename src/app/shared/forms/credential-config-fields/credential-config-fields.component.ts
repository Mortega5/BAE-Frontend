import { Component, DoCheck, Input, OnDestroy, OnInit } from '@angular/core';
import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CredentialCheckModalComponent } from 'src/app/shared/credential-validator/credential-check-modal.component';
import { pathSyntaxError } from 'src/app/shared/credential-validator/credential-validator';
import { SegmentedToggleComponent, SegmentedToggleOption } from 'src/app/shared/segmented-toggle/segmented-toggle.component';
import { buildFormGroup } from '../dynamic-form/build-form-group.util';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';
import {
  CLAIM_VALUE_TYPES, CONFIG_ERROR_MESSAGES, ClaimModel, ConfigModel, MAX_CREDENTIALS_TYPE, ParseFailure, configText,
  credentialConfigValidator, emptyClaim, emptyConfig, isNumberText, parseConfig,
} from './credential-config.codec';
import { CredentialDescription, CredentialSchemaEditorComponent } from './credential-schema-editor.component';
import { schemaHasProblems } from './credential-schema';

interface ClaimRow {
  group: FormGroup;
  /** What the row shows now: the values as chips, or as the choice of true and false when the claim is a boolean one. */
  fields: FormField[];
  textFields: FormField[];
  booleanFields: FormField[];
  /** Whether the row shows its fields or only its summary (name, kind of value and path). */
  open: boolean;
  /** The keys of the claim that the form does not know, written back as they came. */
  rest: Record<string, unknown>;
  /** How the claim was chosen on the description of the credential, written back as it came (the row does not edit it yet). */
  ref: string[];
  target: string;
  /** The path that was last checked and what it said, so that it is not compiled again at every change detection. */
  checkedPath?: string;
  pathError?: string;
  subscription?: Subscription;
}

type View = 'form' | 'json';

/** Allowed values that are numbers have to be written as numbers: the check follows the kind chosen in the row, which it reads from its group. */
const numbersCheck: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const numeric = control.parent?.get('valueType')?.value === 'number';
  const values = Array.isArray(control.value) ? (control.value as string[]) : [];
  return numeric && values.some((value) => !isNumberText(value)) ? { notNumber: true } : null;
};

const VIEW_OPTIONS: SegmentedToggleOption[] = [
  { value: 'form', label: 'CREDENTIAL_CONFIGS._view_form', dataCy: 'credentialConfigViewForm' },
  { value: 'json', label: 'CREDENTIAL_CONFIGS._view_json', dataCy: 'credentialConfigViewJson' },
];

/**
 * Edits a credential configuration as fields (its type, how long it is valid and a row for each claim) instead of as the JSON, and
 * can also show the JSON for whoever knows it. It works on the control that keeps the configuration as text, so the form that holds it
 * does not change: whatever is edited here is written to the control as JSON, and whatever is written to the control (a template
 * copied in, a configuration read) is shown here.
 *
 * What the fields do not know is kept as it came, and a configuration that they cannot show at all (values of several kinds, say)
 * stays in the JSON view, with the reason, until it is something that they can.
 */
@Component({
  selector: 'app-credential-config-fields',
  standalone: true,
  imports: [
    TranslateModule, ButtonComponent, CredentialCheckModalComponent, CredentialSchemaEditorComponent, DynamicFormComponent,
    SegmentedToggleComponent,
  ],
  templateUrl: './credential-config-fields.component.html',
})
export class CredentialConfigFieldsComponent implements OnInit, DoCheck, OnDestroy {
  /** The control that keeps the configuration as JSON text. */
  @Input({ required: true }) control!: AbstractControl;
  /** Read only: the JSON, as it is, with no way to change it. */
  @Input() readonly = false;

  readonly viewOptions = VIEW_OPTIONS;
  view: View = 'form';
  /** Why the configuration is not shown as fields, when it is not. */
  cannotShow?: ParseFailure;
  rows: ClaimRow[] = [];

  readonly topFields: FormField[] = [
    {
      type: 'string', name: 'credentialsType', label: 'CREDENTIAL_CONFIGS._credentials_type', required: true,
      maxLength: MAX_CREDENTIALS_TYPE, colSpan: 3, placeholder: 'CREDENTIAL_CONFIGS._credentials_type_placeholder',
      hint: 'CREDENTIAL_CONFIGS._credentials_type_hint', dataCy: 'credentialConfigType',
    },
    {
      // The dates are in the time zone of whoever edits, and are kept in UTC
      type: 'date', inputType: 'datetime-local', name: 'validFrom', label: 'CREDENTIAL_CONFIGS._valid_from', colSpan: 1,
      dataCy: 'credentialConfigValidFrom',
    },
    {
      type: 'date', inputType: 'datetime-local', name: 'validTo', label: 'CREDENTIAL_CONFIGS._valid_to', colSpan: 1,
      hint: 'CREDENTIAL_CONFIGS._valid_for_hint', dataCy: 'credentialConfigValidTo',
    },
  ];
  readonly topGroup = buildFormGroup(this.topFields);

  jsonFields: FormField[] = [];
  readonly jsonGroup = buildFormGroup([{ type: 'code', name: 'json', label: '', language: 'json' }]);

  /** How many keys the fields do not know and keep as they are, to say so. */
  keptFields = 0;
  /** Whether the modal that checks a credential against this configuration is open, and the configuration it checks it by. */
  checking = false;
  checkConfig: unknown;
  /** What the control last had from here, so that what it has already is not read again as something new. */
  private lastText: string | null = null;
  /** What the configuration has that the fields do not show. */
  private model: ConfigModel = emptyConfig();
  private touchedApplied = false;
  private subscriptions: Subscription[] = [];

  /** The fields are only as valid as their rows, which the control cannot see: this tells it. */
  private readonly rowsValidator: ValidatorFn = () => {
    if (this.view !== 'form' || this.readonly) return null;
    if (this.rows.some((row) => row.group.invalid)) return { claimsInvalid: true };
    return schemaHasProblems(this.model.format, this.model.schema) ? { schemaInvalid: true } : null;
  };

  ngOnInit(): void {
    this.jsonFields = [{
      type: 'code', name: 'json', label: 'CREDENTIAL_CONFIGS._config', language: 'json', formatOnPaste: true, formatButton: true,
      minHeight: '260px', lineNumbers: false, readonly: this.readonly, placeholder: '{"credentialsType": "…", "claims": []}',
      dataCy: 'credentialConfigConfig',
    }];
    this.control.addValidators([credentialConfigValidator, this.rowsValidator]);
    this.subscriptions = [
      this.topGroup.valueChanges.subscribe(() => this.onFormEdit()),
      this.jsonGroup.valueChanges.subscribe((value) => this.onJsonEdit(value.json ?? '')),
    ];
    this.read(this.textOf(this.control));
    // What the control already had is judged by the validators it has now
    this.control.updateValueAndValidity({ emitEvent: false });
  }

  ngDoCheck(): void {
    // What the control has changed from outside (a template copied in, the configuration read, a reset), with or without an event
    const text = this.textOf(this.control);
    if (text !== this.lastText) this.read(text);
    // A save that finds the configuration invalid touches the control: the fields show what is wrong in them too
    if (this.control.touched && !this.touchedApplied) {
      this.touchedApplied = true;
      this.topGroup.markAllAsTouched();
      this.rows.forEach((row) => row.group.markAllAsTouched());
    } else if (!this.control.touched) {
      this.touchedApplied = false;
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
    this.rows.forEach((row) => row.subscription?.unsubscribe());
    this.control.removeValidators(this.rowsValidator);
    this.control.updateValueAndValidity({ emitEvent: false });
  }

  get showForm(): boolean {
    return this.view === 'form' && !this.readonly;
  }

  /** The message of what is wrong with the configuration: in the fields only the claims (the type has its own field), in the JSON all. */
  get errorKey(): string | undefined {
    if (!this.control.invalid || !(this.control.touched || this.control.dirty)) return undefined;
    const errors = Object.keys(this.control.errors ?? {});
    const wanted = this.showForm ? errors.filter((error) => error === 'claimsInvalid' || error === 'schemaInvalid') : errors;
    const found = wanted.find((error) => CONFIG_ERROR_MESSAGES[error]);
    return found ? CONFIG_ERROR_MESSAGES[found] : undefined;
  }

  setView(value: string): void {
    if (value === 'json') {
      this.view = 'json';
    } else if (this.cannotShow === undefined) {
      // The text is what the fields last wrote or the JSON now says: either way it is read again, so that the fields show it
      this.read(this.textOf(this.control));
      this.view = 'form';
    }
    this.control.updateValueAndValidity({ emitEvent: false });
  }

  /** Opens the check with the configuration as it is now (what is typed while it is open is not followed: the modal covers the form). */
  openCheck(): void {
    try {
      this.checkConfig = JSON.parse(this.textOf(this.control));
    } catch {
      // Not JSON yet: the modal says that the configuration is not ready
      this.checkConfig = undefined;
    }
    this.checking = true;
  }

  /** What describes the credential, for the editor of its format, its base path and its tree of claims. */
  get description(): CredentialDescription {
    return { format: this.model.format, basePath: this.model.basePath, schema: this.model.schema };
  }

  /** The description was edited (its tree in place, so it can be the same list): it is written down with the rest of the fields. */
  onDescriptionEdit(description: CredentialDescription): void {
    this.model = { ...this.model, ...description };
    this.onFormEdit();
  }

  addClaim(): void {
    this.rows = [...this.rows, this.buildRow(emptyClaim(), true)];
    this.onFormEdit();
  }

  removeClaim(index: number): void {
    this.rows[index].subscription?.unsubscribe();
    this.rows = this.rows.filter((_, i) => i !== index);
    this.onFormEdit();
  }

  toggle(row: ClaimRow): void {
    // Folding a row with problems must not hide them: they show in its summary
    if (row.open) row.group.markAllAsTouched();
    row.open = !row.open;
  }

  summary(row: ClaimRow): ClaimModel {
    return this.claimOf(row);
  }

  hasProblems(row: ClaimRow): boolean {
    return row.group.invalid && row.group.touched;
  }

  /**
   * What is wrong with the syntax of the path of a claim, as a warning and not an error: it does not stop the configuration from being
   * saved, because the verifier may read a path that the library of the browser does not (see `pathSyntaxError`).
   */
  pathWarning(row: ClaimRow): string | undefined {
    const path = (row.group.get('path')?.value ?? '') as string;
    if (row.checkedPath !== path) {
      row.checkedPath = path;
      row.pathError = pathSyntaxError(path);
    }
    return row.pathError;
  }

  private textOf(control: AbstractControl): string {
    return typeof control.value === 'string' ? control.value : '';
  }

  /** Shows a text in the fields, or says why they cannot and leaves it in the JSON. */
  private read(text: string): void {
    this.lastText = text;
    this.jsonGroup.patchValue({ json: text }, { emitEvent: false });
    if (text.trim() === '') {
      this.cannotShow = undefined;
      this.apply(emptyConfig());
      return;
    }
    const parsed = parseConfig(text);
    if (parsed.ok) {
      this.cannotShow = undefined;
      this.apply(parsed.model);
    } else {
      this.cannotShow = parsed.reason;
      this.view = 'json';
    }
  }

  private apply(model: ConfigModel): void {
    this.model = model;
    this.topGroup.patchValue(
      { credentialsType: model.credentialsType, validFrom: model.validFrom, validTo: model.validTo },
      { emitEvent: false },
    );
    this.rows.forEach((row) => row.subscription?.unsubscribe());
    this.rows = model.claims.map((claim) => this.buildRow(claim, false));
    this.keptFields =
      Object.keys(model.rest).length + Object.keys(model.validForRest).length +
      model.claims.reduce((count, claim) => count + Object.keys(claim.rest).length, 0);
  }

  /** The fields were edited: the configuration they describe is written to the control, and to the JSON view. */
  private onFormEdit(): void {
    const text = configText(this.currentModel());
    this.lastText = text;
    this.jsonGroup.patchValue({ json: text }, { emitEvent: false });
    this.control.setValue(text);
    this.control.markAsDirty();
  }

  /** The JSON was edited: it is what the control has, and the fields follow it when it is something they can show. */
  private onJsonEdit(text: string): void {
    this.lastText = text;
    const parsed = parseConfig(text);
    this.cannotShow = text.trim() === '' || parsed.ok ? undefined : parsed.reason;
    this.control.setValue(text);
    this.control.markAsDirty();
  }

  private currentModel(): ConfigModel {
    const top = this.topGroup.getRawValue();
    return {
      ...this.model,
      credentialsType: top.credentialsType ?? '',
      validFrom: top.validFrom ?? '',
      validTo: top.validTo ?? '',
      claims: this.rows.map((row) => this.claimOf(row)),
    };
  }

  private claimOf(row: ClaimRow): ClaimModel {
    const value = row.group.getRawValue();
    const boolean = value.valueType === 'boolean';
    return {
      name: value.name ?? '',
      path: value.path ?? '',
      valueType: value.valueType,
      values: (boolean ? value.allowedBool : value.allowedText) ?? [],
      ref: row.ref,
      target: row.target,
      rest: row.rest,
    };
  }

  private buildRow(claim: ClaimModel, open: boolean): ClaimRow {
    const name: FormField = {
      type: 'string', name: 'name', label: 'CREDENTIAL_CONFIGS._claim_name', required: true, colSpan: 1,
      placeholder: 'CREDENTIAL_CONFIGS._claim_name_placeholder', dataCy: 'credentialClaimName',
    };
    const path: FormField = {
      type: 'string', name: 'path', label: 'CREDENTIAL_CONFIGS._claim_path', colSpan: 2,
      placeholder: '$.roles[*].names[*]', hint: 'CREDENTIAL_CONFIGS._claim_path_hint', dataCy: 'credentialClaimPath',
      // The "?" beside the label: how a path is written, with the cases that are needed most
      help: { text: 'CREDENTIAL_CONFIGS._path_help', title: 'CREDENTIAL_CONFIGS._path_help_title' },
    };
    const valueType: FormField = {
      type: 'select', name: 'valueType', label: 'CREDENTIAL_CONFIGS._claim_value_type', required: true, colSpan: 1,
      options: CLAIM_VALUE_TYPES.map((type) => ({ value: type, label: `CREDENTIAL_CONFIGS._claim_type_${type}` })),
      dataCy: 'credentialClaimValueType',
    };
    const allowedText: FormField = {
      type: 'multiValueString', name: 'allowedText', label: 'CREDENTIAL_CONFIGS._claim_values', required: true, colSpan: 2,
      defaultValue: [], validators: [numbersCheck], errorMessages: { notNumber: 'CREDENTIAL_CONFIGS._claim_not_number' },
      hint: 'CREDENTIAL_CONFIGS._claim_values_hint', dataCy: 'credentialClaimValues',
    };
    const allowedBool: FormField = {
      type: 'select', name: 'allowedBool', label: 'CREDENTIAL_CONFIGS._claim_values', required: true, multiple: true, colSpan: 2,
      defaultValue: [], options: [
        { value: 'true', label: 'CREDENTIAL_CONFIGS._claim_true' },
        { value: 'false', label: 'CREDENTIAL_CONFIGS._claim_false' },
      ],
      dataCy: 'credentialClaimBooleans',
    };
    const row: ClaimRow = {
      open,
      rest: claim.rest,
      ref: claim.ref,
      target: claim.target,
      textFields: [name, path, valueType, allowedText],
      booleanFields: [name, path, valueType, allowedBool],
      fields: [],
      group: buildFormGroup([name, path, valueType, allowedText, allowedBool]),
    };
    row.fields = row.textFields;
    row.group.patchValue({
      name: claim.name,
      path: claim.path,
      valueType: claim.valueType,
      allowedText: claim.valueType === 'boolean' ? [] : claim.values,
      allowedBool: claim.valueType === 'boolean' ? claim.values : [],
    }, { emitEvent: false });
    this.syncType(row);
    row.subscription = row.group.valueChanges.subscribe(() => {
      this.syncType(row);
      this.onFormEdit();
    });
    return row;
  }

  /** The values of a boolean claim are chosen, the others typed: the field of the other kind is off, which keeps it out of the validity. */
  private syncType(row: ClaimRow): void {
    const boolean = row.group.get('valueType')?.value === 'boolean';
    const text = row.group.get('allowedText')!;
    const choice = row.group.get('allowedBool')!;
    row.fields = boolean ? row.booleanFields : row.textFields;
    if (boolean) {
      text.disable({ emitEvent: false });
      choice.enable({ emitEvent: false });
    } else {
      choice.disable({ emitEvent: false });
      text.enable({ emitEvent: false });
      // Whether the values have to be numbers depends on the kind, which may have just changed
      text.updateValueAndValidity({ emitEvent: false });
    }
  }
}
