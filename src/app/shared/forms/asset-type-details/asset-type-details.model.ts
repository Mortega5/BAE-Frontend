import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';
import { AssetType } from 'src/app/models/asset-type.model';
import { AttachmentFormField, FormField } from 'src/app/models/formFields/form-field.model';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { isValidFileName } from 'src/app/validators/validators';
import { environment } from 'src/environments/environment';

/** What differs between the services and the resources that are of a type of asset (a plugin): how the characteristics are named and kept. */
export interface AssetKind {
  /** The characteristic that says which type it is (its value is the category of the type). */
  typeCharacteristic: string;
  /** Where a characteristic keeps its values. */
  valuesKey: 'characteristicValueSpecification' | 'resourceSpecCharacteristicValue';
  /** The prefix of the keys of the texts of the form: CREATE_SERV_SPEC or CREATE_RES_SPEC. */
  i18nPrefix: string;
}

export const SERVICE_ASSET_KIND: AssetKind = { typeCharacteristic: 'Service Type', valuesKey: 'characteristicValueSpecification', i18nPrefix: 'CREATE_SERV_SPEC' };
export const RESOURCE_ASSET_KIND: AssetKind = { typeCharacteristic: 'Resource type', valuesKey: 'resourceSpecCharacteristicValue', i18nPrefix: 'CREATE_RES_SPEC' };

const FILE_CHARACTERISTIC = 'File';
const FILE_CONTROL = 'file';

interface CharacteristicValue {
  value?: unknown;
}

/** A characteristic of a service or a resource specification: the service ones keep their values in one key and the resource ones in the other. */
export interface Characteristic {
  name?: string;
  characteristicValueSpecification?: CharacteristicValue[];
  resourceSpecCharacteristicValue?: CharacteristicValue[];
}

/**
 * What a service or a resource of a type of asset (a plugin) needs besides its general data: the file that the plugin works on, when it
 * asks for one, and the fields that the plugin describes (its metadata). It is kept by the form that owns it, and not by the step that
 * shows it, because the stepper only builds the step that is open.
 *
 * Everything is saved as characteristics of the specification: the type (the category of the plugin), the file (the id of the asset that
 * keeps it, and the file is only uploaded when the specification is saved) and one for each field with a value.
 */
export class AssetTypeDetails {
  type?: AssetType;
  /** The id of the asset that keeps the file the specification already has, shown while no other file is picked. */
  storedFileId = '';
  fileFields: FormField[] = [];
  fileForm: FormGroup = new FormGroup({});
  metadataFields: FormField[] = [];
  metadataForm: FormGroup = new FormGroup({});

  constructor(private readonly kind: AssetKind) {}

  /** The names (lower case) of the characteristics that this holds, which the characteristics editor must not show nor touch. */
  managedNames(): Set<string> {
    if (!this.type) return new Set();
    return new Set([this.kind.typeCharacteristic, FILE_CHARACTERISTIC, ...Object.keys(this.type.form ?? {})].map(name => name.toLowerCase()));
  }

  /** The file that was picked and is not uploaded yet. */
  get pendingFile(): File | null {
    const value = this.fileForm.get(FILE_CONTROL)?.value as unknown;
    const picked = (Array.isArray(value) ? value[0] : value) as { file?: File } | null | undefined;
    return picked?.file ?? null;
  }

