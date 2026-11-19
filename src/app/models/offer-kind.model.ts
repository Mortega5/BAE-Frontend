import { environment } from 'src/environments/environment';

/** What an offer sells when it is a dataset or an API. It travels with the offer (`offerKind`, an extension of the
 * offering schema the proxy sets as its `@schemaLocation`), so that the datasets or the APIs of a seller can be listed
 * with a plain filter instead of looking at the product of every offer. Any other offer does not carry it. */
export type OfferKind = 'dataset' | 'api' | 'blueprint';

export const OFFER_KIND_DATASET: OfferKind = 'dataset';
export const OFFER_KIND_API: OfferKind = 'api';
export const OFFER_KIND_BLUEPRINT: OfferKind = 'blueprint';

/** The i18n key of the name of a kind (Dataset, API), the one the workspace overview already uses. */
export function offerKindLabelKey(kind: OfferKind): string {
  return `WORKSPACE._type_${kind}`;
}

/** What an offer is for a list that tells them apart: its offerKind, or a plain product when it has none. */
export type ProductKind = OfferKind | 'product';

export function productKindOf(offer: any): ProductKind {
  return offer?.offerKind === OFFER_KIND_DATASET || offer?.offerKind === OFFER_KIND_API || offer?.offerKind === OFFER_KIND_BLUEPRINT ? offer.offerKind : 'product';
}

/** The id of the system category of a kind of offer, which the proxy makes sure exists and sends with /config; null while it is not known. */
export function systemCategoryIdOf(kind: OfferKind | null): string | null {
  return (kind && environment.SYSTEM_CATEGORIES?.[kind]) || null;
}

/** True for the category of a kind of offer (Dataset, API, Blueprint): the offer carries it by what it is, so nobody picks it. */
export function isSystemCategoryId(id: string | undefined | null): boolean {
  return !!id && Object.values(environment.SYSTEM_CATEGORIES ?? {}).includes(id);
}

/** The categories of an offer of a kind: the ones it has, without the system categories of other kinds, and with the one of its kind. An
 * offer that is of no kind carries none of them. */
export function withKindCategory<T extends { id?: string }>(categories: T[], kind: OfferKind | null): (T | { id: string; href: string })[] {
  const own = systemCategoryIdOf(kind);
  const kept = categories.filter(category => !isSystemCategoryId(category?.id) || category.id === own);
  return own && !kept.some(category => category.id === own) ? [...kept, { id: own, href: own }] : kept;
}
