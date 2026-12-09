/**
 * The description of a credential (its format and the tree of its claims) and what is worked out from it: the JSONPath of a claim.
 *
 * The seller describes the credential once, and the claims that the configuration asks for are chosen on that description, so that
 * the `path` is not typed. The description is kept inside the configuration (`format`, `basePath`, `schema`) and is never sent to the
 * verifier: see `toVerifierConfig`.
 */

export const SCHEMA_NODE_TYPES = ['string', 'number', 'boolean', 'object', 'array', 'role'] as const;
export type SchemaNodeType = (typeof SCHEMA_NODE_TYPES)[number];

/** What a node is, apart from its name: the element of an array has a shape and no name. */
export interface SchemaShape {
  type: SchemaNodeType;
  /** The fields of an `object`. */
  children?: SchemaNode[];
  /** The type of the elements of an `array`. */
  items?: SchemaShape;
}

export interface SchemaNode extends SchemaShape {
  name: string;
}

/** The kind of allowed values that a claim on a node takes: the same as the node, with `string` written as `text` in the form. */
export type SchemaValueType = 'text' | 'number' | 'boolean';

export interface CredentialFormat {
  id: string;
  /** Where the paths start. The verifier evaluates them on the claims of the credential, which is `$` in every format it reads. */
  basePath: string;
  /** The names that the verifier does not let a path reach, so that the tree does not take them. */
  reserved: string[];
}

const W3C_RESERVED = ['id'];
const SD_JWT_RESERVED = ['iss', 'vct', 'nbf', 'iat', 'exp'];

/** The formats that are offered (`mso_mdoc` is not: the verifier does not read it). The first is the one a new description starts with. */
export const CREDENTIAL_FORMATS: CredentialFormat[] = [
  { id: 'dc+sd-jwt', basePath: '$', reserved: SD_JWT_RESERVED },
  { id: 'jwt_vc_json', basePath: '$', reserved: W3C_RESERVED },
  { id: 'vc+jwt', basePath: '$', reserved: W3C_RESERVED },
  { id: 'ldp_vc', basePath: '$', reserved: W3C_RESERVED },
  // Deprecated: the earlier name of `dc+sd-jwt`, kept last so that the configurations that have it still show it
  { id: 'vc+sd-jwt', basePath: '$', reserved: SD_JWT_RESERVED },
];

export const formatOf = (id: string): CredentialFormat | undefined => CREDENTIAL_FORMATS.find((format) => format.id === id);

/** The path that a format starts from, `$` when the format is not one that is known. */
export const defaultBasePath = (formatId: string): string => formatOf(formatId)?.basePath ?? '$';

/** Whether the format does not let the name be a claim: `iss` in SD-JWT, `id` in the W3C formats. */
export const isReservedName = (formatId: string, name: string): boolean => formatOf(formatId)?.reserved.includes(name) ?? false;

