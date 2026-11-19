import { HttpClient, HttpErrorResponse, HttpEvent, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { lastValueFrom, map, Observable } from 'rxjs';
import { FormField, OptionCardOption } from 'src/app/models/formFields/form-field.model';
import { fetchAllPages } from 'src/app/models/pagination.model';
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

/** The same choice with a last card to reuse a dataset the seller already has, for the forms that sell one. A file is only offered
 * when the marketplace has a file service; the choice is read when used, which is after /config has loaded. */
export function datasetSourceFieldWithExisting(filesEnabled: boolean): FormField {
  const options: OptionCardOption[] = [
    ...DATASET_SOURCE_OPTIONS.filter(option => filesEnabled || option.value === 'url'),
    { value: 'existing', icon: 'database', label: 'DATASETS._source_existing', badge: 'DATASETS._source_existing_badge', description: 'DATASETS._source_existing_hint' },
  ];
  // All the cards in one row
  return { ...DATASET_SOURCE_FIELD, defaultValue: filesEnabled ? 'file' : 'url', options, columns: options.length as 2 | 3 } as FormField;
}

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
  /** Where the data is, for a dataset that is not uploaded: the seller serves it from their own DSP. */
  url?: string;
}

/** The characteristic that makes a service specification the dataset a seller serves from their own DSP: its address. */
export const DATASET_URL_CHARACTERISTIC = 'datasetUrl';

/** The characteristic that makes a service specification the dataset of a file the marketplace keeps: the id of the file. */
export const DATASET_FILE_CHARACTERISTIC = 'fileId';

/** True for a service specification that is a dataset: it has the characteristic of its address or the one of its file. */
export const isDatasetServiceSpec = (spec: any): boolean =>
  (spec?.specCharacteristic ?? []).some((characteristic: any) =>
    characteristic?.name === DATASET_URL_CHARACTERISTIC || characteristic?.name === DATASET_FILE_CHARACTERISTIC);

/** The ids of the specifications a product references that can be its dataset: a service (the older datasets that are a file are resources). */
export const datasetReferenceIds = (productSpec: any): string[] =>
  [...(productSpec?.resourceSpecification ?? []), ...(productSpec?.serviceSpecification ?? [])]
    .map((reference: any) => reference?.id)
    .filter((id: any): id is string => typeof id === 'string' && id !== '');

/** How a product references its dataset: by the kind of specification the id says it is (a service, or a resource for the older datasets that are a file). */
export const datasetReference = (dataset: Dataset): { resourceSpecification: any[]; serviceSpecification: any[] } => {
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
  url?: string;
}

export const DATASET_ACCEPTED_TYPES = ['text/csv', 'application/json'];
export const DATASET_ACCEPT_ATTR = '.csv,.json,text/csv,application/json';

/** The largest dataset file. It is configured in the proxy and arrives with /config, so it is read when used, never at load. */
export function datasetMaxSizeBytes(): number {
  return environment.DATASET_MAX_SIZE_BYTES;
}

/** The file field of a dataset form. The limit is read when the field is rendered, which is after /config has loaded. */
export function datasetFileField(dataCy: string): FormField {
  return {
    type: 'attachment', name: 'file', label: 'DATASETS._file', required: true, deferUpload: true, previewable: true,
    accept: DATASET_ACCEPT_ATTR, hint: 'DATASETS._file_hint', dataCy,
    get maxFileSize() { return datasetMaxSizeBytes(); },
    get hintParams() { return { size: `${Math.round(datasetMaxSizeBytes() / (1024 * 1024))} MB` }; },
  };
}

/** CSV/JSON from the mime type, else from the file extension; '-' when neither is known. */
export function datasetFormat(dataset: Dataset): string {
  if (dataset.mimeType === 'application/json') return 'JSON';
  if (dataset.mimeType === 'text/csv') return 'CSV';
  if (dataset.mimeType) return dataset.mimeType;
  const name = dataset.originalName || dataset.filename || '';
  const extension = name.includes('.') ? name.split('.').pop()!.toUpperCase() : '';
  return extension || '-';
}

/** The id the seller's custom policy must carry in its `odrl:uid`: it ties the policy to its dataset. Only the
 * last segment of the id (its uuid) is used, to keep the uid short; the proxy matches on the same. */
export function datasetPolicyUid(datasetId: string): string {
  return `urn:policy:dataset:${datasetId.slice(datasetId.lastIndexOf(':') + 1)}`;
}

/** Where the owner reads the file of a dataset, whatever its visibility: through the proxy, which checks the dataset is theirs.
 * It answers ranges, so a part of it can be asked for. */
export function datasetFileUrl(id: string): string {
  return `${environment.BASE_URL}/dataset/${encodeURIComponent(id)}/file`;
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

@Injectable({
  providedIn: 'root'
})
export class DatasetService {

  private readonly API = `${environment.BASE_URL}/dataset`;

  constructor(private http: HttpClient) { }

  list(offset = 0, limit = 20): Observable<Dataset[]> {
    return this.http.get<Dataset[]>(`${this.API}?offset=${offset}&limit=${limit}`);
  }

  /** Every dataset of the organization: the endpoint has no total, so pages are read until one comes back short. */
  listAll(): Promise<Dataset[]> {
    return fetchAllPages<Dataset>(async ({ limit, offset }) => {
      const items = await lastValueFrom(this.list(offset, limit));
      return { items, total: items.length < limit ? offset + items.length : offset + items.length + 1 };
    });
  }

  get(id: string): Observable<Dataset> {
    return this.http.get<Dataset>(`${this.API}/${encodeURIComponent(id)}`);
  }

  /**
   * Text fields go before the file: the proxy rejects the request otherwise (FormData keeps insertion order).
   * Emits HttpEvents so the caller can show upload progress; the last one is the HttpResponse<Dataset>.
   * A dataset that is not uploaded goes with its `url` and no file.
   */
  create(data: DatasetCreate, file?: File): Observable<HttpEvent<Dataset>> {
    const form = new FormData();
    form.append('name', data.name);
    if (data.description) {
      form.append('description', data.description);
    }
    if (data.version) {
      form.append('version', data.version);
    }
    if (data.visibility) {
      form.append('visibility', data.visibility);
    }
    if (data.url) {
      form.append('url', data.url);
    }
    if (file) {
      form.append('file', file);
    }

    return this.http.post<Dataset>(this.API, form, { reportProgress: true, observe: 'events' });
  }

  /** Only the file goes in the body: any other field is a 400. The version is changed through the resource API. */
  replaceFile(id: string, file: File): Observable<HttpEvent<Dataset>> {
    const form = new FormData();
    form.append('file', file);

    return this.http.put<Dataset>(`${this.API}/${encodeURIComponent(id)}/file`, form, {
      reportProgress: true,
      observe: 'events'
    });
  }

  /** Only the address goes in the body: it is the one thing of a dataset that is not uploaded that can change. */
  updateUrl(id: string, url: string): Observable<Dataset> {
    return this.http.patch<Dataset>(`${this.API}/${encodeURIComponent(id)}`, { url });
  }

  /** The new file or the new address, in the shape of an upload so that one handler shows the progress of both. */
  replace(id: string, replacement: DatasetReplacement): Observable<HttpEvent<Dataset>> {
    if (replacement.file) {
      return this.replaceFile(id, replacement.file);
    }
    return this.updateUrl(id, replacement.url!).pipe(map(body => new HttpResponse<Dataset>({ body })));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.API}/${encodeURIComponent(id)}`);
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
