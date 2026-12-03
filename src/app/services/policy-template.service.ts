import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom, Subject } from 'rxjs';
import { PolicyTemplate, PolicyTemplateForm } from 'src/app/models/policy-template.model';
import { environment } from 'src/environments/environment';
import { TemplateHttpService } from './template-http.service';

/** How many names a copy tries (the name with "(copy)", "(copy 2)"…) before it gives up. */
export const MAX_COPY_ATTEMPTS = 20;

/** What is sent to make a template like another: its content under a new name. Whose it is and its switches are not copied. */
const formOf = (source: PolicyTemplate, name: string): PolicyTemplateForm => ({
  name,
  ...(source.description ? { description: source.description } : {}),
  odrl: source.odrl,
  placeholders: source.placeholders ?? [],
  ...(source.naturalLanguage ? { naturalLanguage: source.naturalLanguage } : {}),
  appliesTo: source.appliesTo,
});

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

  /** Makes a template of the platform (only an administrator can): the body is the same as for one of one's own. */
  async createForPlatform(form: PolicyTemplateForm): Promise<PolicyTemplate> {
    return this.announced(await firstValueFrom(this.http.post<PolicyTemplate>(`${this.url}/platform`, form)));
  }

  /** Switches a template of the platform on or off for everybody (only an administrator can). */
  async setEnabled(id: string, enabled: boolean): Promise<PolicyTemplate> {
    return this.announced(
      await firstValueFrom(this.http.patch<PolicyTemplate>(`${this.url}/${encodeURIComponent(id)}/enabled`, { enabled })),
    );
  }

  /**
   * Makes a copy of a template, at once: the same content under a name that `nameOf` gives, which is asked for again with the next attempt
   * (1, 2, 3…) while the proxy says that one is taken (409), up to `MAX_COPY_ATTEMPTS`. The copy is the user's own, or the platform's when
   * `platform` is asked for (the administration page does).
   */
  async duplicate(source: PolicyTemplate, nameOf: (attempt: number) => string, platform = false): Promise<PolicyTemplate> {
    for (let attempt = 1; attempt <= MAX_COPY_ATTEMPTS; attempt++) {
      const form = formOf(source, nameOf(attempt));
      try {
        return platform ? await this.createForPlatform(form) : await this.create(form);
      } catch (error: any) {
        if (error?.status !== 409) throw error;
      }
    }
    throw new Error('Every name that was tried is taken');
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
