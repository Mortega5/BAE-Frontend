import { API_PRODUCT_MARKER } from 'src/app/models/api-access.model';
import { OFFER_KIND_API, OFFER_KIND_BLUEPRINT, OFFER_KIND_DATASET, OfferKind, offerKindLabelKey } from 'src/app/models/offer-kind.model';
import { DATASET_PRODUCT_MARKER } from '../seller-datasets/dataset-policy';

/** What a product spec sells when it is a dataset or an API, told by the mark the proxy writes in a dataset product and
 * the one the portal writes in an API product; null for any other product. It is the same kind an offer of the product
 * carries as its system category. */
export function productSpecKind(prodSpec: any): OfferKind | null {
  const characteristics: any[] = prodSpec?.productSpecCharacteristic ?? [];
  if (characteristics.some(char => char?.name === API_PRODUCT_MARKER)) return OFFER_KIND_API;
  if (characteristics.some(char => char?.valueType === 'dataset')) return OFFER_KIND_DATASET;
  return null;
}

/** What the Type column shows: the kind (Dataset, API or Blueprint) or, for any other product, the TMF `@type` as the spec has it. */
export function productSpecTypeLabel(prodSpec: any): string {
  const kind = productSpecKindOf(prodSpec);
  return kind ? offerKindLabelKey(kind) : prodSpec?.['@type'] ?? 'ProductSpecification';
}

/** The `@type` of the product specs of a blueprint. */
export const BLUEPRINT_SPEC_TYPE = 'BlueprintProductSpecification';

/** What a product spec sells, blueprints included (which `productSpecKind` does not tell, they have no mark but their `@type`); null for any other. */
export function productSpecKindOf(prodSpec: any): OfferKind | null {
  return productSpecKind(prodSpec) ?? (prodSpec?.['@type'] === BLUEPRINT_SPEC_TYPE ? OFFER_KIND_BLUEPRINT : null);
}

/** The query that makes the TM Forum answer only the product specs of a kind: the characteristic that marks a dataset or an API product, or the
 * `@type` of a blueprint. It is what `productSpecKind` reads, told to the server so that the list is paged by it. */
export function productSpecKindFilter(kind: OfferKind): Record<string, string> {
  if (kind === OFFER_KIND_API) return { 'productSpecCharacteristic.name': API_PRODUCT_MARKER };
  if (kind === OFFER_KIND_DATASET) return { 'productSpecCharacteristic.name': DATASET_PRODUCT_MARKER };
  return { '@type': BLUEPRINT_SPEC_TYPE };
}

/** The characteristics that make a product spec the one of a dataset or an API: its mark and the policy that grants it. The portal writes them,
 * so the seller does not edit them. */
export const SOLD_KIND_VALUE_TYPES: readonly string[] = ['dataset', 'api', 'authorizationPolicy'];
export const isSoldKindCharacteristic = (characteristic: any): boolean => SOLD_KIND_VALUE_TYPES.includes(characteristic?.valueType);

/** The characteristics of a product specification that a seller edits as its metadata and configuration options: not the ones the portal writes
 * (see above), nor the compliance certificates and the data space configuration, which have their own steps. */
export const isSellerCharacteristic = (characteristic: any): boolean =>
  !isSoldKindCharacteristic(characteristic) && !characteristic?.name?.startsWith('Compliance:') && characteristic?.valueType !== 'credentialsConfiguration';
