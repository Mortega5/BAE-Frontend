import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { PolicyTemplate, PolicyTemplateForm } from 'src/app/models/policy-template.model';
import { environment } from 'src/environments/environment';
import { TemplateHttpService } from './template-http.service';

/** The predefined ODRL policies of the user, or of the organisation they act for (the proxy decides which). `listPage` takes `q` in its filters to
 * keep only the ones whose name has that text. */
@Injectable({ providedIn: 'root' })
export class PolicyTemplateService extends TemplateHttpService<PolicyTemplate, PolicyTemplateForm> {
  constructor(http: HttpClient) {
    super(http, `${environment.BASE_URL}/policyTemplates`);
  }
}
