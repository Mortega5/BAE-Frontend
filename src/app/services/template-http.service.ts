import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { fetchAllPages, PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TemplateBase, TemplateFormBase } from 'src/app/models/template.model';
import { pagedGet } from './paged-http';

/** What the actions of a template need of its service. */
export interface TemplateRemover {
  remove(id: string): Promise<void>;
}

/**
 * The templates of one kind that the proxy keeps for the user, or for the organisation they act for (the proxy decides which): the calls
 * that every kind has, the same for all. A kind extends it with its route and with whatever else its endpoint offers.
 */
export abstract class TemplateHttpService<T extends TemplateBase, F extends TemplateFormBase> implements TemplateRemover {
  protected constructor(protected readonly http: HttpClient, protected readonly url: string) {}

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
}
