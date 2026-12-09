import { AbstractControl, ValidationErrors } from '@angular/forms';
import { isSchema, isValidBasePath, pathOf, SchemaNode } from './credential-schema';

/**
 * A credential configuration (what the characteristic `credentialsConfiguration` holds) as the fields of a form, and back.
 *
 * It follows the `Credentials` of the trusted issuers list API: a `credentialsType`, an optional `validFor` (`from` and `to`) and
 * `claims`, each with a `name`, a `path` (a JSONPath) and the `allowedValues`. What the form does not know (any other key, of the
 * configuration, of `validFor` or of a claim) is kept as it came and written back, so that editing in the form never takes
 * anything out. What the form cannot show at all (a type that is not a text, values of different kinds) is said, so that the
 * configuration stays in the JSON.
 */

/** The most a `credentialsType` can have: what the proxy accepts. */
export const MAX_CREDENTIALS_TYPE = 200;

export const CLAIM_VALUE_TYPES = ['text', 'number', 'boolean'] as const;
export type ClaimValueType = (typeof CLAIM_VALUE_TYPES)[number];

export interface ClaimModel {
  name: string;
  path: string;
  valueType: ClaimValueType;
  /** The allowed values as typed: texts, numbers written out, or `true` / `false`. */
  values: string[];
  /**
   * The names that lead to the claim in the description of the credential (`schema`); when there are some, the `path` is worked out
   * from them and what is in `path` is only what it was last time. Empty when the path is the seller's own.
   */
  ref: string[];
  /** For a claim on a `role` node, the target (a DID) the roles are asked for; empty for any. */
  target: string;
  /** The keys of the claim that the form does not know. */
  rest: Record<string, unknown>;
}

export interface ConfigModel {
  credentialsType: string;
  /** `YYYY-MM-DDTHH:mm:ss` in the time zone of whoever edits, as a `datetime-local` field has it; empty when there is none. */
  validFrom: string;
  validTo: string;
  /**
   * The date as the configuration had it (`2023-07-21T17:32:28.123+02:00`, say), empty when it had none. It is written back as it was
   * for as long as the field is not edited, because a date in local time cannot always be turned back into the same text (the
   * milliseconds, the offset, the hour that is repeated when the clocks go back).
   */
  validFromIso: string;
  validToIso: string;
  claims: ClaimModel[];
  /** The format of the credential (`dc+sd-jwt`, `jwt_vc_json`...); empty when the configuration does not say. */
  format: string;
  /** Where the paths that are worked out start; empty when the configuration has none (it is then `$`). */
  basePath: string;
  /** The description of the credential: the tree of its claims. Empty when there is none, and the paths are written by hand. */
  schema: SchemaNode[];
  /** The keys of the configuration that the form does not know. */
  rest: Record<string, unknown>;
  /** The keys of `validFor` that the form does not know. */
  validForRest: Record<string, unknown>;
}

/** Why a configuration cannot be shown in the form. */
export type ParseFailure =
  | 'invalidJson'
  | 'notObject'
  | 'typeNotText'
  | 'validForShape'
  | 'validForDate'
  | 'claimsShape'
  | 'claimShape'
  | 'valuesShape'
  | 'formatShape'
  | 'basePathShape'
  | 'schemaShape';

export type Parsed = { ok: true; model: ConfigModel } | { ok: false; reason: ParseFailure };

export const emptyConfig = (): ConfigModel => ({
  credentialsType: '', validFrom: '', validTo: '', validFromIso: '', validToIso: '', claims: [], format: '', basePath: '', schema: [],
  rest: {}, validForRest: {},
});

export const emptyClaim = (): ClaimModel => ({ name: '', path: '', valueType: 'text', values: [], ref: [], target: '', rest: {} });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** An ISO 8601 date and time with its time zone (`Z` or an offset): without it the instant it means would not be known. */
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

const pad = (value: number): string => String(value).padStart(2, '0');

/** An instant as the text of a `datetime-local` field: its date and time in the time zone of whoever is looking at it. */
const localTextOf = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

/** An ISO date as the text of a `datetime-local` field, in the time zone of whoever edits, or undefined when it is not a date with its time zone. */
export const isoToLocal = (iso: string): string | undefined => {
  if (!ISO.test(iso)) return undefined;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? undefined : localTextOf(date);
};

