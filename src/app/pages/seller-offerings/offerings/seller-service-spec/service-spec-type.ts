import type { CharacteristicSpecification, ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import { API_CHARACTERISTICS, API_RESERVED_CHARACTERISTICS } from 'src/app/models/api-access.model';
import { OFFER_KIND_API, OFFER_KIND_DATASET, OfferKind, offerKindLabelKey } from 'src/app/models/offer-kind.model';
import { DATASET_FILE_CHARACTERISTIC, DATASET_URL_CHARACTERISTIC, FORMAT_CHARACTERISTIC, isDatasetServiceSpec } from 'src/app/services/dataset.service';

/** What a service spec is when it is a dataset (a file or the address where the seller serves it), or an API: a service has no
 * category in TMF633, so each is told by its own characteristic. Null for any other service. */
export function serviceSpecKind(servSpec: Pick<ServiceSpecification, 'specCharacteristic' | '@type'> | null | undefined): OfferKind | null {
  const names: (string | undefined)[] = (servSpec?.specCharacteristic ?? []).map(char => char?.name);
  if (names.includes(API_CHARACTERISTICS.operations)) return OFFER_KIND_API;
  if (isDatasetServiceSpec(servSpec)) return OFFER_KIND_DATASET;
  return null;
}

/** What the Type column shows: the kind (Dataset or API) or, for any other service, the TMF `@type` as the spec has it. */
export function serviceSpecTypeLabel(servSpec: Pick<ServiceSpecification, 'specCharacteristic' | '@type'> | null | undefined): string {
  const kind = serviceSpecKind(servSpec);
  return kind ? offerKindLabelKey(kind) : servSpec?.['@type'] ?? 'ServiceSpecification';
}

/** The characteristics that make a service the dataset (its address or file, format and visibility) or the API it is: the seller's own
 * are every other one. */
const DATASET_RESERVED_CHARACTERISTICS = [DATASET_URL_CHARACTERISTIC, DATASET_FILE_CHARACTERISTIC, FORMAT_CHARACTERISTIC, 'filename', 'fileUrl', 'visibility'];

export const isReservedServiceCharacteristic = (characteristic: Pick<CharacteristicSpecification, 'name'> | null | undefined): boolean =>
  DATASET_RESERVED_CHARACTERISTICS.includes(characteristic?.name ?? '') || API_RESERVED_CHARACTERISTICS.includes(characteristic?.name ?? '');
