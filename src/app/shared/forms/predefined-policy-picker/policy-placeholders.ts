import { PLACEHOLDER_KEY, PlaceholderType, PolicyPlaceholder } from 'src/app/models/policy-template.model';

/** What the user gave for a placeholder, by its key. A `boolean` or a `number` may come as the text of an input. */
export type PlaceholderValues = Record<string, string | number | boolean>;

const TOKEN = /\{\{([^{}]*)\}\}/g;
const WHOLE_TOKEN = /^\{\{([^{}]*)\}\}$/;

/** The keys of the `{{KEY}}` tokens in a text, each once and in the order they appear. */
export function tokensOf(text: string): string[] {
  return [...new Set([...text.matchAll(TOKEN)].map((token) => token[1] ?? ''))];
}

/**
 * What is wrong between the tokens of a policy and its placeholders, to be shown before saving (the proxy refuses the same cases): a token with
 * no placeholder, a placeholder with no token, a key defined twice and a key that is not valid. Empty when all is right.
 */
export function placeholderMismatches(odrlText: string, placeholders: PolicyPlaceholder[]): { key: string; problem: 'undefined' | 'unused' | 'duplicated' | 'invalid' }[] {
  const found: { key: string; problem: 'undefined' | 'unused' | 'duplicated' | 'invalid' }[] = [];
  const defined = placeholders.map((one) => one.key);
  const used = tokensOf(odrlText);
  for (const key of used) {
    if (!PLACEHOLDER_KEY.test(key)) found.push({ key, problem: 'invalid' });
    else if (!defined.includes(key)) found.push({ key, problem: 'undefined' });
  }
  defined.forEach((key, index) => {
    if (defined.indexOf(key) !== index) found.push({ key, problem: 'duplicated' });
    else if (!used.includes(key)) found.push({ key, problem: PLACEHOLDER_KEY.test(key) ? 'unused' : 'invalid' });
  });
  return found;
}

/** Whether a value can stand for a placeholder of this type: a number that is one, `true` or `false`, a real date as `YYYY-MM-DD`, any text. */
export function valueFitsType(type: PlaceholderType, value: string | number | boolean): boolean {
  const text = String(value).trim();
  switch (type) {
    case 'number': return text !== '' && Number.isFinite(Number(text));
    case 'boolean': return text === 'true' || text === 'false';
    case 'xsd:date': return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));
    default: return true;
  }
}

/** The value as the JSON type of the placeholder, for when the token is the whole of a JSON string. */
function typed(placeholder: PolicyPlaceholder, value: string | number | boolean): string | number | boolean {
  if (placeholder.type === 'number') return typeof value === 'number' ? value : Number(value);
  if (placeholder.type === 'boolean') return typeof value === 'boolean' ? value : String(value) === 'true';
  return String(value);
}

/**
 * Puts the values the user gave where the `{{KEY}}` tokens are, in every text of the policy (keys included are NOT touched: a token is a value,
 * never a name). It only replaces the value: where the whole text is the token a `number` or a `boolean` placeholder gives that JSON type, and
 * inside a longer text it is written as text. A token with no value given, or one that is not valid for its type, is left as it is; the policy that is given is not changed.
 */
export function fillPlaceholders(
  policy: Record<string, unknown>,
  placeholders: PolicyPlaceholder[],
  values: PlaceholderValues
): Record<string, unknown> {
  const byKey = new Map(placeholders.map((placeholder) => [placeholder.key, placeholder]));

  const fill = (node: unknown): unknown => {
    if (typeof node === 'string') {
      const whole = WHOLE_TOKEN.exec(node)?.[1];
      const usable = (key: string): boolean => byKey.has(key) && key in values && valueFitsType(byKey.get(key)!.type, values[key]);
      if (whole !== undefined && usable(whole)) return typed(byKey.get(whole)!, values[whole]);
      return node.replace(TOKEN, (token, key: string) => (usable(key) ? String(values[key]) : token));
    }
    if (Array.isArray(node)) return node.map(fill);
    if (node && typeof node === 'object') {
      return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, fill(value)]));
    }
    return node;
  };

  return fill(policy) as Record<string, unknown>;
}