/** The text of a `datetime-local` field (with or without seconds), which is in the time zone of whoever edits, as an ISO date in UTC. */
export const localToIso = (local: string): string => {
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().replace(/\.\d{3}Z$/, 'Z');
};

/** A date to write: the one the configuration had while the field still says what it said, and the one of the field when it was edited. */
const dateToWrite = (local: string, original: string): string | undefined => {
  if (!local) return undefined;
  if (original && isoToLocal(original) === local) return original;
  return localToIso(local) || undefined;
};

/** The kind of the allowed values of a claim, or undefined when they are of several kinds or are not plain values. */
const valueTypeOf = (values: unknown[]): ClaimValueType | undefined => {
  if (values.every((value) => typeof value === 'string')) return 'text';
  if (values.every((value) => typeof value === 'number' && Number.isFinite(value))) return 'number';
  if (values.every((value) => typeof value === 'boolean')) return 'boolean';
  return undefined;
};

export function parseConfig(text: string): Parsed {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'invalidJson' };
  }
  if (!isRecord(json)) return { ok: false, reason: 'notObject' };

  const { credentialsType, validFor, claims, format, basePath, schema, ...rest } = json;
  if (credentialsType !== undefined && typeof credentialsType !== 'string') return { ok: false, reason: 'typeNotText' };
  if (format !== undefined && typeof format !== 'string') return { ok: false, reason: 'formatShape' };
  if (basePath !== undefined && (typeof basePath !== 'string' || !isValidBasePath(basePath))) return { ok: false, reason: 'basePathShape' };
  if (schema !== undefined && !isSchema(schema)) return { ok: false, reason: 'schemaShape' };

  const model = emptyConfig();
  model.credentialsType = credentialsType ?? '';
  model.format = format ?? '';
  model.basePath = basePath ?? '';
  model.schema = schema ?? [];
  model.rest = rest;

  if (validFor !== undefined) {
    if (!isRecord(validFor)) return { ok: false, reason: 'validForShape' };
    const { from, to, ...others } = validFor;
    for (const [key, original, value] of [['validFrom', 'validFromIso', from], ['validTo', 'validToIso', to]] as const) {
      if (value === undefined) continue;
      const local = typeof value === 'string' ? isoToLocal(value) : undefined;
      if (local === undefined) return { ok: false, reason: 'validForDate' };
      model[key] = local;
      model[original] = value as string;
    }
    model.validForRest = others;
  }

  if (claims !== undefined) {
    if (!Array.isArray(claims)) return { ok: false, reason: 'claimsShape' };
    for (const claim of claims) {
      if (!isRecord(claim)) return { ok: false, reason: 'claimShape' };
      const { name, path, allowedValues, ref, target, ...claimRest } = claim;
      if ((name !== undefined && typeof name !== 'string') || (path !== undefined && typeof path !== 'string')) {
        return { ok: false, reason: 'claimShape' };
      }
      if (ref !== undefined && !(Array.isArray(ref) && ref.every((step) => typeof step === 'string'))) return { ok: false, reason: 'claimShape' };
      if (target !== undefined && typeof target !== 'string') return { ok: false, reason: 'claimShape' };
      if (allowedValues !== undefined && !Array.isArray(allowedValues)) return { ok: false, reason: 'valuesShape' };
      const valueType = valueTypeOf(allowedValues ?? []);
      if (valueType === undefined) return { ok: false, reason: 'valuesShape' };
      model.claims.push({
        name: name ?? '',
        path: path ?? '',
        valueType,
        values: (allowedValues ?? []).map((value) => String(value)),
        ref: ref ?? [],
        target: target ?? '',
        rest: claimRest,
      });
    }
  }
  return { ok: true, model };
}

/** The values of a claim as JSON: numbers as numbers and booleans as booleans, the way the verifier compares them. */
const valuesOf = (claim: ClaimModel): unknown[] => {
  switch (claim.valueType) {
    case 'number': return claim.values.map((value) => Number(value));
    case 'boolean': return claim.values.map((value) => value === 'true');
    default: return claim.values;
  }
};

