import { Component, Input, OnChanges, OnDestroy, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { startWith, Subscription } from 'rxjs';
import { AbstractControl, FormControl, FormGroup, ValidationErrors } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { Dataset, DATASET_FORMAT_FIELD, DATASET_FORMATS, datasetFileField, fileMediaType, datasetFileUrl, datasetFormat, datasetMediaType, DatasetReplacement, datasetSize, DatasetVisibility, isExternalDataset } from 'src/app/services/dataset.service';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { datasetVisibility } from '../dataset-table';

/** An address the browser can parse, with an http(s) scheme and a host. Without a path (or with only a slash) its path is
 * `/`, which is what the access policy is restricted to. Empty is left to `required`. */
export function httpUrlValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '').trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname ? null : { url: true };
  } catch {
    return { url: true };
  }
}

/** The file of the dataset, only uploaded when the seller saves. */
export const DATASET_FILE_FIELD: FormField = datasetFileField('datasetFile');

/** The address of the dataset, for one the seller serves from their own DSP. */
export const DATASET_URL_FIELD: FormField = {
  type: 'string', name: 'url', label: 'DATASETS._url', required: true, maxLength: 2000, help: 'DATASETS._url_hint',
  placeholder: 'DATASETS._url_placeholder', dataCy: 'datasetUrl', validators: [httpUrlValidator], errorMessages: { url: 'DATASETS._url_invalid' },
};

/** What can be replaced: the file of an uploaded dataset, or the address and the format of one that is not. The controls exist in the
 * form; the panel shows the ones that apply to the dataset. The format is not required: a dataset made before it was kept has none. */
export const DATASET_REPLACE_FIELDS: FormField[] = [
  datasetFileField('datasetReplaceFile'),
  { ...DATASET_URL_FIELD, dataCy: 'datasetReplaceUrl' },
  { ...DATASET_FORMAT_FIELD, required: false, dataCy: 'datasetReplaceFormat' },
];

const FILE_ONLY = DATASET_REPLACE_FIELDS.filter(field => field.name === 'file');
// The address and its format go on one row, like the ones of a new dataset
const URL_ONLY = DATASET_REPLACE_FIELDS.filter(field => field.name === 'url' || field.name === 'format').map(field => ({ ...field, colSpan: field.name === 'url' ? 2 : 1 }));

/** The stored value of the dataset in its form: the file shown in the drop zone like an uploaded one (removing it frees
 * the zone for a new file), or the address. */
export function showStoredDataset(form: FormGroup, dataset?: Dataset): void {
  form.reset();
  if (!dataset) return;
  if (isExternalDataset(dataset)) {
    form.get('url')!.setValue(dataset.url);
    form.get('format')!.setValue(datasetMediaType(dataset.format ?? ''));
  } else {
    form.get('file')!.setValue({ name: datasetFileName(dataset), url: datasetFileUrl(dataset.fileId), attachmentType: dataset.mimeType ?? '' });
  }
}

/** What the seller changed: a newly picked file (it carries the File itself, the stored one is just displayed), or an
 * address other than the stored one. Null when nothing changed. */
export function datasetReplacement(form: FormGroup, dataset?: Dataset): DatasetReplacement | null {
  if (!dataset) return null;
  if (isExternalDataset(dataset)) {
    const url = (form.value.url ?? '').trim();
    const format = (form.value.format ?? '').trim();
    const urlChange = form.get('url')!.valid && url && url !== dataset.url ? { url } : {};
    const formatChange = format && format !== datasetMediaType(dataset.format ?? '') ? { format } : {};
    return Object.keys(urlChange).length || Object.keys(formatChange).length ? { ...urlChange, ...formatChange } : null;
  }
  return form.value.file?.file ? { file: form.value.file.file } : null;
}

/** Name the file had when it was uploaded, or the one it has now. */
export const datasetFileName = (dataset?: Dataset): string => dataset?.originalName || dataset?.filename || '-';

/** The format of a picked file, as it is detected from it: always shown, disabled, because the file service reads it when the file is uploaded.
 * Until there is a file (or when its format is not known) it says so instead of a format. It follows the `file` control of the form. While the
 * control holds the stored file of the dataset, not a picked one, it shows the format the dataset has (`stored`). */
