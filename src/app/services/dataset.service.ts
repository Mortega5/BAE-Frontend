import { HttpErrorResponse, HttpEvent, HttpEventType, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, concatMap, defer, from, lastValueFrom, map, Observable, of, switchMap, throwError } from 'rxjs';
import { FormField, OptionCardOption } from 'src/app/models/formFields/form-field.model';
import { fetchAllPages } from 'src/app/models/pagination.model';
import { fileContentUrl, FileService, StoredFile } from 'src/app/services/file.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import type { CharacteristicSpecification, ServiceSpecification, ServiceSpecification_Create } from 'src/app/models/tmf/service-catalog';
import { environment } from 'src/environments/environment';

/** How a dataset is made: a file the marketplace keeps (only when it has a file service), or the address where the seller serves it.
 * A product can also sell one the seller already has, which makes no dataset. */
export type DatasetSource = 'file' | 'url' | 'existing';

const DATASET_SOURCE_OPTIONS: OptionCardOption[] = [
  { value: 'file', icon: 'cloud', label: 'DATASETS._source_file', badge: 'DATASETS._source_file_badge', description: 'DATASETS._source_file_hint' },
  { value: 'url', icon: 'server', label: 'DATASETS._source_url', badge: 'DATASETS._source_url_badge', description: 'DATASETS._source_url_hint' },
];

/** What a dataset is made from, to choose when the marketplace has a file service: without one it is always an address. */
export const DATASET_SOURCE_FIELD: FormField = {
  type: 'optionCards', name: 'source', label: 'DATASETS._source', required: true, defaultValue: 'file', dataCy: 'datasetSource',
  options: DATASET_SOURCE_OPTIONS,
};

/** The same choice with a last card to reuse a dataset the seller already has, for the forms that sell one (`existingHint` says what reusing
 * it does there). A file is only offered
 * when the marketplace has a file service; the choice is read when used, which is after /config has loaded. */
export function datasetSourceFieldWithExisting(filesEnabled: boolean, existingHint = 'DATASETS._source_existing_hint'): FormField {
  const options: OptionCardOption[] = [
    ...DATASET_SOURCE_OPTIONS.filter(option => filesEnabled || option.value === 'url'),
    { value: 'existing', icon: 'database', label: 'DATASETS._source_existing', badge: 'DATASETS._source_existing_badge', description: existingHint },
  ];
  // All the cards in one row
  return { ...DATASET_SOURCE_FIELD, defaultValue: filesEnabled ? 'file' : 'url', options, columns: options.length as 2 | 3 } as FormField;
}

