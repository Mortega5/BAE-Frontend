import { PolicyTemplate, PolicyUse } from 'src/app/models/policy-template.model';

/**
 * Which of the predefined policies a field offers. A policy that names no use is for all of them. With `use` the ones that name it (or none)
 * come first and the rest are only offered when `showAll`; without `use` (a field that is not for one use in particular) every one is offered.
 * It is a hint, not a rule: what the field really needs of a policy is checked where it is used.
 */
export function policiesFor(all: PolicyTemplate[], use: PolicyUse | undefined, showAll: boolean): PolicyTemplate[] {
  if (use === undefined || showAll) return all;
  return all.filter((template) => appliesTo(template, use));
}

/** Whether a policy is meant for a use: it names it, or it names none (all of them). */
export function appliesTo(template: PolicyTemplate, use: PolicyUse): boolean {
  return template.appliesTo.length === 0 || template.appliesTo.includes(use);
}

/** The keys of the root of a policy that name it. What is under them (the `@id` of an action, of an operator…) is vocabulary, and is never touched. */
const ID_KEYS = ['@id', 'odrl:uid', 'uid'] as const;

/**
 * A copy of the policy whose own id is new, so that using one predefined policy in several products never gives the same id twice (a place
 * that keeps policies by id would take them for one). Only the root's `@id`, `odrl:uid` or `uid` that are texts, and only if the policy has
 * them: one without an id does not get one. An id that has a `{{KEY}}` placeholder is kept as it is: the seller wrote the value to be given there, so
 * it is not replaced by a new one (renew first and fill the values after). The policy that is given is not changed.
 */
export function renewPolicyIds(policy: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = structuredClone(policy);
  for (const key of ID_KEYS) {
    const current = copy[key];
    if (typeof current === 'string' && !/\{\{[^{}]*\}\}/.test(current)) copy[key] = `urn:uuid:${uuid()}`;
  }
  return copy;
}

function uuid(): string {
  const random = globalThis.crypto?.randomUUID?.bind(globalThis.crypto);
  if (random) return random();
  // A page that is not in a secure context has no randomUUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const digit = (Math.random() * 16) | 0;
    return (char === 'x' ? digit : (digit & 0x3) | 0x8).toString(16);
  });
}
