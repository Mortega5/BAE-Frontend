import { Injectable, inject } from '@angular/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { PolicyTemplateService } from './policy-template.service';

/**
 * The predefined policies, for what offers them (the pickers of the policy fields). One form can have many of these fields (an API has one per
 * operation), so they share the list: it is asked for once, and again only after the section makes, changes or removes one. A list that could
 * not be read is not kept, so that the next field asks again, except when the proxy says it does not have the feature (404, it is off there):
 * that is an answer, and every field would get the same one.
 */
@Injectable({ providedIn: 'root' })
export class PolicyTemplateCatalog {
  /** One list for what the organisation's contract management has, another for the marketplace's own (`local`). */
  private cached: Record<string, Promise<PolicyTemplate[]> | undefined> = {};

  private readonly service = inject(PolicyTemplateService);

  constructor() {
    const service = this.service;
    service.changes.subscribe(() => (this.cached = {}));
  }

  /** All of them, in the order the contract manager gives. Empty when they cannot be read: the field still works by hand. */
  list(local = false): Promise<PolicyTemplate[]> {
    const key = String(local);
    this.cached[key] ??= this.service.listAll(local ? { local: true } : {}).catch((error) => {
      if (error?.status !== 404) this.cached[key] = undefined;
      return [];
    });
    return this.cached[key]!;
  }
}
