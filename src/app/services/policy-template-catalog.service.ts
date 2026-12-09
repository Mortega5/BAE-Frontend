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
  private readonly service = inject(PolicyTemplateService);

  private cached?: Promise<PolicyTemplate[]>;

  constructor() {
    const service = this.service;

    service.changes.subscribe(() => (this.cached = undefined));
  }

  /** All of them that are switched on, by name (an administrator is not offered a switched-off one either). Empty when they cannot be read: the field still works by hand. */
  list(): Promise<PolicyTemplate[]> {
    this.cached ??= this.service.listAll({ enabled: true }).catch((error) => {
      if (error?.status !== 404) this.cached = undefined;
      return [];
    });
    return this.cached;
  }
}
