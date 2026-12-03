import { PlatformTemplateFields, TemplateBase, TemplateFormBase } from './template.model';

/**
 * A template of credential configuration, kept by the proxy for an organisation. Using one is a COPY: what is in `config`
 * goes into the characteristic of a product and nothing there says which template it came from, so changing or removing a
 * template never changes what was copied.
 */
export interface CredentialConfigTemplate extends TemplateBase, PlatformTemplateFields {
  /** The credential configuration as the characteristic holds it. The proxy does not read it. */
  config: Record<string, unknown>;
  /** The `credentialsType` of `config`, which the proxy keeps apart so that the list can be sorted and filtered by it. Empty when there is none. */
  credentialsType: string;
}

/** What is sent to make or to replace a template (it is replaced whole). */
export interface CredentialConfigTemplateForm extends TemplateFormBase {
  config: Record<string, unknown>;
}
