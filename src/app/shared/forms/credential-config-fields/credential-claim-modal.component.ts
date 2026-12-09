import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { pathSyntaxError } from 'src/app/shared/credential-validator/credential-validator';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { buildFormGroup } from '../dynamic-form/build-form-group.util';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';
import { CLAIM_VALUE_TYPES, ClaimModel, isNumberText } from './credential-config.codec';
import { CredentialDescription } from './credential-schema-editor.component';
import { pathOf, SchemaChoice, selectableFields, valueTypeOfNode } from './credential-schema';

/** What the field says when the seller writes the path instead of choosing a field of the description. */
const MANUAL = '*manual*';

interface Choice extends SchemaChoice {
  key: string;
}

type Fields = Record<'name' | 'field' | 'target' | 'derived' | 'path' | 'valueType' | 'allowedText' | 'allowedBool', FormField>;

/** Allowed values that are numbers have to be written as numbers: the check follows the kind of value, which it reads from the group. */
const numbersCheck: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const numeric = control.parent?.get('valueType')?.value === 'number';
  const values = Array.isArray(control.value) ? (control.value as string[]) : [];
  return numeric && values.some((value) => !isNumberText(value)) ? { notNumber: true } : null;
};

/**
 * Makes or edits one requirement of the configuration: what the values of a field of the credential have to be. The field is chosen
 * from the description of the credential and its path is worked out; when there is no description, or the field is not in it, the
 * path is written by hand, as it always was. It says what was made with `saved`, and the one who owns the list writes it down.
 */
@Component({
  selector: 'app-credential-claim-modal',
  standalone: true,
  imports: [TranslateModule, ButtonComponent, ModalComponent, DynamicFormComponent],
  templateUrl: './credential-claim-modal.component.html',
})
export class CredentialClaimModalComponent implements OnChanges, OnDestroy {
  @Input() visible = false;
  /** The requirement to edit; none to make a new one. */
  @Input() claim?: ClaimModel;
  @Input({ required: true }) description!: CredentialDescription;
  @Output() saved = new EventEmitter<ClaimModel>();
  @Output() closed = new EventEmitter<void>();

  group?: FormGroup;
  fields: FormField[] = [];
  /** The name and the field of the credential: always there. */
  headFields: FormField[] = [];
  /** What is asked once a field is chosen: it opens below the head, and is kept while it closes so that it does not vanish at once. */
  detailFields: FormField[] = [];
  detailsOpen = false;
  /** The fields of the description that can be asked for; none when there is no description. */
  choices: Choice[] = [];
  /** The path worked out from the field that is chosen, or undefined when the path is written by hand. */
  derivedPath?: string;
  /** The field that the requirement was asked of and is not in the description any more, to say so. */
  missingField = '';

  private subscription?: Subscription;
  private all?: Fields;
  private lastField: unknown;
  private checkedPath?: string;
  private pathError?: string;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible'] && this.visible) this.open();
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  /** Whether the path is written by hand: there is no description to choose from, or the seller chose to. */
  get manual(): boolean {
    return this.choices.length === 0 || this.group?.get('field')?.value === MANUAL;
  }

  get canSave(): boolean {
    return !!this.group && this.group.valid && (this.manual || this.derivedPath !== undefined);
  }

  /** What is wrong with the syntax of the path that is written, as a warning: the verifier may read a path that the browser does not. */
  get pathWarning(): string | undefined {
    if (!this.manual) return undefined;
    const path = (this.group?.get('path')?.value ?? '') as string;
    if (this.checkedPath !== path) {
      this.checkedPath = path;
      this.pathError = pathSyntaxError(path);
    }
    return this.pathError;
  }

