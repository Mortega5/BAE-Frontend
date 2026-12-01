import { TemplateBase, TemplateFormBase } from './template.model';

/** The places where the portal asks for an ODRL policy: what a predefined policy can be meant for. */
export const POLICY_USES = ['api', 'dataset', 'authorization', 'dsp-access', 'dsp-contract'] as const;
export type PolicyUse = (typeof POLICY_USES)[number];

/**
 * A predefined ODRL policy ("template of policy" in the code), kept by the proxy for an organisation. Using one is a COPY: its `policy` is written
 * into the field that is being filled and nothing there says which one it was, so changing or removing it never changes what was copied.
 */
export interface PolicyTemplate extends TemplateBase {
  /** The ODRL policy as the field holds it. The proxy does not read it. */
  policy: Record<string, unknown>;
  /** The uses it is meant for; empty means all of them. A hint for the pickers, not a rule: the user decides what is valid where. */
  appliesTo: PolicyUse[];
}

/** What is sent to make or to replace a predefined policy (it is replaced whole). */
export interface PolicyTemplateForm extends TemplateFormBase {
  policy: Record<string, unknown>;
  appliesTo: PolicyUse[];
}