@Component({
    selector: 'app-dataset-file-format',
    imports: [DynamicFormComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<app-dynamic-form class="block" [fields]="fields" [formGroup]="shown" />`
})
export class DatasetFileFormatComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) form!: FormGroup;
  /** The media type of the stored file, shown while the form holds it. */
  @Input() stored = '';

  private readonly cdr = inject(ChangeDetectorRef);
  fields: FormField[] = [];
  readonly shown = new FormGroup({ format: new FormControl('') });
  /** What the form held when the format was last shown: the picked file, the stored one, or nothing. */
  private last: unknown = undefined;
  private subscription?: Subscription;

  ngOnInit(): void {
    const file = this.form.get('file')!;
    this.subscription = file.valueChanges.pipe(startWith(file.value)).subscribe(value => this.follow(value));
  }

  /** The dataset arrives after the panel is shown: its format is shown once it is known. */
  ngOnChanges(): void {
    if (this.subscription) this.follow(this.form.get('file')!.value, true);
  }

  ngOnDestroy(): void { this.subscription?.unsubscribe(); }

  private follow(value: { file?: File } | null | undefined, force = false): void {
    const file = value?.file;
    // A file with no File in it is the stored one
    const held = file ?? (value ? 'stored' : null);
    if (!force && held === this.last) return;
    this.last = held;
    const media = file ? fileMediaType(file) : value ? this.stored : '';
    this.fields = [this.fieldFor(media)];
    this.shown.get('format')!.setValue(media);
    this.cdr.markForCheck();
  }

  /** The select with the known formats, the placeholder as its empty option, and the media type itself when it is not a known one. */
  private fieldFor(media: string): FormField {
    const known = !media || DATASET_FORMATS.some(f => f.value === media);
    const options = [{ value: '', label: 'DATASETS._file_format_placeholder' }, ...DATASET_FORMATS, ...(known ? [] : [{ value: media, label: media }])];
    return { type: 'select', name: 'format', label: 'DATASETS._format', hint: 'DATASETS._file_format_hint', dataCy: 'datasetFileFormat', readonly: true, options, colSpan: 1 } as FormField;
  }
}

/** The stored file of a dataset and the way to replace it, shown where a product or an offer sells one. The parent owns
 * the form (`DATASET_REPLACE_FIELDS` built with buildFormGroup) and sends the new file when it saves. */
@Component({
    selector: 'app-dataset-file-panel',
    imports: [TranslatePipe, DynamicFormComponent, DatasetFileFormatComponent],
    template: `
    <dl data-cy="datasetFileInfo" class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
      @if (external) {
      <div class="sm:col-span-2"><dt class="text-content-muted">{{ 'DATASETS._url' | translate }}</dt><dd class="text-content break-all">{{ dataset?.url }}</dd></div>
      }
      <div><dt class="text-content-muted">{{ 'DATASETS._format' | translate }}</dt><dd class="text-content">{{ format }}</dd></div>
      @if (policyState !== 'editable') {
      <div><dt class="text-content-muted">{{ 'DATASETS._visibility' | translate }}</dt><dd data-cy="datasetVisibilityValue" class="text-content">{{ ('DATASETS._visibility_' + visibility) | translate }}</dd></div>
      }
      @if (!external) {
      @if (!form.value.file?.file) {
      <div><dt class="text-content-muted">{{ 'DATASETS._size' | translate }}</dt><dd class="text-content">{{ size }}</dd></div>
      }
      <div><dt class="text-content-muted">{{ 'DATASETS._checksum' | translate }}</dt><dd class="text-content break-all">{{ dataset?.checksum || '-' }}</dd></div>
      }
    </dl>
    @if (policyState === 'fixed') {
    <p class="text-sm text-content-muted">{{ 'DATASETS._visibility_fixed_hint' | translate }}</p>
    }
    @if (dataset?.incomplete) {
    <p class="text-sm text-content-muted">{{ 'DATASETS._incomplete_hint' | translate }}</p>
    }
    <div class="flex flex-col gap-3 border-t border-line pt-5">
      <h3 class="text-xl font-bold text-content">{{ (external ? 'DATASETS._change_url' : 'DATASETS._replace_file') | translate }}</h3>
      <p class="text-sm text-content-muted">{{ (external ? 'DATASETS._change_url_hint' : 'DATASETS._replace_hint') | translate }}</p>
      <app-dynamic-form class="block" [fields]="fields" [formGroup]="form" [columns]="external ? 3 : 1" />
      @if (!external) {
      <app-dataset-file-format [form]="form" [stored]="storedFormat" />
      }
    </div>
  `,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'flex flex-col gap-5' }
})
export class DatasetFilePanelComponent {
  @Input() dataset?: Dataset;
  @Input({ required: true }) form!: FormGroup;
  /** What the form lets the seller do with the policy of the dataset: nothing (`fixed`), change it where the form asks for it (`editable`, so the
   * summary does not say it), or nothing because the product is published (`locked`, which the form says once). */
  @Input() policyState: 'fixed' | 'editable' | 'locked' = 'fixed';

  /** Only the field that applies to the dataset */
  get fields(): FormField[] {
    return this.external ? URL_ONLY : FILE_ONLY;
  }
  get external(): boolean { return !!this.dataset && isExternalDataset(this.dataset); }

  get visibility(): DatasetVisibility { return this.dataset ? datasetVisibility(this.dataset) : 'private'; }
  get fileName(): string { return datasetFileName(this.dataset); }
  get format(): string { return this.dataset ? datasetFormat(this.dataset) : '-'; }
  /** The media type the stored file has, for the format shown next to the file. */
  get storedFormat(): string { return this.dataset ? datasetMediaType(this.dataset.format ?? this.dataset.mimeType ?? '') : ''; }
  get size(): string { return this.dataset ? datasetSize(this.dataset) : '-'; }
}
