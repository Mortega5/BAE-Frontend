import { jwtDecode } from 'jwt-decode';
import { compile, JSONPathQuery, JSONValue } from 'json-p3';

/**
 * Would a credential pass a credential configuration? Everything here is local: nothing is sent anywhere, and it does not check who
 * signed the credential, only what the configuration asks of the credential.
 *
 * It follows what the verifier does (`VCVerifier/verifier/trustedissuer.go`: `verifyWithCredentialsConfig`, `verifyForType` and
 * `verifyWithJsonPath`), which is not always what one would guess:
 *  - the claims are looked for in the **credential subject** (every key of it but `id`), and only in the first one;
 *  - every type of the credential needs a configuration of its own, except the generic `VerifiableCredential` and
 *    `VerifiablePresentation`, which are skipped when they have none;
 *  - a claim with a `path` whose path finds nothing **passes**: nothing that it forbids is there;
 *  - what the path finds, if it is a list, passes when every value is allowed; an object, when it is one of the allowed objects; a
 *    single value, when it is allowed;
 *  - a claim without a `path` is checked by its `name`: a claim that the subject does not have is skipped, and one that it has has to
 *    be allowed.
 * The paths are JSONPath, evaluated by `json-p3` (RFC 9535). The verifier uses another library, which differs in edge cases; the
 * result is the best a browser can say, and the interface says so.
 */

/** The types that every credential has, which the verifier skips when it has no configuration of them. */
const BASE_TYPES = ['VerifiableCredential', 'VerifiablePresentation'];

export type CredentialReadFailure = 'empty' | 'invalidJson' | 'invalidJwt' | 'notCredential' | 'noSubject';

/** What is needed of a credential to judge it. */
export interface ReadCredential {
  types: string[];
  /** The first credential subject, without its `id`: what the claims are looked for in. */
  subject: Record<string, unknown>;
}

export type ReadResult = { ok: true; credential: ReadCredential } | { ok: false; reason: CredentialReadFailure };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** The object of what a token carries as a credential: the object itself, or the first one of a list of them. */
const firstObject = (value: unknown): Record<string, unknown> | undefined =>
  isRecord(value) ? value : Array.isArray(value) ? value.find(isRecord) : undefined;

/**
 * What is in a JWT that holds a credential: the `vc` of a JWT-VC, or the `verifiableCredential` that the access token of the verifier
 * carries (one credential, or a list of them), or the credential itself when the payload is one.
 */
const credentialOf = (document: Record<string, unknown>): Record<string, unknown> =>
  firstObject(document['vc']) ?? firstObject(document['verifiableCredential']) ?? document;

/**
 * A credential from what the user pasted: the JSON of a verifiable credential or a JWT that holds one (decoded here, not verified).
 */
export function readCredential(input: string): ReadResult {
  const text = input.trim();
  if (text === '') return { ok: false, reason: 'empty' };

  let document: unknown;
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      document = JSON.parse(text);
    } catch {
      return { ok: false, reason: 'invalidJson' };
    }
  } else if (text.split('.').length === 3) {
    try {
      document = jwtDecode<Record<string, unknown>>(text);
    } catch {
      return { ok: false, reason: 'invalidJwt' };
    }
  } else {
    return { ok: false, reason: 'invalidJson' };
  }
  if (!isRecord(document)) return { ok: false, reason: 'notCredential' };

  const credential = credentialOf(document);
  if (credential['credentialSubject'] === undefined && credential['type'] === undefined) {
    return { ok: false, reason: 'notCredential' };
  }

  // The verifier looks only at the first subject
  const subjects = credential['credentialSubject'];
  const first = Array.isArray(subjects) ? subjects[0] : subjects;
  if (!isRecord(first)) return { ok: false, reason: 'noSubject' };
  const subject: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(first)) {
    // `id` is kept apart by the verifier when it is a text, and stays a claim otherwise
    if (key === 'id' && typeof value === 'string') continue;
    subject[key] = value;
  }

  const type = credential['type'];
  const types = typeof type === 'string' ? [type] : Array.isArray(type) ? type.filter((item): item is string => typeof item === 'string') : [];
  return { ok: true, credential: { types, subject } };
}