  save(): void {
    const group = this.group;
    if (!group) return;
    group.markAllAsTouched();
    if (!this.canSave) return;
    const value = group.getRawValue();
    const choice = this.chosen();
    const valueType = value.valueType;
    this.saved.emit({
      name: (value.name ?? '').trim(),
      path: choice ? (this.derivedPath as string) : (value.path ?? '').trim(),
      valueType,
      values: (valueType === 'boolean' ? value.allowedBool : value.allowedText) ?? [],
      ref: choice ? choice.ref : [],
      target: choice?.node.type === 'role' ? (value.target ?? '').trim() : '',
      rest: this.claim?.rest ?? {},
    });
  }

  private chosen(): Choice | undefined {
    if (this.manual) return undefined;
    const key = this.group?.get('field')?.value;
    return this.choices.find((choice) => choice.key === key);
  }

  private open(): void {
    this.subscription?.unsubscribe();
    this.choices = selectableFields(this.description.schema).map((choice) => ({ ...choice, key: JSON.stringify(choice.ref) }));
    this.all = this.buildFields();
    const claim = this.claim;
    const group = buildFormGroup(Object.values(this.all));
    this.group = group;

    // Where the requirement starts: the field it was asked of, if the description still has it, and a path written by hand if not
    const asked = claim && claim.ref.length > 0 ? JSON.stringify(claim.ref) : undefined;
    const found = asked !== undefined && this.choices.some((choice) => choice.key === asked);
    this.missingField = claim && claim.ref.length > 0 && !found ? claim.ref.join(' › ') : '';
    let field: string | null = null;
    if (found) field = asked as string;
    else if (claim && this.choices.length > 0) field = MANUAL;

    group.patchValue({
      name: claim?.name ?? '',
      field,
      target: claim?.target ?? '',
      path: claim?.path ?? '',
      valueType: claim?.valueType ?? 'text',
      allowedText: claim && claim.valueType !== 'boolean' ? claim.values : [],
      allowedBool: claim && claim.valueType === 'boolean' ? claim.values : [],
    }, { emitEvent: false });
    this.lastField = field;
    this.sync();
    this.subscription = group.valueChanges.subscribe(() => this.sync());
  }

  /** Shows what the choice asks for, and keeps out of the validity what is not shown. */
  private sync(): void {
    const group = this.group;
    const all = this.all;
    if (!group || !all) return;
    const set = (name: string, on: boolean) => {
      const control = group.get(name) as AbstractControl;
      if (on && control.disabled) control.enable({ emitEvent: false });
      if (!on && control.enabled) control.disable({ emitEvent: false });
    };
    const manual = this.manual;
    const choice = this.chosen();
    const role = choice?.node.type === 'role';

    const fieldNow = group.get('field')?.value;
    if (fieldNow !== this.lastField) {
      this.lastField = fieldNow;
      // A field that is chosen gives the requirement its name, while it has none
      const name = group.get('name');
      if (choice && name && String(name.value ?? '').trim() === '') name.setValue(choice.ref[choice.ref.length - 1], { emitEvent: false });
    }

    if (choice) group.get('valueType')?.setValue(valueTypeOfNode(choice.node) ?? 'text', { emitEvent: false });
    const boolean = group.get('valueType')?.value === 'boolean';

    set('field', this.choices.length > 0);
    set('target', role);
    set('path', manual);
    set('derived', !manual);
    set('valueType', manual);
    set('allowedText', !boolean);
    set('allowedBool', boolean);
    // Whether the values have to be numbers depends on the kind, which may have just changed
    group.get('allowedText')?.updateValueAndValidity({ emitEvent: false });

    this.derivedPath = choice
      ? pathOf(this.description.basePath || '$', this.description.schema, choice.ref, role ? String(group.get('target')?.value ?? '') : '')
      : undefined;
    group.get('derived')?.setValue(this.derivedPath ?? '', { emitEvent: false });

    // Until a field is chosen there is no path, nor a kind of value to ask the values of: only the name and the field are shown
    const awaiting = !manual && !choice;
    this.fields = [
      all.name,
      ...(this.choices.length > 0 ? [all.field] : []),
      ...(role ? [all.target] : []),
      ...(manual ? [all.path] : choice ? [all.derived] : []),
      ...(manual ? [all.valueType] : []),
      ...(awaiting ? [] : [boolean ? all.allowedBool : all.allowedText]),
    ];
    const head = this.choices.length > 0 ? 2 : 1;
    this.headFields = this.fields.slice(0, head);
    const detail = this.fields.slice(head);
    this.detailsOpen = detail.length > 0;
    if (detail.length > 0) this.detailFields = detail;
  }

