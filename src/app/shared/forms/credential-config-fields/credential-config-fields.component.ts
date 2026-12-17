import { ChangeDetectorRef, Component, DoCheck, inject, Input, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, ValidatorFn } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FormField, SelectOption } from 'src/app/models/formFields/form-field.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CredentialCheckModalComponent } from 'src/app/shared/credential-validator/credential-check-modal.component';
import { pathSyntaxError } from 'src/app/shared/credential-validator/credential-validator';
import { SegmentedToggleComponent, SegmentedToggleOption } from 'src/app/shared/segmented-toggle/segmented-toggle.component';
import { buildFormGroup } from '../dynamic-form/build-form-group.util';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';
import { CredentialClaimModalComponent } from './credential-claim-modal.component';
import {
  CONFIG_ERROR_MESSAGES, ClaimModel, ClaimProblem, ConfigModel, MAX_CREDENTIALS_TYPE, ParseFailure, claimPath, claimProblems, configText,
  credentialConfigValidator, emptyConfig, hasClaimProblems, parseConfig,
} from './credential-config.codec';
import { CredentialDescription, CredentialSchemaEditorComponent } from './credential-schema-editor.component';
import { CREDENTIAL_FORMATS, schemaHasProblems } from './credential-schema';

type View = 'form' | 'json';

/** How many of the allowed values of a requirement its row shows; the rest are counted. */
const VALUES_SHOWN = 3;

const VIEW_OPTIONS: SegmentedToggleOption[] = [
  { value: 'form', label: 'CREDENTIAL_CONFIGS._view_form', dataCy: 'credentialConfigViewForm' },
  { value: 'json', label: 'CREDENTIAL_CONFIGS._view_json', dataCy: 'credentialConfigViewJson' },
];

/** The formats, each with what it is: the name is the one of the format and the description says what the claims of the path are. */
const FORMAT_OPTIONS: SelectOption[] = [
  { value: '', label: 'CREDENTIAL_CONFIGS._format_none', subtitle: 'CREDENTIAL_CONFIGS._format_none_desc' },
  ...CREDENTIAL_FORMATS.map((format) => ({
    value: format.id,
    label: format.id,
    subtitle: `CREDENTIAL_CONFIGS._format_desc_${format.id.replace(/[^a-z0-9]/gi, '_')}`,
  })),
];

/**
 * Edits a credential configuration as fields instead of as the JSON, and can also show the JSON for whoever knows it. In two blocks:
 * the credential (its type, how long it is valid and a description of its fields) and the requirements (what the values of those
 * fields have to be, each one made and edited in a modal, where the field is chosen from the description and its path is worked
 * out). It works on the control that keeps the configuration as text, so the form that holds it does not change: whatever is edited
 * here is written to the control as JSON, and whatever is written to the control (a template copied in, a configuration read) is shown here.
 *
 * What the fields do not know is kept as it came, and a configuration that they cannot show at all (values of several kinds, say)
 * stays in the JSON view, with the reason, until it is something that they can.
 *
 * The type and the format of the credential are the first fields. With `identityOutside` it does not draw them: whoever holds it draws
 * `typeFields` with `topGroup` (a dynamic form, as any other), which lets a page put its own fields (the name, the description) around them.
 */