export type SessionCredentialFailure = 'noSession' | 'noCredentialInToken';

export type SessionCredentialResult = { ok: true; credential: ReadCredential } | { ok: false; reason: SessionCredentialFailure };

/**
 * The credential that a user logged in with, from the access token of their session. The verifier puts it in the token as
 * `verifiableCredential` (a JWT, decoded here and not verified); a session that was not started with a credential (a login with a user and a
 * password, say) has a token that does not carry one, or that is not a JWT at all, and has none to give. What comes back is what is
 * needed to judge it (its types and its subject), not the token.
 */
export function readSessionCredential(token: string | null | undefined): SessionCredentialResult {
  if (!token) return { ok: false, reason: 'noSession' };
  let payload: unknown;
  try {
    payload = jwtDecode<Record<string, unknown>>(token);
  } catch {
    return { ok: false, reason: 'noCredentialInToken' };
  }
  if (!isRecord(payload) || (firstObject(payload['verifiableCredential']) ?? firstObject(payload['vc'])) === undefined) {
    return { ok: false, reason: 'noCredentialInToken' };
  }
  const read = readCredential(token);
  return read.ok ? { ok: true, credential: read.credential } : { ok: false, reason: 'noCredentialInToken' };
}

export type ClaimStatus =
  /** What the path found is allowed. */
  | 'pass'
  /** The path found nothing, so nothing forbidden is there: the verifier lets it pass. */
  | 'noMatch'
  /** A claim by name that the subject does not have: skipped. */
  | 'skipped'
  | 'fail'
  /** The path is not one that can be evaluated (here): the claim does not pass. */
  | 'badPath';

export interface ClaimResult {
  name: string;
  path: string;
  status: ClaimStatus;
  /** What the claim found in the subject: a list for a path that can find several, the value for one that finds one. */
  found?: unknown;
  /** What it found that is not allowed, when it fails: the values of a list that are not, or the object or value itself. */
  rejected?: unknown[];
  allowed: unknown[];
}

export type TypeStatus =
  /** The type of the configuration: its claims are checked. */
  | 'checked'
  /** A generic type with no configuration: skipped. */
  | 'base'
  /** A type that this configuration does not cover: the verifier rejects the credential. */
  | 'notCovered';

export interface TypeResult {
  type: string;
  status: TypeStatus;
}

/** Why a credential cannot be judged by a configuration, as opposed to failing it. */
export type ValidationProblem = 'configInvalid' | 'typeMissing';

export interface ValidationResult {
  passed: boolean;
  problem?: ValidationProblem;
  types: TypeResult[];
  claims: ClaimResult[];
}

export const deepEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((item, index) => deepEqual(item, b[index]));
  if (isRecord(a)) {
    if (!isRecord(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => key in b && deepEqual(a[key], b[key]));
  }
  return false;
};

/** The kinds of segment and of selector of `json-p3`, which its package does not export: its own `CHILD_SEGMENT`, `NAME_SELECTOR` and `INDEX_SELECTOR`. */
const CHILD_SEGMENT = 1;
const INDEX_SELECTOR = 4;
const NAME_SELECTOR = 8;

/**
 * Whether a path can only find one value (names and indexes, no wildcard, filter, slice, union or `..`). The verifier's library gives
 * the value itself for such a path and a list for any other, even when the list has one value, and that changes how it is judged.
 */
export const isSingularPath = (query: JSONPathQuery): boolean =>
  (query.segments as unknown as { kind: number; selectors: { kind: number }[] }[]).every(
    (segment) =>
      segment.kind === CHILD_SEGMENT &&
      segment.selectors.length === 1 &&
      (segment.selectors[0].kind === NAME_SELECTOR || segment.selectors[0].kind === INDEX_SELECTOR),
  );