  /** The type with what was already saved in the specification (when it has any), or nothing when no type is chosen. */
  select(type: AssetType | undefined, saved: Characteristic[] = []): void {
    this.type = type;
    this.storedFileId = '';
    this.fileFields = [];
    this.fileForm = new FormGroup({});
    this.metadataFields = [];
    this.metadataForm = new FormGroup({});
    if (!type) return;

    const savedValue = (name: string): unknown =>
      saved.find(item => item.name?.toLowerCase() === name.toLowerCase())?.[this.kind.valuesKey]?.[0]?.value;

    if (type.requiresFile) {
      const field: AttachmentFormField = {
        type: 'attachment', name: FILE_CONTROL, label: `${this.kind.i18nPrefix}._asset_file`, required: true, dataCy: 'assetFile',
        deferUpload: true, accept: type.mediaTypes.length > 0 ? type.mediaTypes.join(',') : '*/*', maxFileSize: environment.MAX_FILE_SIZE,
        hint: `${this.kind.i18nPrefix}._asset_file_pending`,
        ...(type.mediaTypes.length > 0 ? { help: { text: `${this.kind.i18nPrefix}._asset_file_help`, params: { types: type.mediaTypes.join(', ') } } } : {}),
        errorMessages: { fileName: `${this.kind.i18nPrefix}._asset_file_name_error`, mediaType: `${this.kind.i18nPrefix}._asset_file_type_error` },
        validators: [(control: AbstractControl): ValidationErrors | null => this.fileNameError(control) ?? this.mediaTypeError(control, type.mediaTypes)],
      };
      this.fileFields = [field];
      this.fileForm = buildFormGroup(this.fileFields);
      const stored = savedValue(FILE_CHARACTERISTIC);
      this.storedFileId = typeof stored === 'string' ? stored : '';
    }

    const definitions = type.form ?? {};
    const order = [...new Set([...(type.formOrder ?? []), ...Object.keys(definitions)])].filter(key => !!definitions[key]);
    this.metadataFields = order.map((key): FormField => {
      const definition = definitions[key];
      const label = definition.label || key;
      const base = { name: key, label, required: !!definition.mandatory && definition.type !== 'checkbox', dataCy: `assetField-${key}` };
      const saved = savedValue(key);
      const defaultValue = saved !== undefined ? saved : definition.default !== undefined ? definition.default : definition.type === 'checkbox' ? false : '';
      switch (definition.type) {
        case 'checkbox':
          return { ...base, type: 'boolean', defaultValue: typeof defaultValue === 'boolean' ? defaultValue : false };
        case 'textarea':
          return { ...base, type: 'textarea', defaultValue, placeholder: definition.placeholder };
        case 'select':
          return {
            ...base, type: 'select', defaultValue, placeholder: `${this.kind.i18nPrefix}._asset_select_placeholder`,
            options: (definition.options ?? []).map(option => ({ value: option.value, label: option.text })),
          };
        default:
          return { ...base, type: 'string', defaultValue, placeholder: definition.placeholder };
      }
    });
    this.metadataForm = buildFormGroup(this.metadataFields);
  }

  /** The file is not needed when the type asks for none, or when the one the specification has is kept. */
  get valid(): boolean {
    if (!this.type) return true;
    if (!this.type.categoryId) return false;
    const fileOk = !this.type.requiresFile || this.pendingFile !== null && this.fileForm.valid || !!this.storedFileId && this.pendingFile === null;
    return fileOk && this.metadataForm.valid;
  }

  markAllAsTouched(): void {
    this.fileForm.markAllAsTouched();
    this.metadataForm.markAllAsTouched();
  }

  /**
   * The characteristics to save: the ones of the specification that this does not hold, then the ones that it holds. `fileId` is the id of the
   * asset that keeps the file (the one uploaded for the pending file, or the stored one).
   */
  characteristics(others: Characteristic[], fileId: string): Characteristic[] {
    const managed = this.managedNames();
    managed.add(this.kind.typeCharacteristic.toLowerCase());
    const kept = others.filter(item => !managed.has((item.name ?? '').toLowerCase()));
    const type = this.type;
    if (!type?.categoryId) return kept;
    const make = (name: string, value: unknown): Characteristic => ({ name, [this.kind.valuesKey]: [{ value }] });
    const own: Characteristic[] = [make(this.kind.typeCharacteristic, type.categoryId)];
    if (type.requiresFile) own.push(make(FILE_CHARACTERISTIC, fileId));
    for (const field of this.metadataFields) {
      const value = this.metadataForm.get(field.name)?.value as unknown;
      if (value !== null && value !== undefined && value !== '') own.push(make(field.name, value));
    }
    return [...kept, ...own];
  }

  /** The backend takes the type that the browser gives the file, and refuses the asset when the plugin has types and it is not one of them. */
  private mediaTypeError(control: AbstractControl, accepted: string[]): ValidationErrors | null {
    const value = control.value as unknown;
    const picked = (Array.isArray(value) ? value[0] : value) as { file?: File } | null | undefined;
    if (picked?.file && accepted.length > 0 && !accepted.some(type => type.toLowerCase() === (picked.file!.type || 'application/octet-stream').toLowerCase())) {
      return { mediaType: true };
    }
    return null;
  }

  private fileNameError(control: AbstractControl): ValidationErrors | null {
    const value = control.value as unknown;
    const picked = (Array.isArray(value) ? value[0] : value) as { file?: File } | null | undefined;
    if (picked?.file && !isValidFileName(picked.file.name)) {
      return { fileName: true };
    }
    return null;
  }
}
