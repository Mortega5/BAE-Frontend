/**
 * What every kind of template that the proxy keeps for an organisation has (credential configurations, predefined policies…),
 * whatever it holds. Using one is a COPY: what is in it goes into the product that is being made and nothing there says which
 * template it came from, so changing or removing a template never changes what was copied.
 */
export interface TemplateBase {
  id: string;
  name: string;
  description?: string;
  /** Starts at 1 and goes up every time the template is replaced. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** What every kind sends to make or to replace a template (it is replaced whole): its own content goes beside these two. */
export interface TemplateFormBase {
  name: string;
  description?: string;
}
