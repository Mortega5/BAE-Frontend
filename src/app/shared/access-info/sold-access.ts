import { ApiOperation } from 'src/app/models/api-access.model';
import { isApiSpec, readApiDefinition, StoredSpec } from 'src/app/services/api.service';
import { DATASET_URL_CHARACTERISTIC, FORMAT_CHARACTERISTIC } from 'src/app/services/dataset.service';

/** What a product sells that is read at an address: a dataset or an API. */
export type SoldAccessKind = 'dataset' | 'api';

export interface SoldAccess {
  kind: SoldAccessKind;
  url: string;
  /** What can be done at the address; only an API has them */
  operations: ApiOperation[];
  /** The format of the data, when the seller said it (only a dataset has one) */
  format?: string;
  /** The OpenAPI document of an API, when the seller gave one */
  openApiUrl?: string;
}

/** The characteristic of a dataset that is a file that keeps where the file is read from (the proxy writes it). */
const FILE_URL_CHARACTERISTIC = 'fileUrl';

/** A resource specification, as far as the address of its file is read from it. */
interface StoredResourceSpec {
  name?: string;
  resourceSpecCharacteristic?: { name?: string; resourceSpecCharacteristicValue?: { value?: unknown }[] }[];
}

const httpUrl = (value: unknown): string | null => (typeof value === 'string' && /^https?:\/\//i.test(value) ? value : null);

/** The address of a dataset: where the seller serves it from their own DSP, or where its file is read from. */
export function datasetUrlOf(service: StoredSpec | null | undefined): string | null {
  const characteristics = service?.specCharacteristic ?? [];
  const characteristic = characteristics.find((c) => c?.name === DATASET_URL_CHARACTERISTIC)
    ?? characteristics.find((c) => c?.name === FILE_URL_CHARACTERISTIC);
  return httpUrl(characteristic?.characteristicValueSpecification?.[0]?.value);
}

/** The format the seller said the data of a dataset is in, when it did. */
export function datasetFormatOf(service: StoredSpec | null | undefined): string | undefined {
  const characteristic = (service?.specCharacteristic ?? []).find((c) => c?.name === FORMAT_CHARACTERISTIC);
  const value = characteristic?.characteristicValueSpecification?.[0]?.value;
  return typeof value === 'string' && value ? value : undefined;
}

/** The address a dataset that is a file is read from, for the older datasets that are a resource specification. */
export function fileUrlOf(resource: StoredResourceSpec | null | undefined): string | null {
  const characteristic = (resource?.resourceSpecCharacteristic ?? []).find((c) => c?.name === FILE_URL_CHARACTERISTIC);
  return httpUrl(characteristic?.resourceSpecCharacteristicValue?.[0]?.value);
}

/** What the product sells that is read at an address, from the service and resource specifications it references: a dataset
 * (a service, or a resource for the older ones that are a file) or an API. Null when it sells none of them. */
export function soldAccessOf(serviceSpecs: StoredSpec[], resourceSpecs: StoredResourceSpec[]): SoldAccess | null {
  for (const service of serviceSpecs ?? []) {
    const url = datasetUrlOf(service);
    if (url) {
      const format = datasetFormatOf(service);
      return { kind: 'dataset', url, operations: [], ...(format ? { format } : {}) };
    }
  }
  for (const service of serviceSpecs ?? []) {
    if (!isApiSpec(service)) continue;
    const api = readApiDefinition(service);
    if (api.url) return { kind: 'api', url: api.url, operations: api.operations, ...(api.openApiUrl ? { openApiUrl: api.openApiUrl } : {}) };
  }
  for (const resource of resourceSpecs ?? []) {
    const url = fileUrlOf(resource);
    if (url) return { kind: 'dataset', url, operations: [] };
  }
  return null;
}
