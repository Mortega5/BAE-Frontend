import { TemplateBase, TemplateFormBase } from './template.model';

/** The places where the portal asks for an ODRL policy: what a predefined policy can be meant for. */
export const POLICY_USES = ['api', 'dataset', 'authorization', 'dsp-access', 'dsp-contract'] as const;
export type PolicyUse = (typeof POLICY_USES)[number];

/** What a placeholder stands for: a scalar value, as in the PAP's templates (`odrl-pap/api/odrl.yaml`). */
export const PLACEHOLDER_TYPES = ['string', 'number', 'boolean', 'xsd:date'] as const;
export type PlaceholderType = (typeof PLACEHOLDER_TYPES)[number];

/** The key of a placeholder: what goes between the braces of its `{{KEY}}` token. */
export const PLACEHOLDER_KEY = /^[A-Z_][A-Z0-9_]*$/;

/** A value the policy asks for, to be given by whoever uses the template: the PAP's `TemplatePlaceholder`. */
export interface PolicyPlaceholder {
  /** Matches a `{{KEY}}` token in the policy. */
  key: string;
  /** The label of the input. */
  name: string;
  /** The help text of the input. */
  description?: string;
  type: PlaceholderType;
  /** What the value can be: turns the input into a choice. */
  options?: string[];
}

/**
 * A predefined ODRL policy ("template of policy" in the code), kept by the proxy for an organisation. Using one is a COPY: its `odrl` is written
 * into the field that is being filled and nothing there says which one it was, so changing or removing it never changes what was copied.
 */
export interface PolicyTemplate extends TemplateBase {
  /** The ODRL policy as the field holds it, with `{{KEY}}` tokens where `placeholders` ask for a value. */
  odrl: Record<string, unknown>;
  /** The values the policy asks for; empty when it is a plain policy, which is copied as it is. */
  placeholders: PolicyPlaceholder[];
  /** Text with the same tokens, as the PAP's templates have it. Optional and not used for now. */
  naturalLanguage?: string;
  /** The uses it is meant for; empty means all of them. A hint for the pickers, not a rule: the user decides what is valid where. */
  appliesTo: PolicyUse[];
  /** Whose it is: the user's own, or the platform's (everybody sees it, only an administrator writes it). */
  scope: 'own' | 'platform';
  /** Whether the user can change or remove it. */
  editable: boolean;
  /** Loaded from the configuration: the API does not change or remove it. */
  readOnly: boolean;
  /** The administrator's switch of a platform template: a switched-off one is only given to administrators. */
  enabled: boolean;
}

/** What is sent to make or to replace a predefined policy (it is replaced whole). */
export interface PolicyTemplateForm extends TemplateFormBase {
  odrl: Record<string, unknown>;
  placeholders: PolicyPlaceholder[];
  naturalLanguage?: string;
  appliesTo: PolicyUse[];
}
