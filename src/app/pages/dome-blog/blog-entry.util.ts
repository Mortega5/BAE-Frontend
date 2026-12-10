/** Helpers shared by the blog/news list, the entry detail page and the dashboard news widget,
 * which all read the same loosely-shaped DOME blog entries. */
import { DomeBlogContentType, DomeBlogEntry } from 'src/app/services/dome-blog-service.service';

/** Prefers the slug for readable URLs, falling back to the entry id. */
export function blogEntryRouteId(entry: DomeBlogEntry | null | undefined): string | undefined {
  if (entry?.slug && typeof entry.slug === 'string' && entry.slug.trim().length > 0) {
    return entry.slug.trim();
  }
  return entry?._id;
}

/** `featuredImage` is stored either as a plain URL or as `{ url }`. */
export function blogEntryFeaturedImage(entry: Partial<DomeBlogEntry> | null | undefined): string | null {
  if (typeof entry?.featuredImage === 'string' && entry.featuredImage.trim().length > 0) {
    return entry.featuredImage.trim();
  }
  const imageUrl = (entry?.featuredImage as { url?: unknown } | null | undefined)?.url;
  if (typeof imageUrl === 'string' && imageUrl.trim().length > 0) {
    return imageUrl.trim();
  }
  return null;
}

/** Explicit excerpt, else meta description, else the start of the content as plain text. */
export function blogEntryExcerpt(entry: Partial<DomeBlogEntry> | null | undefined, maxLength: number): string {
  const explicitExcerpt = (entry?.excerpt || '').toString().trim();
  if (explicitExcerpt) {
    return explicitExcerpt;
  }
  const metaDescription = (entry?.metaDescription || '').toString().trim();
  if (metaDescription) {
    return metaDescription;
  }
  return truncateText(stripMarkdown((entry?.content || '').toString()), maxLength);
}

/** Pagination hints of the wrapped list shapes the blog API has answered with. */
export interface BlogEntriesResponse {
  total?: number | string;
  count?: number | string;
  next?: unknown;
  hasMore?: unknown;
  pagination?: { total?: number | string; hasNext?: unknown };
}

/** The blog API has answered with a bare array and with several wrapper shapes. */
export function extractBlogEntries(response: unknown): DomeBlogEntry[] {
  if (Array.isArray(response)) {
    return response;
  }
  const wrapper = response as Record<string, unknown> | null | undefined;
  const possibleEntries = wrapper?.['items'] || wrapper?.['entries'] || wrapper?.['data'] || wrapper?.['results'] || wrapper?.['content'];
  return Array.isArray(possibleEntries) ? possibleEntries : [];
}

/** Entries with no content type are legacy blog posts. */
export function matchesBlogContentType(entry: DomeBlogEntry | null | undefined, contentType: DomeBlogContentType): boolean {
  const entryContentType = String(entry?.contentType || entry?.['type'] || '').trim().toLowerCase();
  if (contentType === 'blog') {
    return !entryContentType || entryContentType === 'blog';
  }
  return entryContentType === contentType;
}

export function stripMarkdown(content: string): string {
  return content
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/[`*_>#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateText(text: string, maxLength: number): string {
  if (!text || text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength).trim()}...`;
}
