import { OFFER_KIND_DATASET, OfferKind, offerKindLabelKey } from 'src/app/models/offer-kind.model';

/** What a resource spec is when it describes a dataset file; null for any other resource. */
export function resourceSpecKind(resSpec: any): OfferKind | null {
  return resSpec?.category === 'dataset' ? OFFER_KIND_DATASET : null;
}

/** What a Type column shows for a resource spec: Dataset for the specs that describe a dataset file, or its TMF `@type`. */
export function resourceSpecTypeLabel(resSpec: any): string {
  const kind = resourceSpecKind(resSpec);
  return kind ? offerKindLabelKey(kind) : resSpec?.['@type'] ?? 'ResourceSpecification';
}

/** A resource spec that is a software: its TMF `@type`, or the id the proxy gives them. */
export function isSoftwareResourceSpec(resSpec: any): boolean {
  return resSpec?.['@type'] === 'SoftwareSpecification' || (typeof resSpec?.id === 'string' && resSpec.id.startsWith('urn:ngsi-ld:software-'));
}