/**
 * What is wrong with the syntax of a path, in the words of the library, or undefined when it can be read (and when it is empty, which is
 * not a path to check: a claim with none is looked for by its name). It is RFC 9535 that is asked, which the verifier's library does not
 * follow to the letter, so it can say that a path is wrong that the verifier would read: it is a warning for whoever writes the path,
 * which the verifier does not give (a path it cannot read is skipped, and its claim passes).
 */
export function pathSyntaxError(path: string): string | undefined {
  if (path.trim() === '') return undefined;
  try {
    compile(path);
    return undefined;
  } catch (error) {
    return String((error as Error)?.message ?? error).split('\n')[0];
  }
}

const allowedOf = (claim: Record<string, unknown>): unknown[] => (Array.isArray(claim['allowedValues']) ? claim['allowedValues'] : []);

/** A claim with a path, as `verifyWithJsonPath` judges it. */
function checkPath(subject: Record<string, unknown>, path: string, allowed: unknown[]): Pick<ClaimResult, 'status' | 'found' | 'rejected'> {
  let query: JSONPathQuery;
  let nodes: { value: JSONValue }[];
  try {
    query = compile(path);
    nodes = query.find(subject as JSONValue);
  } catch {
    return { status: 'badPath' };
  }
  if (nodes.length === 0) return { status: 'noMatch' };

  const found: unknown = isSingularPath(query) ? nodes[0].value : nodes.map((node) => node.value);
  if (Array.isArray(found)) {
    const rejected = found.filter((value) => !allowed.some((candidate) => deepEqual(value, candidate)));
    return rejected.length === 0 ? { status: 'pass', found } : { status: 'fail', found, rejected };
  }
  if (isRecord(found)) {
    // The verifier only compares an object with objects: one allowed value that is not an object allows none
    const objects = allowed.every(isRecord);
    return objects && allowed.some((candidate) => deepEqual(found, candidate))
      ? { status: 'pass', found }
      : { status: 'fail', found, rejected: [found] };
  }
  return allowed.some((candidate) => deepEqual(found, candidate))
    ? { status: 'pass', found }
    : { status: 'fail', found, rejected: [found] };
}

/** A claim with no path, as the verifier judges the ones from before paths: by its name. */
function checkName(subject: Record<string, unknown>, name: string, allowed: unknown[]): Pick<ClaimResult, 'status' | 'found' | 'rejected'> {
  if (!Object.prototype.hasOwnProperty.call(subject, name)) return { status: 'skipped' };
  const found = subject[name];
  return allowed.some((candidate) => deepEqual(found, candidate))
    ? { status: 'pass', found }
    : { status: 'fail', found, rejected: [found] };
}

/** Judges a credential by a credential configuration (the object, as the characteristic holds it). */
export function validateCredential(credential: ReadCredential, config: unknown): ValidationResult {
  const credentialsType = isRecord(config) && typeof config['credentialsType'] === 'string' ? config['credentialsType'].trim() : '';
  if (!isRecord(config) || credentialsType === '') {
    return { passed: false, problem: 'configInvalid', types: [], claims: [] };
  }

  const types: TypeResult[] = credential.types.map((type) => ({
    type,
    status: type === credentialsType ? 'checked' : BASE_TYPES.includes(type) ? 'base' : 'notCovered',
  }));
  const applies = types.some((item) => item.status === 'checked');
  if (!applies) {
    // The configuration is for another kind of credential: it says nothing about this one
    return { passed: false, problem: 'typeMissing', types, claims: [] };
  }

  const claims: ClaimResult[] = (Array.isArray(config['claims']) ? config['claims'] : []).filter(isRecord).map((claim) => {
    const name = typeof claim['name'] === 'string' ? claim['name'] : '';
    const path = typeof claim['path'] === 'string' ? claim['path'] : '';
    const allowed = allowedOf(claim);
    return { name, path, allowed, ...(path ? checkPath(credential.subject, path, allowed) : checkName(credential.subject, name, allowed)) };
  });

  const passed = types.every((item) => item.status !== 'notCovered') && claims.every((claim) => claim.status !== 'fail' && claim.status !== 'badPath');
  return { passed, types, claims };
}
