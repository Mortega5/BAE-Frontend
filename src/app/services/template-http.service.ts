import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { fetchAllPages, PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TemplateFormBase, TemplateIdentity } from 'src/app/models/template.model';
import { pagedGet } from './paged-http';

/** How many names a copy tries (the name with "(copy)", "(copy 2)"…) before it gives up. */
export const MAX_COPY_ATTEMPTS = 20;

/** What the actions of a template need of its service. */
export interface TemplateRemover {
  remove(id: string): Promise<void>;
}

/**
 * The templates of one kind that the proxy keeps for the user, or for the organisation they act for (the proxy decides which): the calls
 * that every kind has, the same for all. A kind extends it with its route and with whatever else its endpoint offers.
 */
export abstract class TemplateHttpService<T extends TemplateIdentity, F extends TemplateFormBase> implements TemplateRemover {
  protected constructor(protected readonly http: HttpClient, protected readonly url: string) {}

  /** What of a template goes into the copy that "Duplicate" makes, under the name given: its content, not whose it is nor its switches. */
  protected abstract copyFormOf(source: T, name: string): F;

  /** One page, as the paginated table asks for it; what the kind lets the list be filtered by goes in `filters`. */
  listPage(params: PageRequest, filters: Record<string, unknown> = {}): Promise<PageResult<T>> {
    return pagedGet<T>(this.http, this.url, params, filters);
  }

  /** All of them, by name, for what has to offer every template (the picker of a form): page after page. */
  listAll(filters: Record<string, unknown> = {}): Promise<T[]> {
    return fetchAllPages((params) => this.listPage({ ...params, orderBy: 'name', orderDirection: 'asc' }, filters));
  }

  get(id: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(`${this.url}/${encodeURIComponent(id)}`));
  }

  create(form: F): Promise<T> {
    return firstValueFrom(this.http.post<T>(this.url, form));
  }

  replace(id: string, form: F): Promise<T> {
    return firstValueFrom(this.http.put<T>(`${this.url}/${encodeURIComponent(id)}`, form));
  }

  remove(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.url}/${encodeURIComponent(id)}`));
  }

  /** Makes a template of the platform (only an administrator can): the body is the same as for one of one's own. */
  createForPlatform(form: F): Promise<T> {
    return firstValueFrom(this.http.post<T>(`${this.url}/platform`, form));
  }

  /** Switches a template of the platform on or off for everybody (only an administrator can). */
  setEnabled(id: string, enabled: boolean): Promise<T> {
    return firstValueFrom(this.http.patch<T>(`${this.url}/${encodeURIComponent(id)}/enabled`, { enabled }));
  }

  /**
   * Makes a copy of a template, at once: the same content under a name that `nameOf` gives, which is asked for again with the next attempt
   * (1, 2, 3…) while the proxy says that one is taken (409), up to `MAX_COPY_ATTEMPTS`. The copy is the user's own, or the platform's when
   * `platform` is asked for (the administration page does).
   */
  async duplicate(source: T, nameOf: (attempt: number) => string, platform = false): Promise<T> {
    for (let attempt = 1; attempt <= MAX_COPY_ATTEMPTS; attempt++) {
      const form = this.copyFormOf(source, nameOf(attempt));
      try {
        return platform ? await this.createForPlatform(form) : await this.create(form);
      } catch (error: unknown) {
        if ((error as { status?: number } | null)?.status !== 409) throw error;
      }
    }
    throw new Error('Every name that was tried is taken');
  }
}
