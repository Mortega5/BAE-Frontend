import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CredentialConfigTemplate, CredentialConfigTemplateForm } from 'src/app/models/credential-config.model';
import { environment } from 'src/environments/environment';
import { TemplateHttpService } from './template-http.service';

/** The templates of credential configuration of the user, or of the organisation they act for (the proxy decides which). `listPage` takes
 * `credentialsType` in its filters to keep only the templates of that kind. */
@Injectable({ providedIn: 'root' })
export class CredentialConfigService extends TemplateHttpService<CredentialConfigTemplate, CredentialConfigTemplateForm> {
  constructor(http: HttpClient) {
    super(http, `${environment.BASE_URL}/credentialConfigs`);
  }

  /** The kinds of credential that the templates have, once each: what the list can be filtered by. */
  types(): Promise<string[]> {
    return firstValueFrom(this.http.get<string[]>(`${this.url}/types`));
  }
}
