import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { PolicyTemplate, PolicyTemplateForm } from 'src/app/models/policy-template.model';
import { environment } from 'src/environments/environment';
import { TemplateHttpService } from './template-http.service';

/** The predefined ODRL policies of the user, or of the organisation they act for (the proxy decides which). `listPage` takes `q` in its filters to
 * keep only the ones whose name has that text. */
@Injectable({ providedIn: 'root' })
export class PolicyTemplateService extends TemplateHttpService<PolicyTemplate, PolicyTemplateForm> {
  /** Emits after a policy is made, replaced or removed: what keeps a copy of the list (`PolicyTemplateCatalog`) knows it is out of date. */
  readonly changes = new Subject<void>();

  constructor(http: HttpClient) {
    super(http, `${environment.BASE_URL}/policyTemplates`);
  }

  override async create(form: PolicyTemplateForm): Promise<PolicyTemplate> {
    return this.announced(await super.create(form));
  }

  override async replace(id: string, form: PolicyTemplateForm): Promise<PolicyTemplate> {
    return this.announced(await super.replace(id, form));
  }

  override async remove(id: string): Promise<void> {
    await super.remove(id);
    this.changes.next();
  }

  private announced<T>(result: T): T {
    this.changes.next();
    return result;
  }
}
