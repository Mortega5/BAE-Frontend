import { API_PRODUCT_MARKER } from 'src/app/models/api-access.model';
import { OFFER_KIND_API, OFFER_KIND_DATASET, OfferKind, offerKindLabelKey } from 'src/app/models/offer-kind.model';

/** What a product spec sells when it is a dataset or an API, told by the mark the proxy writes in a dataset product and
 * the one the portal writes in an API product; null for any other product. It is the same kind an offer of the product
 * carries in offerKind. */
export function productSpecKind(prodSpec: any): OfferKind | null {
  const characteristics: any[] = prodSpec?.productSpecCharacteristic ?? [];
  if (characteristics.some(char => char?.name === API_PRODUCT_MARKER)) return OFFER_KIND_API;
  if (characteristics.some(char => char?.valueType === 'dataset')) return OFFER_KIND_DATASET;
  return null;
}

/** What the Type column shows: the kind (Dataset or API) or, for any other product, the TMF `@type` as the spec has it. */
export function productSpecTypeLabel(prodSpec: any): string {
  const kind = productSpecKind(prodSpec);
  return kind ? offerKindLabelKey(kind) : prodSpec?.['@type'] ?? 'ProductSpecification';
}
