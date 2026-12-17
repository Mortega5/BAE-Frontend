import { environment } from 'src/environments/environment';
import { defaultBasePath, isSchema, pathOf, selectableFields } from 'src/app/shared/forms/credential-config-fields/credential-schema';

export type ClaimOperator = 'odrl:eq' | 'odrl:neq' | 'odrl:gt' | 'odrl:gteq' | 'odrl:lt' | 'odrl:lteq' | 'odrl:hasPart' | 'odrl:isAnyOf' | 'odrl:isNoneOf' | 'odrl:regex';

/** What a claim holds, as the token carries it: the PAP compares values with their type, so a number is not the text of that number. */
export type ClaimType = 'string' | 'number' | 'boolean';

/** What can be asked of a claim, by what it holds (the PAP evaluates them: the verifier only checks the values a configuration allows).
 * A list is only asked whether it has a value, because `hasPart` is the one operator that reads a list. */
export const OPERATORS_BY_TYPE: Record<ClaimType, ClaimOperator[]> = {
  string: ['odrl:eq', 'odrl:neq', 'odrl:isAnyOf', 'odrl:isNoneOf', 'odrl:regex'],
  number: ['odrl:eq', 'odrl:neq', 'odrl:gt', 'odrl:gteq', 'odrl:lt', 'odrl:lteq', 'odrl:isAnyOf', 'odrl:isNoneOf'],
  boolean: ['odrl:eq', 'odrl:neq'],
};
export const LIST_OPERATORS: ClaimOperator[] = ['odrl:hasPart'];
/** The operators that take a set of values, written separated by commas. */
export const SET_OPERATORS: ClaimOperator[] = ['odrl:isAnyOf', 'odrl:isNoneOf'];
export const operatorsFor = (type: ClaimType, list: boolean): ClaimOperator[] => (list ? LIST_OPERATORS : OPERATORS_BY_TYPE[type]);

/** Where the token carries the roles: a list of names at its root, which the verifier puts there for the service (it picks the roles granted for it
 * out of the credential). A list of names is only asked whether it has one. */
export const ROLES_PATH = '$.roles';
/** The path of the role names of a credential, written as a claim: the same roles as a field of type `role`, which the token carries at its root. */
const ROLE_NAMES = /^\$\.roles\[\*\]\.names(\[\*\])?$/;

/** The claim of a credentials configuration a policy can restrict by. */
export interface PolicyClaim {
  name: string;
  /** The path of the claim in the token the buyer presents, which is where the policy reads it from. */
  path: string;
  allowedValues: string[];
  /** What it holds (the elements, when it is a list). */
  type: ClaimType;
  list: boolean;
  /** What can be asked of it. */
  operators: ClaimOperator[];
}

/** A condition of a policy on one claim: the buyer's credential has to carry it with that value. */
export interface ClaimRestriction {
  path: string;
  operator: ClaimOperator;
  value: string | number | boolean | (string | number)[];
}

const LEFT_OPERAND = 'http:jwtValue';
const LOGICAL = 'odrl:LogicalConstraint';
/** The paths the PAP reads: keys separated by dots, with no index and no filter. */
const READABLE_PATH = /^\$(\.[A-Za-z0-9_:-]+)+$/;

/** A list of plain values ends its path like this: the policy reads the whole list, and only asks whether it has a value. */
const LIST_END = '[*]';

/** The path the policy reads a claim at, and what can be asked of it: a list of values is read whole, and only asked whether it has one. */
const readAs = (path: string, type: ClaimType, list = false): Pick<PolicyClaim, 'path' | 'type' | 'list' | 'operators'> => {
  const isList = list || path.endsWith(LIST_END);
  return { path: isList && path.endsWith(LIST_END) ? path.slice(0, -LIST_END.length) : path, type, list: isList, operators: operatorsFor(type, isList) };
};

