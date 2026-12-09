import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { PolicyTemplate, PolicyTemplateForm } from 'src/app/models/policy-template.model';
import { environment } from 'src/environments/environment';
import { MAX_COPY_ATTEMPTS, TemplateHttpService } from './template-http.service';

export { MAX_COPY_ATTEMPTS };

/** The predefined ODRL policies of the user, or of the organisation they act for (the proxy decides which). `listPage` takes `q` in its filters to
 * keep only the ones whose name has that text. */
@Injectable({ providedIn: 'root' })
export class PolicyTemplateService extends TemplateHttpService<PolicyTemplate, PolicyTemplateForm> {
  /** Emits after a policy is made, replaced or removed: what keeps a copy of the list (`PolicyTemplateCatalog`) knows it is out of date. */
  readonly changes = new Subject<void>();

  constructor() {
    const http = inject(HttpClient);

    super(http, `${environment.BASE_URL}/policyTemplates`);
  }

  /** What of a policy goes into its copy: the content, under a new name. Whose it is and its switches are not copied. */
  protected override copyFormOf(source: PolicyTemplate, name: string): PolicyTemplateForm {
    return {
      name,
      ...(source.description ? { description: source.description } : {}),
      odrl: source.odrl,
      placeholders: source.placeholders ?? [],
      ...(source.naturalLanguage ? { naturalLanguage: source.naturalLanguage } : {}),
      appliesTo: source.appliesTo,
    };
  }

  override async create(form: PolicyTemplateForm): Promise<PolicyTemplate> {
    return this.announced(await super.create(form));
  }

  override async createForPlatform(form: PolicyTemplateForm): Promise<PolicyTemplate> {
    return this.announced(await super.createForPlatform(form));
  }

  override async setEnabled(id: string, enabled: boolean): Promise<PolicyTemplate> {
    return this.announced(await super.setEnabled(id, enabled));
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
