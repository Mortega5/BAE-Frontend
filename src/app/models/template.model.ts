/**
 * What every kind of template that the proxy keeps for an organisation has (credential configurations, predefined policies…),
 * whatever it holds. Using one is a COPY: what is in it goes into the product that is being made and nothing there says which
 * template it came from, so changing or removing a template never changes what was copied.
 */
export interface TemplateIdentity {
  id: string;
  name: string;
  description?: string;
}

/** What a template that the proxy keeps for an organisation also has: when it was made and changed. */
export interface TemplateBase extends TemplateIdentity {
  /** Starts at 1 and goes up every time the template is replaced. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * What a kind that has templates of the platform adds to a template (the ones that every user sees, "Global" in the interface): whose it is, and
 * what an administrator can do with it. The proxy gives these on every template of such a kind.
 */
export interface PlatformTemplateFields {
  /** Whose it is: the user's own, or the platform's (everybody sees it, only an administrator writes it). */
  scope: 'own' | 'platform';
  /** Whether the user can change or remove it. */
  editable: boolean;
  /** Loaded from the configuration: the API does not change or remove it. */
  readOnly: boolean;
  /** The administrator's switch of a platform template: a switched-off one is only given to administrators. */
  enabled: boolean;
}

/** What every kind sends to make or to replace a template (it is replaced whole): its own content goes beside these two. */
export interface TemplateFormBase {
  name: string;
  description?: string;
}