/** A base path has to start from the claims of the credential. */
export const isValidBasePath = (basePath: string): boolean => /^\$(?:[.[]|$)/.test(basePath.trim());

/** What `role` stands for, written out: `roles` is a list of `{ target, names }`. */
export const ROLE_TARGET = 'target';
export const ROLE_NAMES = 'names';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isShape = (value: unknown, named: boolean): value is SchemaShape => {
  if (!isRecord(value)) return false;
  const { name, type, children, items } = value;
  // An empty name is something the form can show (a field just added): it is a problem of the description, not of its shape
  if (named && typeof name !== 'string') return false;
  if (typeof type !== 'string' || !(SCHEMA_NODE_TYPES as readonly string[]).includes(type)) return false;
  if (type === 'object') return Array.isArray(children) && children.every((child) => isShape(child, true));
  if (type === 'array') return isShape(items, false);
  return children === undefined && items === undefined;
};

/** Whether a stored value is a description that the form can show: a list of nodes with a name, a type and what the type asks for. */
export const isSchema = (value: unknown): value is SchemaNode[] =>
  Array.isArray(value) && value.every((node) => isShape(node, true));

/** What is wrong with the name of a field of the description. */
export type NodeProblem = 'empty' | 'duplicate' | 'reserved';

/**
 * What is wrong with the name of a field, or undefined when nothing is: it is empty, another field of the same level has it, or (at the
 * top level, which is where the claims of the credential are) the format does not let a path reach it.
 */
export const nodeProblem = (formatId: string, siblings: SchemaNode[], node: SchemaNode, topLevel: boolean): NodeProblem | undefined => {
  if (node.name.trim() === '') return 'empty';
  if (siblings.some((sibling) => sibling !== node && sibling.name === node.name)) return 'duplicate';
  return topLevel && isReservedName(formatId, node.name) ? 'reserved' : undefined;
};

const shapeHasProblem = (formatId: string, shape: SchemaShape): boolean =>
  (shape.children ? hasProblems(formatId, shape.children, false) : false) || (shape.items ? shapeHasProblem(formatId, shape.items) : false);

const hasProblems = (formatId: string, nodes: SchemaNode[], topLevel: boolean): boolean =>
  nodes.some((node) => nodeProblem(formatId, nodes, node, topLevel) !== undefined || shapeHasProblem(formatId, node));

/** Whether any field of the description has a name that is wrong. */
export const schemaHasProblems = (formatId: string, schema: SchemaNode[]): boolean => hasProblems(formatId, schema, true);

/** Whether the description has the `role` shortcut: there can be only one, since it stands for the `roles` of the credential. */
export const hasRole = (schema: SchemaNode[]): boolean => schema.some((node) => node.type === 'role');

/** A name as a step of a path: `.name`, or `['name']` when it is not a plain identifier. */
const stepOf = (name: string): string =>
  /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? `.${name}` : `['${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}']`;

/** A text as a JSONPath string literal. */
const literalOf = (text: string): string => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** The fields that a node opens: those of an object, or of the objects of a list, however many lists are nested. */
const fieldsOf = (shape: SchemaShape): SchemaNode[] | undefined => {
  let inner = shape;
  while (inner.type === 'array' && inner.items) inner = inner.items;
  return inner.type === 'object' ? inner.children : undefined;
};

/** The `[*]` that goes after a node for each level of list it has: `names[*]`, and `matrix[*][*]` for a list of lists. */
const wildcardsOf = (shape: SchemaShape): string => (shape.type === 'array' && shape.items ? `[*]${wildcardsOf(shape.items)}` : '');

/** The node that a list of names reaches, going into the elements of the lists on the way, or undefined when a name is not there. */
export const nodeAt = (schema: SchemaNode[], ref: string[]): SchemaNode | undefined => {
  let fields: SchemaNode[] | undefined = schema;
  let node: SchemaNode | undefined;
  for (const name of ref) {
    node = fields?.find((candidate) => candidate.name === name);
    if (!node) return undefined;
    fields = fieldsOf(node);
  }
  return node;
};

/** The kind of allowed values that a node takes, or undefined when it is not one that can be asked for (an object, a list of objects). */
export const valueTypeOfNode = (node: SchemaShape): SchemaValueType | undefined => {
  switch (node.type) {
    case 'string':
    case 'role':
      return 'text';
    case 'number':
    case 'boolean':
      return node.type;
    case 'array':
      return node.items ? valueTypeOfNode(node.items) : undefined;
    default:
      return undefined;
  }
};

/** A field of the description that a requirement can be asked of: the names that lead to it, and the field itself. */
export interface SchemaChoice {
  ref: string[];
  node: SchemaNode;
}

/** Every field that holds a value, however deep (a field of an object, of the objects of a list), in the order of the description. */
export const selectableFields = (schema: SchemaNode[], prefix: string[] = []): SchemaChoice[] =>
  schema.flatMap((node) => {
    if (node.name.trim() === '') return [];
    const ref = [...prefix, node.name];
    if (valueTypeOfNode(node) !== undefined) return [{ ref, node }];
    return selectableFields(fieldsOf(node) ?? [], ref);
  });

/**
 * The path of a claim: where the paths start plus a step for each name of `ref`. A list is crossed with `[*]`, and `role` is written
 * out as `roles[*].names[*]`, or `roles[?(@.target=="…")].names[*]` when it is asked for one target.
 *
 * It is undefined when the claim cannot be worked out: the names are not in the description (it was edited after the claim was
 * chosen), or they lead to something that is not a value (an object, a list of objects).
 */
export const pathOf = (basePath: string, schema: SchemaNode[], ref: string[], target = ''): string | undefined => {
  const node = nodeAt(schema, ref);
  if (!node || valueTypeOfNode(node) === undefined) return undefined;

  let path = basePath.trim();
  let fields: SchemaNode[] | undefined = schema;
  for (const name of ref.slice(0, -1)) {
    const step: SchemaNode | undefined = fields?.find((candidate) => candidate.name === name);
    if (!step) return undefined;
    path += stepOf(step.name) + wildcardsOf(step);
    fields = fieldsOf(step);
  }

  if (node.type === 'role') {
    const filter = target.trim() === '' ? '[*]' : `[?(@.${ROLE_TARGET}==${literalOf(target.trim())})]`;
    return `${path}${stepOf(node.name)}${filter}${stepOf(ROLE_NAMES)}[*]`;
  }
  return path + stepOf(node.name) + wildcardsOf(node);
};

/**
 * A credential configuration as the verifier and the trusted issuers list know it: the `credentialsType`, the `validFor` (`from` and
 * `to`) and, for each claim, its `name`, `path` and `allowedValues`. Whatever else the portal keeps in the configuration (the
 * description of the credential, the way a claim was chosen) stays out, so that what is sent is only what the other side expects.
 */
export const toVerifierConfig = (config: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = { credentialsType: config['credentialsType'] };
  const validFor = config['validFor'];
  if (isRecord(validFor)) {
    const period = {
      ...(validFor['from'] !== undefined ? { from: validFor['from'] } : {}),
      ...(validFor['to'] !== undefined ? { to: validFor['to'] } : {}),
    };
    if (Object.keys(period).length > 0) out['validFor'] = period;
  }
  const claims = config['claims'];
  if (Array.isArray(claims)) {
    out['claims'] = claims.filter(isRecord).map((claim) => ({
      name: claim['name'],
      ...(claim['path'] !== undefined ? { path: claim['path'] } : {}),
      allowedValues: claim['allowedValues'] ?? [],
    }));
  }
  return out;
};
