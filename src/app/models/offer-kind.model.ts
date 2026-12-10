import { environment } from 'src/environments/environment';

/** What an offer sells when it is a dataset, an API, a blueprint or a software. It travels with the offer as the system category of its kind (the proxy
 * makes sure they exist and sends their ids with /config), so that the offers of a kind can be listed with a plain filter instead of
 * looking at the product of every offer. Any other offer does not carry one. */
export type OfferKind = 'dataset' | 'api' | 'blueprint' | 'software';

export const OFFER_KIND_DATASET: OfferKind = 'dataset';
export const OFFER_KIND_API: OfferKind = 'api';
export const OFFER_KIND_BLUEPRINT: OfferKind = 'blueprint';
export const OFFER_KIND_SOFTWARE: OfferKind = 'software';

/** The i18n key of the name of a kind (Dataset, API), the one the workspace overview already uses. */
export function offerKindLabelKey(kind: OfferKind): string {
  return `WORKSPACE._type_${kind}`;
}

/** Anything that carries categories: an offer as the TM Forum answers it, or the shape a form keeps. */
export interface WithCategories {
  category?: { id?: string }[] | null;
}

/** The kind of an offer, told by the system category it carries; null for any other offer, or while the ids of the system categories are not known. */
export function offerKindOf(offer: WithCategories | null | undefined): OfferKind | null {
  const ids = (offer?.category ?? []).map(category => category?.id);
  const kinds: OfferKind[] = [OFFER_KIND_DATASET, OFFER_KIND_API, OFFER_KIND_BLUEPRINT, OFFER_KIND_SOFTWARE];
  return kinds.find(kind => !!systemCategoryIdOf(kind) && ids.includes(systemCategoryIdOf(kind) as string)) ?? null;
}

/** What an offer is for a list that tells them apart: its kind, or a plain product when it has none. */
export type ProductKind = OfferKind | 'product';

export function productKindOf(offer: WithCategories | null | undefined): ProductKind {
  return offerKindOf(offer) ?? 'product';
}

/** The filter that makes the TM Forum answer only the offers of a kind, or null while the id of its system category is not known. */
export function kindCategoryFilter(kind: OfferKind): Record<string, string> | null {
  const id = systemCategoryIdOf(kind);
  return id ? { 'category.id': id } : null;
}

/** The id of the system category of a kind of offer, which the proxy makes sure exists and sends with /config; null while it is not known. */
export function systemCategoryIdOf(kind: OfferKind | null): string | null {
  return (kind && environment.SYSTEM_CATEGORIES?.[kind]) || null;
}

/** True for the category of a kind of offer (Dataset, API, Blueprint, Software): the offer carries it by what it is, so nobody picks it. */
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