/** What a listed claim holds, from the values it allows (it has no description to say it). */
const typeOfValues = (values: unknown[]): ClaimType =>
  values.length > 0 && values.every(value => typeof value === 'number') ? 'number'
    : values.length > 0 && values.every(value => typeof value === 'boolean') ? 'boolean' : 'string';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The path of a claim of a credentials configuration (relative to the credential's subject) in the token that carries the credential. */
export function claimPathOf(path: string, root: string = environment.CREDENTIAL_CLAIMS_ROOT): string {
  return `${root}${path.slice(1)}`;
}

/** The claims of a configuration that a policy can read: the fields of the description of the credential (`schema`) and the claims it lists, whose
 * path is a plain one. The rest (a list, a filter) are left out, since the PAP cannot read them. */
export function claimsOf(config: Record<string, unknown> | undefined): PolicyClaim[] {
  const described = describedClaims(config);
  const claims = config?.['claims'];
  const listed = Array.isArray(claims) ? claims.flatMap((claim): PolicyClaim[] => {
    const path = Array.isArray(claim?.['path']) ? claim['path'][0] : claim?.['path'];
    if (!isObject(claim) || typeof claim['name'] !== 'string' || typeof path !== 'string') return [];
    const values = Array.isArray(claim['allowedValues']) ? claim['allowedValues'] : [];
    const allowed = values.filter(v => ['string', 'number', 'boolean'].includes(typeof v)).map(String);
    if (ROLE_NAMES.test(path)) return [{ name: claim['name'], allowedValues: allowed, path: ROLES_PATH, type: 'string', list: true, operators: LIST_OPERATORS }];
    return [{ name: claim['name'], allowedValues: allowed, ...readAs(claimPathOf(path), typeOfValues(values)) }];
  }) : [];
  const seen = new Set<string>();
  return [...described, ...listed].filter(claim => READABLE_PATH.test(claim.path) && !seen.has(claim.path) && !!seen.add(claim.path));
}

/** The fields of the description of the credential, which is where a seller says what it carries; their paths are the ones the description works out. */
function describedClaims(config: Record<string, unknown> | undefined): PolicyClaim[] {
  const raw = config?.['schema'];
  const schema = isObject(raw) ? [raw] : raw;
  if (!isSchema(schema)) return [];
  const format = typeof config?.['format'] === 'string' ? config['format'] : '';
  const basePath = typeof config?.['basePath'] === 'string' && config['basePath'] ? config['basePath'] : defaultBasePath(format);
  return selectableFields(schema).flatMap(({ ref, node }): PolicyClaim[] => {
    if (node.type === 'role') return ref.length === 1 ? [{ name: node.name, path: ROLES_PATH, allowedValues: [], type: 'string', list: true, operators: LIST_OPERATORS }] : [];
    const path = pathOf(basePath, schema, ref);
    if (!path) return [];
    const element = node.type === 'array' ? node.items : node;
    const type: ClaimType = element?.type === 'number' || element?.type === 'boolean' ? element.type : 'string';
    return [{ name: ref.join('.'), allowedValues: type === 'boolean' ? ['true', 'false'] : [], ...readAs(claimPathOf(path), type, node.type === 'array') }];
  });
}

/** The conditions whose claim the configuration still has: the rest go with the claim, or with the configuration when it is taken away. */
export function withoutOrphans(restrictions: ClaimRestriction[], claims: PolicyClaim[]): ClaimRestriction[] {
  const paths = new Set(claims.map(claim => claim.path));
  return restrictions.filter(restriction => paths.has(restriction.path));
}

const permissionsOf = (policy: Record<string, unknown>): Record<string, unknown>[] => {
  const value = policy['odrl:permission'];
  return (Array.isArray(value) ? value : [value]).filter(isObject);
};

/** The conditions of a permission, each one apart: a list, or the ones an `odrl:and` joins. */
function constraintsOf(permission: Record<string, unknown>): unknown[] {
  const constraint = permission['odrl:constraint'];
  if (constraint === undefined) return [];
  if (Array.isArray(constraint)) return constraint;
  if (isObject(constraint) && Array.isArray(constraint['odrl:and'])) return constraint['odrl:and'];
  return [constraint];
}

const isClaimConstraint = (constraint: unknown): constraint is Record<string, unknown> => isObject(constraint) && LEFT_OPERAND in constraint;

const toRestriction = (constraint: Record<string, unknown>): ClaimRestriction => ({
  path: String(constraint[LEFT_OPERAND]),
  operator: ((constraint['odrl:operator'] as { '@id'?: string } | undefined)?.['@id'] ?? 'odrl:eq') as ClaimOperator,
  value: constraint['odrl:rightOperand'] as ClaimRestriction['value'],
});

const toConstraint = (restriction: ClaimRestriction): Record<string, unknown> => ({
  '@type': 'odrl:Constraint',
  [LEFT_OPERAND]: restriction.path,
  'odrl:operator': { '@id': restriction.operator },
  'odrl:rightOperand': restriction.value,
});

/** The claim conditions of a policy, which are the ones of its first permission (they are written in all of them). */
export function restrictionsOf(policy: Record<string, unknown> | undefined): ClaimRestriction[] {
  const permission = policy ? permissionsOf(policy)[0] : undefined;
  return permission ? constraintsOf(permission).filter(isClaimConstraint).map(toRestriction) : [];
}

/** The policy with those claim conditions in each permission, joined by `odrl:and` to what the permission already asks for. The conditions that
 * were not on a claim are kept, and so is a permission that has none. */
export function withRestrictions(policy: Record<string, unknown>, restrictions: ClaimRestriction[]): Record<string, unknown> {
  const restrict = (permission: Record<string, unknown>): Record<string, unknown> => {
    const all = [...constraintsOf(permission).filter(c => !isClaimConstraint(c)), ...restrictions.map(toConstraint)];
    const { 'odrl:constraint': _removed, ...rest } = permission;
    if (all.length === 0) return rest;
    return { ...rest, 'odrl:constraint': all.length === 1 ? all[0] : { '@type': LOGICAL, 'odrl:and': all } };
  };
  const permission = policy['odrl:permission'];
  if (permission === undefined) return policy;
  return { ...policy, 'odrl:permission': Array.isArray(permission) ? permission.map(p => (isObject(p) ? restrict(p) : p)) : restrict(permission as Record<string, unknown>) };
}
