import { API_CHARACTERISTICS } from 'src/app/models/api-access.model';
import { OFFER_KIND_API, OFFER_KIND_DATASET, OfferKind, offerKindLabelKey } from 'src/app/models/offer-kind.model';
import { DATASET_URL_CHARACTERISTIC } from 'src/app/services/dataset.service';

/** What a service spec is when it is the dataset a seller serves from an address, or an API: a service has no category
 * in TMF633, so each is told by its own characteristic. Null for any other service. */
export function serviceSpecKind(servSpec: any): OfferKind | null {
  const names: string[] = (servSpec?.specCharacteristic ?? []).map((char: any) => char?.name);
  if (names.includes(API_CHARACTERISTICS.operations)) return OFFER_KIND_API;
  if (names.includes(DATASET_URL_CHARACTERISTIC)) return OFFER_KIND_DATASET;
  return null;
}

/** What the Type column shows: the kind (Dataset or API) or, for any other service, the TMF `@type` as the spec has it. */
export function serviceSpecTypeLabel(servSpec: any): string {
  const kind = serviceSpecKind(servSpec);
  return kind ? offerKindLabelKey(kind) : servSpec?.['@type'] ?? 'ServiceSpecification';
}