/** The formats a seller can say the data of an address is in: a file gets its own from what the file service detects. */
export const DATASET_FORMATS: { value: string; label: string }[] = [
  { value: 'text/csv', label: 'CSV' },
  { value: 'text/tab-separated-values', label: 'TSV' },
  { value: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Excel (XLSX)' },
  { value: 'application/vnd.apache.parquet', label: 'Parquet' },
  { value: 'application/json', label: 'JSON' },
  { value: 'application/ld+json', label: 'NGSI-LD' },
  { value: 'application/geo+json', label: 'GeoJSON' },
  { value: 'application/xml', label: 'XML' },
  { value: 'application/yaml', label: 'YAML' },
  { value: 'text/turtle', label: 'Turtle (RDF)' },
  { value: 'application/rdf+xml', label: 'RDF/XML' },
  { value: 'text/plain', label: 'Plain text' },
];

/** The media type of a format as it is stored; what is not a known one (an older dataset kept its label, a file keeps what was detected) stays as it is. */
export function datasetMediaType(format: string): string {
  const value = format.trim();
  const known = DATASET_FORMATS.find(f => f.label.toLowerCase() === value.toLowerCase());
  return known ? known.value : value;
}

const EXTENSION_MEDIA_TYPES: Record<string, string> = {
  csv: 'text/csv', tsv: 'text/tab-separated-values', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  parquet: 'application/vnd.apache.parquet', json: 'application/json', jsonld: 'application/ld+json', geojson: 'application/geo+json',
  xml: 'application/xml', yaml: 'application/yaml', yml: 'application/yaml', ttl: 'text/turtle', rdf: 'application/rdf+xml', txt: 'text/plain',
};

/** The formats the files of a dataset can be, as the seller reads them (CSV, JSON...), from the types the proxy accepts (extensions and media
 * types, as the `accept` of a file input). The same format given by its extension and by its media type is said once. */
export function datasetAcceptedFormats(accept: string = datasetAcceptAttr()): string {
  const labels = new Set<string>();
  for (const token of accept.split(',').map(t => t.trim()).filter(Boolean)) {
    const media = token.startsWith('.') ? EXTENSION_MEDIA_TYPES[token.slice(1).toLowerCase()] ?? '' : token.toLowerCase();
    labels.add(DATASET_FORMATS.find(f => f.value === media)?.label ?? (token.startsWith('.') ? token.slice(1).toUpperCase() : token));
  }
  return [...labels].join(', ');
}

/** The media type the browser (or else the extension) says a picked file has. */
export function fileMediaType(file: File): string {
  if (file.type) return file.type.split(';')[0].trim().toLowerCase();
  const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  return EXTENSION_MEDIA_TYPES[extension] ?? '';
}

/** The name a seller or a buyer reads for a stored format: the friendly one when the media type is a known one, else the value itself. */
export function datasetFormatLabel(format: string): string {
  const value = format.trim();
  const media = value.split(';')[0].trim().toLowerCase();
  return DATASET_FORMATS.find(f => f.value === media)?.label ?? value;
}

/** Which format a dataset made from an address has: the seller's choice. */
export const DATASET_FORMAT_FIELD: FormField = {
  type: 'select', name: 'format', label: 'DATASETS._format', required: true, help: 'DATASETS._format_hint', dataCy: 'datasetFormat',
  options: [{ value: '', label: 'DATASETS._format_placeholder' }, ...DATASET_FORMATS.map(format => ({ value: format.value, label: format.label }))],
  defaultValue: '', colSpan: 1
} as FormField;

export type DatasetVisibility = 'private' | 'public' | 'custom';
export const DATASET_VISIBILITIES: DatasetVisibility[] = ['private', 'public', 'custom'];

export interface Dataset {
  id: string;
  name: string;
  description?: string;
  version: string;
  lifecycleStatus: string;
  /** Who can read the file; fixed at upload. Missing (an old proxy) means private. */
  visibility: DatasetVisibility;
  /** What the data is (CSV, JSON...): detected from the file when it is uploaded, or the one the seller chose for an address. Datasets made
   * before it was kept have none. */
  format?: string;
  fileId: string;
  /** Name the file had when it was uploaded; not updated when the file is replaced */
  filename: string;
  /** The next five come from the file service on every read and are missing when it cannot be reached */
  checksum?: string;
  url?: string;
  size?: number;
  mimeType?: string;
  originalName?: string;
  incomplete?: boolean;
}

export interface DatasetCreate {
  name: string;
  description?: string;
  version?: string;
  visibility?: DatasetVisibility;
  /** What the data of an address is; a file is read for it. */
  format?: string;
  /** Where the data is, for a dataset that is not uploaded: the seller serves it from their own DSP. */
  url?: string;
}

/** The characteristic that makes a service specification the dataset a seller serves from their own DSP: its address. */
export const DATASET_URL_CHARACTERISTIC = 'datasetUrl';

/** The characteristic that makes a service specification the dataset of a file the marketplace keeps: the id of the file. */
export const DATASET_FILE_CHARACTERISTIC = 'fileId';

/** True for a service specification that is a dataset: it has the characteristic of its address or the one of its file. */
export const isDatasetServiceSpec = (spec: Pick<ServiceSpecification, 'specCharacteristic'> | null | undefined): boolean =>
  (spec?.specCharacteristic ?? []).some(characteristic =>
    characteristic?.name === DATASET_URL_CHARACTERISTIC || characteristic?.name === DATASET_FILE_CHARACTERISTIC);

/** The ids of the specifications a product references that can be its dataset: a service (the older datasets that are a file are resources). */
export const datasetReferenceIds = (productSpec: { resourceSpecification?: { id?: string }[]; serviceSpecification?: { id?: string }[] } | null | undefined): string[] =>
  [...(productSpec?.resourceSpecification ?? []), ...(productSpec?.serviceSpecification ?? [])]
    .map(reference => reference?.id)
    .filter((id): id is string => typeof id === 'string' && id !== '');

/** How a product references its dataset: by the kind of specification the id says it is (a service, or a resource for the older datasets that are a file). */
export const datasetReference = (dataset: Dataset): { resourceSpecification: { id: string; href: string }[]; serviceSpecification: { id: string; href: string }[] } => {
  const reference = [{ id: dataset.id, href: dataset.id }];
  return dataset.id.includes(':service-specification:')
    ? { resourceSpecification: [], serviceSpecification: reference }
    : { resourceSpecification: reference, serviceSpecification: [] };
};

/** A dataset made from an address instead of a file: the file service has nothing of it, so it has no file id. */
export const isExternalDataset = (dataset: Dataset): boolean => !dataset.fileId && !!dataset.url;

/** What a seller changes in a dataset: the new file, or the new address of one that is not uploaded. */
export interface DatasetReplacement {
  file?: File;
  /** The new format of one that is not uploaded; a file is read for it. */
  format?: string;
  url?: string;
}

/** The types of file a dataset can be, in the form of the `accept` of a file input. It is configured in the proxy and arrives with /config, so it is read when used, never at load. */
export function datasetAcceptAttr(): string {
  return environment.DATASET_ACCEPT;
}

/** The largest dataset file. It is configured in the proxy and arrives with /config, so it is read when used, never at load. */
export function datasetMaxSizeBytes(): number {
  return environment.DATASET_MAX_SIZE_BYTES;
}

/** The file field of a dataset form. The limit is read when the field is rendered, which is after /config has loaded. */
export function datasetFileField(dataCy: string): FormField {
  return {
    type: 'attachment', name: 'file', label: 'DATASETS._file', required: true, deferUpload: true, previewable: true,
    hint: 'DATASETS._file_hint', dataCy,
    get accept() { return datasetAcceptAttr(); },
    get maxFileSize() { return datasetMaxSizeBytes(); },
    get hintParams() { return { size: `${Math.round(datasetMaxSizeBytes() / (1024 * 1024))} MB`, types: datasetAcceptedFormats() }; },
  };
}

/** The format to show: the friendly name of the stored media type, else of the file's, else the file extension; '-' when none is known. */
export function datasetFormat(dataset: Dataset): string {
  if (dataset.format) return datasetFormatLabel(dataset.format);
  if (dataset.mimeType) return datasetFormatLabel(dataset.mimeType);
  const name = dataset.originalName || dataset.filename || '';
  const extension = name.includes('.') ? name.split('.').pop()!.toUpperCase() : '';
  return extension || '-';
}

/** The id the seller's custom policy must carry in its `odrl:uid`: it ties the policy to its dataset. Only the
 * last segment of the id (its uuid) is used, to keep the uid short; the proxy matches on the same. */
export function datasetPolicyUid(datasetId: string): string {
  return `urn:policy:dataset:${datasetId.slice(datasetId.lastIndexOf(':') + 1)}`;
}

/** Where the owner reads the file of a dataset, whatever its visibility: through the proxy, which checks the file is theirs.
 * It answers ranges, so a part of it can be asked for. */
export function datasetFileUrl(fileId: string): string {
  return fileContentUrl(fileId);
}

export function datasetSize(dataset: Dataset): string {
  const bytes = dataset.size;
  if (bytes == null) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const DATASET_ERROR_KEYS: Record<number, string> = {
  400: 'DATASETS._error_generic',
  403: 'DATASETS._error_seller_required',
  404: 'DATASETS._error_not_found',
  409: 'DATASETS._error_in_use',
  413: 'DATASETS._error_too_large',
  415: 'DATASETS._error_type_not_accepted'
};

export interface DatasetError {
  /** Translation key to show */
  key: string;
  /** Server message, when the status is one where it is shown as is (422, 502, 409) */
  message?: string;
}

const FILENAME_CHARACTERISTIC = 'filename';
const FILE_URL_CHARACTERISTIC = 'fileUrl';
const VISIBILITY_CHARACTERISTIC = 'visibility';
export const FORMAT_CHARACTERISTIC = 'datasetFormat';
const DEFAULT_VERSION = '1.0';
const METADATA_CONCURRENCY = 5;
const INACTIVE_PRODUCT_STATES = ['retired', 'obsolete'];

const serviceCharacteristic = (name: string, value: string) => ({
  name,
  valueType: 'string',
  configurable: false,
  characteristicValueSpecification: [{ isDefault: true, value }],
});

const characteristicValue = (spec: Pick<ServiceSpecification, 'specCharacteristic'> | null | undefined, name: string): string | undefined => {
  const found = (spec?.specCharacteristic ?? []).find(characteristic => characteristic?.name === name);
  const value = found?.characteristicValueSpecification?.[0]?.value;
  return typeof value === 'string' ? value : undefined;
};

/** The error the portal answers itself, in the shape of the ones the APIs answer, so one handler maps both. */
const datasetError = (status: number, message?: string) => new HttpErrorResponse({ status, error: message ? { error: message } : undefined });

/** The format of a file the file service has, stored as the media type it detected (the extension's when it detected none). */
const formatOfFile = (stored: StoredFile): string => {
  if (stored.mimeType) return stored.mimeType;
  const label = datasetFormat({ originalName: stored.originalName } as Dataset);
  return datasetMediaType(label);
};

/** The characteristics of a specification with one set, replacing it or adding it. */
const withCharacteristic = (spec: Pick<ServiceSpecification, 'specCharacteristic'>, name: string, value: string): CharacteristicSpecification[] => {
  const characteristics: CharacteristicSpecification[] = spec.specCharacteristic ?? [];
  return characteristics.some(characteristic => characteristic?.name === name)
    ? characteristics.map(characteristic => characteristic?.name === name ? serviceCharacteristic(name, value) : characteristic)
    : [...characteristics, serviceCharacteristic(name, value)];
};

/** Where the path of an address is, which the access policy of a dataset served by the seller is restricted to. */
const pathnameOf = (url: string): string => {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
};

/** The datasets are service specifications the portal writes: a dataset made from a file points at the file the proxy keeps, and one
 * made from an address has it. The proxy only keeps the files behind their owner (see FileService); which datasets exist, who can read them
 * and the product that sells them are the portal's, like with any other service. */
@Injectable({
  providedIn: 'root'
})
export class DatasetService {
  private files = inject(FileService);
  private servSpecs = inject(ServiceSpecServiceService);
  private prodSpecs = inject(ProductSpecServiceService);
  private localStorage = inject(LocalStorageService);


  /** The organization the seller is acting as. */
  private partyId(): string {
    const info = this.localStorage.getValidLoginInfo();
    if (!info) return '';
    if (info.logged_as === info.id) return info.partyId;
    return info.organizations?.find((organization: { id: string }) => organization.id === info.logged_as)?.partyId ?? '';
  }

  /** The dataset a service specification is, completed with what the file service knows of its file; without it (the file service
   * cannot be reached) the dataset is flagged as incomplete. */
  private toDataset(spec: ServiceSpecification, stored?: StoredFile | null): Dataset {
    const view: Omit<Dataset, 'fileId' | 'filename'> = {
      id: spec.id!,
      name: spec.name!,
      description: spec.description,
      version: spec.version!,
      lifecycleStatus: spec.lifecycleStatus!,
      visibility: (characteristicValue(spec, VISIBILITY_CHARACTERISTIC) as DatasetVisibility | undefined) ?? 'private',
      format: characteristicValue(spec, FORMAT_CHARACTERISTIC),
    };
    const fileId = characteristicValue(spec, DATASET_FILE_CHARACTERISTIC);
    if (!fileId) {
      // Served by the seller: there is no file, so nothing to ask the file service and nothing missing
      return { ...view, url: characteristicValue(spec, DATASET_URL_CHARACTERISTIC) } as Dataset;
    }
    const withFile = { ...view, fileId, filename: characteristicValue(spec, FILENAME_CHARACTERISTIC) };
    if (!stored) return { ...withFile, incomplete: true } as Dataset;
    return { ...withFile, url: stored.url, checksum: stored.checksum, size: stored.size, mimeType: stored.mimeType, originalName: stored.originalName } as Dataset;
  }

  private async withMetadata(specs: ServiceSpecification[]): Promise<Dataset[]> {
    const datasets: Dataset[] = [];
    for (let i = 0; i < specs.length; i += METADATA_CONCURRENCY) {
      datasets.push(...await Promise.all(specs.slice(i, i + METADATA_CONCURRENCY).map(async spec => {
        const fileId = characteristicValue(spec, DATASET_FILE_CHARACTERISTIC);
        if (!fileId) return this.toDataset(spec);
        return this.toDataset(spec, await lastValueFrom(this.files.get(fileId)).catch(() => null));
      })));
    }
    return datasets;
  }

  /** The active datasets of the organization. They are asked by what makes a service specification a dataset, a file or an address, so
   * the pages of each are read until one comes back short. */
  async listAll(): Promise<Dataset[]> {
    const partyId = this.partyId();
    const ofKind = (characteristic: string) => fetchAllPages<ServiceSpecification>(params =>
      this.servSpecs.getServiceSpecByUserPaged(params, { 'specCharacteristic.name': characteristic }, ['Launched'], partyId));
    const [files, addresses] = await Promise.all([ofKind(DATASET_FILE_CHARACTERISTIC), ofKind(DATASET_URL_CHARACTERISTIC)]);
    return this.withMetadata([...files, ...addresses].filter(spec => isDatasetServiceSpec(spec)));
  }

  /** The dataset, when it is an active one of the organization; anything else answers as if it did not exist. */
  get(id: string): Observable<Dataset> {
    return defer(() => from(this.getOwnedSpec(id).then(spec => this.withMetadata([spec]).then(([dataset]) => dataset))));
  }

  private async getOwnedSpec(id: string): Promise<ServiceSpecification> {
    // A dataset is a service specification; the ones the product references that are another kind cannot be one
    if (!id.includes(':service-specification:')) throw datasetError(404);
    const spec = await this.servSpecs.getServSpecById(id);
    const owned = (spec?.relatedParty ?? []).some(party => party?.id === this.partyId());
    if (!isDatasetServiceSpec(spec) || !owned || String(spec.lifecycleStatus ?? '').toLowerCase() !== 'launched') throw datasetError(404);
    return spec;
  }

  /**
   * A file is uploaded first and then its specification is made; if that fails the file is removed again, as it would be unreachable.
   * Emits HttpEvents so the caller can show upload progress; the last one is the HttpResponse<Dataset>.
   * A dataset that is not uploaded goes with its `url` and no file.
   */
  create(data: DatasetCreate, file?: File): Observable<HttpEvent<Dataset>> {
    const visibility = data.visibility ?? 'private';
    if (!file) {
      return this.servSpecs.postServSpec(this.newSpec(data, [
        serviceCharacteristic(DATASET_URL_CHARACTERISTIC, data.url ?? ''),
        serviceCharacteristic(VISIBILITY_CHARACTERISTIC, visibility),
        ...(data.format ? [serviceCharacteristic(FORMAT_CHARACTERISTIC, data.format)] : []),
      ])).pipe(map(spec => new HttpResponse<Dataset>({ body: this.toDataset(spec), status: 201 })));
    }
    // A custom dataset is a private file whose policy is written by the seller
    return this.files.upload(file, visibility === 'public' ? 'public' : 'private').pipe(
      concatMap((event): Observable<HttpEvent<Dataset>> => {
        if (event.type !== HttpEventType.Response) return of(event as HttpEvent<Dataset>);
        const stored = event.body as StoredFile;
        return this.servSpecs.postServSpec(this.newSpec(data, [
          serviceCharacteristic(DATASET_FILE_CHARACTERISTIC, stored.fileId),
          serviceCharacteristic(FILENAME_CHARACTERISTIC, stored.originalName ?? ''),
          serviceCharacteristic(VISIBILITY_CHARACTERISTIC, visibility),
          serviceCharacteristic(FORMAT_CHARACTERISTIC, formatOfFile(stored)),
          ...(stored.url ? [serviceCharacteristic(FILE_URL_CHARACTERISTIC, stored.url)] : []),
        ])).pipe(
          map(spec => new HttpResponse<Dataset>({ body: this.toDataset(spec, stored), status: 201 })),
          catchError(error => this.files.remove(stored.fileId).pipe(
            catchError(() => of(undefined)),
            switchMap(() => throwError(() => error)),
          )),
        );
      }),
    );
  }

  private newSpec(data: DatasetCreate, specCharacteristic: CharacteristicSpecification[]): ServiceSpecification_Create {
    return {
      name: data.name,
      description: data.description ?? '',
      version: data.version || DEFAULT_VERSION,
      lifecycleStatus: 'Launched',
      isBundle: false,
      specCharacteristic,
      relatedParty: [{ id: this.partyId(), role: environment.SELLER_ROLE, '@referredType': '' }],
    };
  }

  /** Only the file goes: the id, the address and so the policies that name it stay. */
  replaceFile(id: string, file: File): Observable<HttpEvent<Dataset>> {
    return defer(() => from(this.getOwnedSpec(id))).pipe(
      switchMap(spec => {
        const fileId = characteristicValue(spec, DATASET_FILE_CHARACTERISTIC);
        if (!fileId) return throwError(() => datasetError(422, 'The dataset has no file: change its url instead'));
        return this.files.replace(fileId, file).pipe(
          concatMap((event): Observable<HttpEvent<Dataset>> => {
            if (event.type !== HttpEventType.Response) return of(event as HttpEvent<Dataset>);
            const stored = event.body as StoredFile;
            const format = formatOfFile(stored);
            // The new content may be of another format: the one of the dataset follows it
            if (datasetMediaType(characteristicValue(spec, FORMAT_CHARACTERISTIC) ?? '') === format) {
              return of(new HttpResponse<Dataset>({ body: this.toDataset(spec, stored) }));
            }
            return this.servSpecs.updateServSpec({ specCharacteristic: withCharacteristic(spec, FORMAT_CHARACTERISTIC, format) }, id).pipe(
              map(updated => new HttpResponse<Dataset>({ body: this.toDataset(updated, stored) })),
            );
          }),
        );
      }),
    );
  }

  /** What of a dataset made from an address changes: its address and its format. While a product that is not retired sells it the path of the
   * address cannot change, because the policy of the product names it and a product cannot change its policy. */
  updateExternal(id: string, change: { url?: string; format?: string }): Observable<Dataset> {
    return defer(() => from((async () => {
      const spec = await this.getOwnedSpec(id);
      if (characteristicValue(spec, DATASET_FILE_CHARACTERISTIC)) throw datasetError(422, 'Only a dataset made from a url can change its url or its format: replace its file instead');
      let specCharacteristic: CharacteristicSpecification[] = spec.specCharacteristic ?? [];
      if (change.url !== undefined) {
        const stored = characteristicValue(spec, DATASET_URL_CHARACTERISTIC) ?? '';
        if (pathnameOf(change.url) !== pathnameOf(stored)) {
          const selling = await this.productsSelling(id);
          if (selling.length > 0) {
            throw datasetError(409, `The path of the url cannot change while product specifications that are not retired sell the dataset: ${selling.map(product => product.id).join(', ')}`);
          }
        }
        specCharacteristic = withCharacteristic({ specCharacteristic }, DATASET_URL_CHARACTERISTIC, change.url);
      }
      if (change.format !== undefined) specCharacteristic = withCharacteristic({ specCharacteristic }, FORMAT_CHARACTERISTIC, change.format);
      return this.toDataset(await lastValueFrom(this.servSpecs.updateServSpec({ specCharacteristic }, id)));
    })()));
  }

  /** Whether the policy of the dataset is the one the system makes (`private`) or the seller's own (`custom`): both are read only by who bought it. A public
   * dataset has no policy, and one that is private cannot become public, since its file is kept apart. */
  setVisibility(id: string, visibility: 'private' | 'custom'): Observable<Dataset> {
    return defer(() => from((async () => {
      const spec = await this.getOwnedSpec(id);
      if ((characteristicValue(spec, VISIBILITY_CHARACTERISTIC) ?? 'private') === 'public') throw datasetError(422, 'The policy of a public dataset cannot be changed');
      const specCharacteristic = withCharacteristic({ specCharacteristic: spec.specCharacteristic ?? [] }, VISIBILITY_CHARACTERISTIC, visibility);
      return this.toDataset(await lastValueFrom(this.servSpecs.updateServSpec({ specCharacteristic }, id)));
    })()));
  }

  /** Only the address changes: it is the one thing of a dataset that is not uploaded that can, with its format. */
  updateUrl(id: string, url: string): Observable<Dataset> {
    return this.updateExternal(id, { url });
  }

  /** The new file or the new address, in the shape of an upload so that one handler shows the progress of both. */
  replace(id: string, replacement: DatasetReplacement): Observable<HttpEvent<Dataset>> {
    if (replacement.file) {
      return this.replaceFile(id, replacement.file);
    }
    return this.updateExternal(id, { url: replacement.url, format: replacement.format }).pipe(map(body => new HttpResponse<Dataset>({ body })));
  }

  /** The product specifications of the organization that sell the dataset and are not retired or obsolete. */
  private async productsSelling(datasetId: string): Promise<ProductSpecification[]> {
    const products = await this.prodSpecs.getProdSpecsSelling(datasetId, this.partyId());
    return products.filter(product => !INACTIVE_PRODUCT_STATES.includes(String(product.lifecycleStatus ?? '').toLowerCase()));
  }

  /** Removes the file and retires the specification, unless a product still sells it. */
  remove(id: string): Observable<void> {
    return defer(() => from((async () => {
      const spec = await this.getOwnedSpec(id);
      const selling = await this.productsSelling(id);
      if (selling.length > 0) {
        throw datasetError(409, `The dataset is sold by product specifications that are not retired: ${selling.map(product => product.id).join(', ')}`);
      }
      const fileId = characteristicValue(spec, DATASET_FILE_CHARACTERISTIC);
      if (fileId) await lastValueFrom(this.files.remove(fileId));
      try {
        await lastValueFrom(this.servSpecs.updateServSpec({ lifecycleStatus: 'Retired' }, id));
      } catch {
        throw datasetError(502, 'The file was deleted but the dataset could not be retired; repeat the request');
      }
    })()));
  }

  /** Maps a failed dataset request to a translation key (plus the server message when it is meant to be shown). */
  static toError(err: unknown): DatasetError {
    const status = err instanceof HttpErrorResponse ? err.status : 0;
    const message: string | undefined = err instanceof HttpErrorResponse ? err.error?.error : undefined;

    if (status === 422) {
      return { key: 'DATASETS._error_invalid_content', message };
    }
    if (status === 502) {
      return { key: 'DATASETS._error_upstream', message };
    }
    if (status === 409) {
      return { key: DATASET_ERROR_KEYS[409], message };
    }
    return { key: DATASET_ERROR_KEYS[status] ?? 'DATASETS._error_generic' };
  }
}
