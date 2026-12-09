import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CredentialConfigTemplate, CredentialConfigTemplateForm } from 'src/app/models/credential-config.model';
import { environment } from 'src/environments/environment';
import { TemplateHttpService } from './template-http.service';

/** The templates of credential configuration of the user, or of the organisation they act for (the proxy decides which). `listPage` takes
 * `credentialsType` in its filters to keep only the templates of that kind. */
@Injectable({ providedIn: 'root' })
export class CredentialConfigService extends TemplateHttpService<CredentialConfigTemplate, CredentialConfigTemplateForm> {
  constructor() {
    const http = inject(HttpClient);

    super(http, `${environment.BASE_URL}/credentialConfigs`);
  }

  /** What of a configuration goes into its copy: the content, under a new name. Whose it is and its switches are not copied. */
  protected override copyFormOf(source: CredentialConfigTemplate, name: string): CredentialConfigTemplateForm {
    return { name, ...(source.description ? { description: source.description } : {}), config: source.config };
  }

  /** The kinds of credential that the templates have, once each: what the list can be filtered by. */
  types(): Promise<string[]> {
    return firstValueFrom(this.http.get<string[]>(`${this.url}/types`));
  }
}