@Component({
    selector: 'app-credential-config-fields',
    imports: [
        TranslatePipe, ButtonComponent, CredentialCheckModalComponent, CredentialClaimModalComponent, CredentialSchemaEditorComponent,
        DynamicFormComponent, SegmentedToggleComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './credential-config-fields.component.html',
})
export class CredentialConfigFieldsComponent implements OnInit, DoCheck, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private lastSignature = '';

  /** The control that keeps the configuration as JSON text. */
  @Input({ required: true }) control!: AbstractControl;
  /** Read only: the JSON, as it is, with no way to change it. */
  @Input() readonly = false;
  /** The type and the format are drawn by whoever holds this, with `typeFields` and `topGroup`. */
  @Input() identityOutside = false;
  /** Whether the base path of the paths can be edited: off, they start where the format says. See the editor of the description. */
  @Input() basePathEditable = false;

  readonly viewOptions = VIEW_OPTIONS;
  view: View = 'form';
  /** Why the configuration is not shown as fields, when it is not. */
  cannotShow?: ParseFailure;
  /** The modal that makes or edits a requirement: whether it is open, which one it edits (none for a new one) and what it had. */
  claimModalOpen = false;
  editingIndex: number | null = null;
  editingClaim?: ClaimModel;

  /** What kind of credential it is and in which format it comes: side by side, first. */
  readonly typeFields: FormField[] = [
    {
      type: 'string', name: 'credentialsType', label: 'CREDENTIAL_CONFIGS._credentials_type', required: true,
      maxLength: MAX_CREDENTIALS_TYPE, colSpan: 1, placeholder: 'CREDENTIAL_CONFIGS._credentials_type_placeholder',
      hint: 'CREDENTIAL_CONFIGS._credentials_type_hint', dataCy: 'credentialConfigType',
    },
    {
      // A plain list that says what each format is, with no search: they are few
      type: 'select', name: 'format', label: 'CREDENTIAL_CONFIGS._format', colSpan: 1, searchable: true, showSearch: false,
      options: FORMAT_OPTIONS, hint: 'CREDENTIAL_CONFIGS._format_hint', dataCy: 'credentialFormat',
    },
  ];
  /** How long the configuration is valid: in the block of the requirements, which are what it is valid for. */
  readonly validityFields: FormField[] = [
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
  /** The fields are one group: the configuration is written from all of them, wherever each one is drawn. */
  readonly topGroup = buildFormGroup([...this.typeFields, ...this.validityFields]);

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
  /** The paths that were checked and what each one said, so that they are not compiled again at every change detection. */
  private readonly pathChecks = new Map<string, string | undefined>();

  /** The requirements and the description are only as valid as what they hold, which the control cannot see: this tells it. */
  private readonly rowsValidator: ValidatorFn = () => {
    if (this.readonly || this.cannotShow) return null;
    if (hasClaimProblems(this.model)) return { claimsInvalid: true };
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
    // OnPush: what is drawn comes from the control, so the view is checked again when its text or state changes
    const signature = `${text}|${this.control.status}|${this.control.touched}|${this.control.dirty}`;
    if (signature !== this.lastSignature) {
      this.lastSignature = signature;
      this.cdr.markForCheck();
    }
    // A save that finds the configuration invalid touches the control: the fields show what is wrong in them too
    if (this.control.touched && !this.touchedApplied) {
      this.touchedApplied = true;
      this.topGroup.markAllAsTouched();
    } else if (!this.control.touched) {
      this.touchedApplied = false;
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
    this.control.removeValidators(this.rowsValidator);
    this.control.updateValueAndValidity({ emitEvent: false });
  }

  /** What is not the requirements (type, format, validity, description) is edited in the fields in both views: the JSON only replaces the requirements. */
  get showTop(): boolean {
    return !this.readonly;
  }

  get showForm(): boolean {
    return this.view === 'form' && !this.readonly;
  }

  /** The message of what is wrong with the configuration: in the fields only the requirements and the description (the type has its own field), in the JSON all. */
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
    this.cdr.markForCheck();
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

  /** What describes the credential, for the editor of its format, its base path and its tree of fields. */
  get description(): CredentialDescription {
    return { format: this.model.format, basePath: this.model.basePath, schema: this.model.schema };
  }

  /** The description was edited (its tree in place, so it can be the same list): it is written down with the rest of the fields. */
  onDescriptionEdit(description: CredentialDescription): void {
    this.model = { ...this.model, ...description };
    this.onFormEdit();
  }

  get claims(): ClaimModel[] {
    return this.model.claims;
  }

  addClaim(): void {
    this.editingIndex = null;
    this.editingClaim = undefined;
    this.claimModalOpen = true;
  }

  editClaim(index: number): void {
    this.editingIndex = index;
    this.editingClaim = this.model.claims[index];
    this.claimModalOpen = true;
  }

  /** A requirement was made or changed in the modal: it takes its place in the list, which is written down. */
  onClaimSaved(claim: ClaimModel): void {
    const claims = [...this.model.claims];
    if (this.editingIndex === null) claims.push(claim);
    else claims[this.editingIndex] = claim;
    this.model = { ...this.model, claims };
    this.claimModalOpen = false;
    this.onFormEdit();
  }

  removeClaim(index: number): void {
    this.model = { ...this.model, claims: this.model.claims.filter((_, i) => i !== index) };
    this.onFormEdit();
  }

  /** The path that a requirement has now: worked out from the description when it was chosen on it, and the one it had if not. */
  pathOfClaim(claim: ClaimModel): string {
    return claimPath(this.model, claim) ?? claim.path;
  }

  problemsOf(claim: ClaimModel): ClaimProblem[] {
    return claimProblems(this.model, claim);
  }

  /** The first values of a requirement, to show in its row, and how many are left out. */
  valuesShown(claim: ClaimModel): string[] {
    return claim.values.slice(0, VALUES_SHOWN);
  }

  valuesHidden(claim: ClaimModel): number {
    return Math.max(0, claim.values.length - VALUES_SHOWN);
  }

  /**
   * What is wrong with the syntax of the path of a requirement written by hand, as a warning and not an error: it does not stop the
   * configuration from being saved, because the verifier may read a path that the library of the browser does not (see `pathSyntaxError`).
   */
  pathWarning(claim: ClaimModel): string | undefined {
    if (claim.ref.length > 0) return undefined;
    if (!this.pathChecks.has(claim.path)) this.pathChecks.set(claim.path, pathSyntaxError(claim.path));
    return this.pathChecks.get(claim.path);
  }

  private textOf(control: AbstractControl): string {
    return typeof control.value === 'string' ? control.value : '';
  }

  /** Shows a text in the fields, or says why they cannot and leaves it in the JSON. */
  private read(text: string): void {
    this.lastText = text;
    // With nothing yet, the JSON shows the configuration that the fields describe: with no requirements
    this.jsonGroup.patchValue({ json: text.trim() === '' ? configText(emptyConfig()) : text }, { emitEvent: false });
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
      { credentialsType: model.credentialsType, format: model.format, validFrom: model.validFrom, validTo: model.validTo },
      { emitEvent: false },
    );
    this.keptFields =
      Object.keys(model.rest).length + Object.keys(model.validForRest).length +
      model.claims.reduce((count, claim) => count + Object.keys(claim.rest).length, 0);
  }

  /** The fields were edited: the configuration they describe is written to the control, and to the JSON view. */
  private onFormEdit(): void {
    // What the fields hold is part of the model too: the format reserves names of the description, say
    this.model = this.currentModel();
    const text = configText(this.model);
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
    // What the JSON says is what the fields show too, as long as they can
    if (parsed.ok) this.apply(parsed.model);
    this.control.setValue(text);
    this.control.markAsDirty();
  }

  private currentModel(): ConfigModel {
    const top = this.topGroup.getRawValue();
    return {
      ...this.model,
      credentialsType: top.credentialsType ?? '',
      format: top.format ?? '',
      validFrom: top.validFrom ?? '',
      validTo: top.validTo ?? '',
    };
  }
}