  private buildFields(): Fields {
    const options = [
      ...this.choices.map((choice) => ({
        value: choice.key,
        label: choice.ref.join(' › '),
        subtitle: `CREDENTIAL_CONFIGS._type_${choice.node.type}`,
      })),
      { value: MANUAL, label: 'CREDENTIAL_CONFIGS._claim_field_manual', subtitle: 'CREDENTIAL_CONFIGS._claim_field_manual_desc' },
    ];
    return {
      name: {
        type: 'string', name: 'name', label: 'CREDENTIAL_CONFIGS._claim_name', required: true, colSpan: 2,
        placeholder: 'CREDENTIAL_CONFIGS._claim_name_placeholder', dataCy: 'credentialClaimName',
      },
      field: {
        type: 'select', name: 'field', label: 'CREDENTIAL_CONFIGS._claim_field', required: true, colSpan: 2, searchable: true,
        placeholder: 'CREDENTIAL_CONFIGS._claim_field_placeholder', hint: 'CREDENTIAL_CONFIGS._claim_field_hint', options,
        dataCy: 'credentialClaimField',
      },
      target: {
        type: 'string', name: 'target', label: 'CREDENTIAL_CONFIGS._claim_target', colSpan: 2,
        placeholder: 'did:web:example.org', hint: 'CREDENTIAL_CONFIGS._claim_target_hint', dataCy: 'credentialClaimTarget',
      },
      derived: {
        type: 'string', name: 'derived', label: 'CREDENTIAL_CONFIGS._claim_path_derived', colSpan: 2, readonly: true,
        hint: 'CREDENTIAL_CONFIGS._claim_path_derived_hint', dataCy: 'credentialClaimDerivedPath',
      },
      path: {
        type: 'string', name: 'path', label: 'CREDENTIAL_CONFIGS._claim_path', colSpan: 2,
        placeholder: '$.roles[*].names[*]', hint: 'CREDENTIAL_CONFIGS._claim_path_hint', dataCy: 'credentialClaimPath',
        // The "?" beside the label: how a path is written, with the cases that are needed most
        help: { text: 'CREDENTIAL_CONFIGS._path_help', title: 'CREDENTIAL_CONFIGS._path_help_title' },
      },
      valueType: {
        type: 'select', name: 'valueType', label: 'CREDENTIAL_CONFIGS._claim_value_type', required: true, colSpan: 2,
        options: CLAIM_VALUE_TYPES.map((type) => ({ value: type, label: `CREDENTIAL_CONFIGS._claim_type_${type}` })),
        dataCy: 'credentialClaimValueType',
      },
      allowedText: {
        type: 'multiValueString', name: 'allowedText', label: 'CREDENTIAL_CONFIGS._claim_values', required: true, colSpan: 2,
        defaultValue: [], validators: [numbersCheck], errorMessages: { notNumber: 'CREDENTIAL_CONFIGS._claim_not_number' },
        hint: 'CREDENTIAL_CONFIGS._claim_values_hint', dataCy: 'credentialClaimValues',
      },
      allowedBool: {
        type: 'select', name: 'allowedBool', label: 'CREDENTIAL_CONFIGS._claim_values', required: true, multiple: true, colSpan: 2,
        defaultValue: [], options: [
          { value: 'true', label: 'CREDENTIAL_CONFIGS._claim_true' },
          { value: 'false', label: 'CREDENTIAL_CONFIGS._claim_false' },
        ],
        dataCy: 'credentialClaimBooleans',
      },
    } as Fields;
  }
}
