import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CredentialConfigTemplate, CredentialConfigTemplateForm } from 'src/app/models/credential-config.model';
import { fetchAllPages, PageRequest, PageResult } from 'src/app/models/pagination.model';
import { environment } from 'src/environments/environment';
import { pagedGet } from './paged-http';

/** The templates of credential configuration of the user, or of the organisation they act for (the proxy decides which). */
@Injectable({ providedIn: 'root' })
export class CredentialConfigService {
  private readonly url = `${environment.BASE_URL}/credentialConfigs`;

  constructor(private http: HttpClient) {}

  /** One page, as the paginated table asks for it; `credentialsType` in the filters keeps only the templates of that kind. */
  listPage(params: PageRequest, filters: Record<string, unknown> = {}): Promise<PageResult<CredentialConfigTemplate>> {
    return pagedGet<CredentialConfigTemplate>(this.http, this.url, params, filters);
  }

  /** All of them, by name, for what has to offer every template (the picker of a form): page after page. */
  listAll(): Promise<CredentialConfigTemplate[]> {
    return fetchAllPages((params) => this.listPage({ ...params, orderBy: 'name', orderDirection: 'asc' }));
  }

  /** The kinds of credential that the templates have, once each: what the list can be filtered by. */
  types(): Promise<string[]> {
    return firstValueFrom(this.http.get<string[]>(`${this.url}/types`));
  }

  get(id: string): Promise<CredentialConfigTemplate> {
    return firstValueFrom(this.http.get<CredentialConfigTemplate>(`${this.url}/${encodeURIComponent(id)}`));
  }

  create(form: CredentialConfigTemplateForm): Promise<CredentialConfigTemplate> {
    return firstValueFrom(this.http.post<CredentialConfigTemplate>(this.url, form));
  }

  replace(id: string, form: CredentialConfigTemplateForm): Promise<CredentialConfigTemplate> {
    return firstValueFrom(this.http.put<CredentialConfigTemplate>(`${this.url}/${encodeURIComponent(id)}`, form));
  }

  remove(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.url}/${encodeURIComponent(id)}`));
  }
}
