/** What an offer sells when it is a dataset or an API. It travels with the offer (`offerKind`, an extension of the
 * offering schema the proxy sets as its `@schemaLocation`), so that the datasets or the APIs of a seller can be listed
 * with a plain filter instead of looking at the product of every offer. Any other offer does not carry it. */
export type OfferKind = 'dataset' | 'api';

export const OFFER_KIND_DATASET: OfferKind = 'dataset';
export const OFFER_KIND_API: OfferKind = 'api';

/** The i18n key of the name of a kind (Dataset, API), the one the workspace overview already uses. */
export function offerKindLabelKey(kind: OfferKind): string {
  return `WORKSPACE._type_${kind}`;
}
