import type { ProductSpecificationCharacteristic } from 'src/app/models/tmf/product-catalog';
import { Dataset, datasetPolicyUid } from 'src/app/services/dataset.service';

/** What the seller starts from: the path of the file is added to the target, and the uid and the buyer are set elsewhere. */
export const DATASET_POLICY_TEMPLATE = JSON.stringify({
  '@context': { odrl: 'http://www.w3.org/ns/odrl/2/' },
  '@type': 'odrl:Policy',
  'odrl:permission': { 'odrl:action': { '@id': 'odrl:read' } },
}, null, 2);

/** An ODRL policy (or a piece of one) as JSON: its shape is the seller's, so it is narrowed where it is read. */
export type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export interface DatasetPolicyCheck {
  policy?: JsonObject;
  /** Translation key of the first problem found */
  error?: string;
}

/** The rules for a custom policy: it is the seller's, so it must be something that can be restricted to the dataset. */
export function checkDatasetPolicy(text: string | null | undefined): DatasetPolicyCheck {
  if (!text?.trim()) return { error: 'DATASETS._policy_error_empty' };

  let policy: unknown;
  try {
    policy = JSON.parse(text);
  } catch {
    return { error: 'DATASETS._policy_error_invalid_json' };
  }
  if (!isObject(policy)) return { error: 'DATASETS._policy_error_not_object' };

  const permission = policy['odrl:permission'];
  if (!isObject(permission)) return { error: 'DATASETS._policy_error_permission' };
  if ('odrl:assignee' in policy || 'odrl:assignee' in permission) return { error: 'DATASETS._policy_error_assignee' };
  if (('odrl:target' in permission && !isObject(permission['odrl:target']))
    || ('odrl:target' in policy && !isObject(policy['odrl:target']))) {
    return { error: 'DATASETS._policy_error_target' };
  }
  return { policy };
}

const POLICY_VALUE_TYPE = 'authorizationPolicy';
const DATASET_VALUE_TYPE = 'dataset';
/** The name of the characteristic that marks the product of a dataset. */
export const DATASET_PRODUCT_MARKER = DATASET_VALUE_TYPE;
/** Where the files of the file service are read from; the proxy checks the policies that name them (see its fileGuards). */
const FILE_PATH_PREFIX = '/private/';
/** What tells in the uid of its policy a dataset served by the seller, which has no file id. */
const EXTERNAL_KEY = 'url';

/** The path an access policy grants for a dataset: the path of its file, or the path of the address the seller serves it from. */
export function datasetPolicyPath(dataset: Dataset): string {
  if (dataset.fileId) return `${FILE_PATH_PREFIX}${dataset.fileId}`;
  try {
    return new URL(dataset.url ?? '').pathname;
  } catch {
    return dataset.url ?? '';
  }
}

const pathConstraint = (path: string) => ({
  '@type': 'odrl:Constraint',
  'odrl:leftOperand': 'http:path',
  'odrl:operator': { '@id': 'odrl:eq' },
  'odrl:rightOperand': path,
});

/** The policy that grants reading one path, without its odrl:uid. There is no assignee (contract-management adds the buyer) and no assigner. */
export function expectedDatasetPolicy(path: string): JsonObject {
  return {
    '@context': { odrl: 'http://www.w3.org/ns/odrl/2/' },
    '@type': 'odrl:Policy',
    'odrl:permission': {
      'odrl:target': { '@type': 'odrl:AssetCollection', 'odrl:source': 'urn:asset', 'odrl:refinement': pathConstraint(path) },
      'odrl:action': { '@id': 'odrl:read' },
    },
  };
}

/** The refinement of a target restricted to one more constraint: and-ed with what it has, never replacing it. */
function refinedWith(refinement: unknown, constraint: JsonObject): JsonObject {
  if (refinement === undefined) return constraint;
  if (isObject(refinement) && Array.isArray(refinement['odrl:and'])) return { ...refinement, 'odrl:and': [...refinement['odrl:and'], constraint] };
  return { '@type': 'odrl:LogicalConstraint', 'odrl:and': [refinement, constraint] };
}

/** A custom policy restricted to the path of one dataset: the constraint is added to the refinement of the permission's target,
 * creating the target if it has none, so the policy can never reach another file. */
export function restrictDatasetPolicy(policy: JsonObject, path: string): JsonObject {
  // The policy passed `checkDatasetPolicy`: its permission is an object and its target, if any, too
  const permission = policy['odrl:permission'] as JsonObject;
  const target = permission['odrl:target'] as JsonObject | undefined;
  const refinement = refinedWith(target?.['odrl:refinement'], pathConstraint(path));
  const restricted = target
    ? { ...target, 'odrl:refinement': refinement }
    : { '@type': 'odrl:AssetCollection', 'odrl:source': 'urn:asset', 'odrl:refinement': refinement };
  return { ...policy, 'odrl:permission': { ...permission, 'odrl:target': restricted } };
}

/** The characteristics that make a product the one of a dataset: its mark and the access policy that grants reading it. A dataset made
 * private gets the policy of its path; a custom one gets the seller's own, restricted to that path. Either way the uid is forced. */
export function buildDatasetProductCharacteristics(dataset: Dataset, customPolicy?: JsonObject): ProductSpecificationCharacteristic[] {
  const path = datasetPolicyPath(dataset);
  const uid = `${datasetPolicyUid(dataset.id)}:${dataset.fileId || EXTERNAL_KEY}`;
  const policy = customPolicy ? restrictDatasetPolicy(customPolicy, path) : expectedDatasetPolicy(path);
  return [
    {
      name: DATASET_VALUE_TYPE,
      description: 'The product specification sells datasets',
      valueType: DATASET_VALUE_TYPE,
      configurable: false,
      productSpecCharacteristicValue: [{ isDefault: true, value: true }],
    },
    {
      name: POLICY_VALUE_TYPE,
      description: 'Access granted to the buyer',
      valueType: POLICY_VALUE_TYPE,
      configurable: false,
      productSpecCharacteristicValue: [{ isDefault: true, value: [{ ...policy, 'odrl:uid': uid }] }],
    },
  ];
}