/**
 * The path of a claim: worked out from the description of the credential when the claim was chosen on it, and the one it had when
 * that cannot be done (a node that was removed or renamed), so that nothing is lost; `undefined` there is a claim that is broken.
 */
export const claimPath = (model: ConfigModel, claim: ClaimModel): string | undefined =>
  claim.ref.length === 0 ? claim.path : pathOf(model.basePath || '$', model.schema, claim.ref, claim.target);

/** Whether a claim was chosen on the description of the credential and what it leads to is no longer there. */
export const isBrokenClaim = (model: ConfigModel, claim: ClaimModel): boolean => claimPath(model, claim) === undefined;

/** What is wrong with a claim, so that it is not written as if it were whole. */
export type ClaimProblem = 'name' | 'values' | 'notNumber' | 'broken';

export const claimProblems = (model: ConfigModel, claim: ClaimModel): ClaimProblem[] => {
  const problems: ClaimProblem[] = [];
  if (claim.name.trim() === '') problems.push('name');
  if (claim.values.length === 0) problems.push('values');
  else if (claim.valueType === 'number' && claim.values.some((value) => !isNumberText(value))) problems.push('notNumber');
  if (isBrokenClaim(model, claim)) problems.push('broken');
  return problems;
};

export const hasClaimProblems = (model: ConfigModel): boolean => model.claims.some((claim) => claimProblems(model, claim).length > 0);

export function serializeConfig(model: ConfigModel): Record<string, unknown> {
  const out: Record<string, unknown> = { credentialsType: model.credentialsType };
  if (model.format) out['format'] = model.format;
  if (model.basePath) out['basePath'] = model.basePath;
  if (model.schema.length > 0) out['schema'] = model.schema;
  const from = dateToWrite(model.validFrom, model.validFromIso);
  const to = dateToWrite(model.validTo, model.validToIso);
  const validFor = {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...model.validForRest,
  };
  if (Object.keys(validFor).length > 0) out['validFor'] = validFor;
  out['claims'] = model.claims.map((claim) => {
    const path = claimPath(model, claim) ?? claim.path;
    return {
      name: claim.name,
      ...(path ? { path } : {}),
      allowedValues: valuesOf(claim),
      ...(claim.ref.length > 0 ? { ref: claim.ref } : {}),
      ...(claim.ref.length > 0 && claim.target ? { target: claim.target } : {}),
      ...claim.rest,
    };
  });
  return { ...out, ...model.rest };
}

/** The configuration as the text that the field keeps. */
export const configText = (model: ConfigModel): string => JSON.stringify(serializeConfig(model), null, 2);

/** Whether a text is a number that a claim can allow (`Number('')` is 0, which is not one). */
export const isNumberText = (value: string): boolean => value.trim() !== '' && Number.isFinite(Number(value));

/** The keys of the error messages of the field, by what is wrong with the configuration. */
export const CONFIG_ERROR_MESSAGES: Record<string, string> = {
  invalidJson: 'CREDENTIAL_CONFIGS._config_invalid_json',
  notObject: 'CREDENTIAL_CONFIGS._config_not_object',
  missingType: 'CREDENTIAL_CONFIGS._config_missing_type',
  typeTooLong: 'CREDENTIAL_CONFIGS._config_type_too_long',
  claimsInvalid: 'CREDENTIAL_CONFIGS._claims_invalid',
  schemaInvalid: 'CREDENTIAL_CONFIGS._schema_invalid',
};

/**
 * What the proxy asks of a configuration, so that it is told in the field and not when it is sent: well-formed JSON, an object (not a
 * list, nor a single value) and, at least, a `credentialsType` that is a text that is not empty.
 */
export function credentialConfigValidator(control: AbstractControl): ValidationErrors | null {
  const text = control.value;
  if (typeof text !== 'string' || text.trim() === '') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { invalidJson: true };
  }
  if (!isRecord(parsed)) return { notObject: true };
  const type = parsed['credentialsType'];
  if (typeof type !== 'string' || type.trim() === '') return { missingType: true };
  return type.trim().length > MAX_CREDENTIALS_TYPE ? { typeTooLong: true } : null;
}
