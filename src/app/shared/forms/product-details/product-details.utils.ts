/**
 * The structured product details (how it works, key features, business benefits, use cases) are kept inside the
 * description of the product specification, as a hidden HTML fragment after the plain text, so they round-trip
 * without a schema change. This is the same format the product spec forms write and the product page reads.
 */
export const DETAILS_START = '<!--dome:details:start-->';
export const DETAILS_END = '<!--dome:details:end-->';

export interface ProductDetailItem {
  name: string;
  description: string;
  icon?: string | null;
}

export interface ProductDetails {
  howItWorks: string;
  keyFeatures: ProductDetailItem[];
  businessBenefits: ProductDetailItem[];
  useCases: ProductDetailItem[];
}

export interface ParsedDescription {
  /** The plain text before the fragment. */
  overview: string;
  details: ProductDetails;
  /** The FAQ section of the fragment, which these forms do not edit, kept as it was so that saving does not lose it. */
  faqsHtml: string;
}

export function emptyProductDetails(): ProductDetails {
  return { howItWorks: '', keyFeatures: [], businessBenefits: [], useCases: [] };
}

export function hasProductDetails(details: ProductDetails): boolean {
  return !!details.howItWorks?.trim() || details.keyFeatures.length > 0 || details.businessBenefits.length > 0 || details.useCases.length > 0;
}

const esc = (s: string): string => (s ?? '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s: string): string => esc(s).replace(/"/g, '&quot;');

function serializeItems(key: string, title: string, items: ProductDetailItem[], withIcon: boolean): string {
  if (!items || items.length === 0) return '';
  const lis = items.map(it => {
    const icon = withIcon && it.icon ? ` data-icon="${attr(it.icon)}"` : '';
    const desc = it.description ? `: ${esc(it.description)}` : '';
    return `<li data-name="${attr(it.name)}" data-desc="${attr(it.description || '')}"${icon}><strong>${esc(it.name)}</strong>${desc}</li>`;
  }).join('');
  return `<section data-dome-section="${key}"><h3>${esc(title)}</h3><ul>${lis}</ul></section>`;
}

/** The description to store: the plain text, then the details fragment when there is anything in it. `t` translates the section titles. */
export function composeDescription(overview: string, details: ProductDetails, faqsHtml: string, t: (key: string) => string): string {
  const parts: string[] = [];
  if (details.howItWorks?.trim()) {
    parts.push(`<section data-dome-section="how-it-works" data-text="${attr(details.howItWorks)}"><h3>${esc(t('CREATE_PROD_SPEC._how_it_works'))}</h3><p>${esc(details.howItWorks)}</p></section>`);
  }
  parts.push(serializeItems('key-features', t('CREATE_PROD_SPEC._key_features'), details.keyFeatures, true));
  parts.push(serializeItems('business-benefits', t('CREATE_PROD_SPEC._business_benefits'), details.businessBenefits, false));
  parts.push(serializeItems('use-cases', t('CREATE_PROD_SPEC._use_cases'), details.useCases, true));
  parts.push(faqsHtml);
  const sections = parts.filter(Boolean).join('\n');
  const text = (overview ?? '').toString();
  return sections ? `${text}\n${DETAILS_START}\n${sections}\n${DETAILS_END}` : text;
}

function parseItems(doc: Document, key: string, withIcon: boolean): ProductDetailItem[] {
  const section = doc.querySelector(`[data-dome-section="${key}"]`);
  if (!section) return [];
  return Array.from(section.querySelectorAll('li')).map((li: any) => {
    const name = li.getAttribute('data-name') || li.querySelector('strong')?.textContent || '';
    const description = li.getAttribute('data-desc') || '';
    return withIcon ? { name, description, icon: li.getAttribute('data-icon') || null } : { name, description };
  });
}

/** Reverse of composeDescription(). */
export function parseDescription(raw: string | undefined): ParsedDescription {
  const details = emptyProductDetails();
  const text = (raw ?? '').toString();
  const startIdx = text.indexOf(DETAILS_START);
  if (startIdx === -1) return { overview: text, details, faqsHtml: '' };
  const overview = text.slice(0, startIdx).replace(/\n+$/, '');
  const endIdx = text.indexOf(DETAILS_END);
  const inner = text.slice(startIdx + DETAILS_START.length, endIdx > -1 ? endIdx : undefined);
  let faqsHtml = '';
  try {
    const doc = new DOMParser().parseFromString(`<div>${inner}</div>`, 'text/html');
    const how = doc.querySelector('[data-dome-section="how-it-works"]');
    if (how) details.howItWorks = how.getAttribute('data-text') || how.querySelector('p')?.textContent || '';
    details.keyFeatures = parseItems(doc, 'key-features', true);
    details.businessBenefits = parseItems(doc, 'business-benefits', false);
    details.useCases = parseItems(doc, 'use-cases', true);
    faqsHtml = doc.querySelector('[data-dome-section="faqs"]')?.outerHTML ?? '';
  } catch {
    // Malformed description: return what was parsed before the failure
  }
  return { overview, details, faqsHtml };
}
