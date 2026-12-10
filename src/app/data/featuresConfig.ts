import { environment } from 'src/environments/environment';

export type FeatureFlagKey =
  | 'purchaseEnabled'
  | 'quotesEnabled'
  | 'tenderingEnabled'
  | 'dataSpaceEnabled'
  | 'dspEnabled'
  | 'catalogManagementEnabled'
  | 'launchValidationEnabled'
  | 'tenderDevButtonsOpenCloseEnabled'
  | 'datasetsEnabled'
  | 'apiAccessEnabled'
  | 'credentialTemplatesEnabled'
  | 'policyTemplatesEnabled'
  | 'blueprintsEnabled'
  | 'softwareEnabled';

// Runtime-only flags come from the deployment, not from the admin toggles in FEATURE_FLAG_DEFINITIONS.
// Whether datasets can be made from a file depends on a file service being deployed, which an admin toggle cannot guarantee.
export type RuntimeFeatureFlagKey = FeatureFlagKey | 'searchEnabled' | 'datasetFilesEnabled';

export type FeaturesConfig = Partial<Record<RuntimeFeatureFlagKey, boolean>> & Record<string, boolean | undefined>;

export interface FeatureFlagDefinition {
  key: FeatureFlagKey;
  labelKey: string;
  descriptionKey: string;
}

export const FEATURE_FLAG_DEFINITIONS: FeatureFlagDefinition[] = [
  {
    key: 'quotesEnabled',
    labelKey: 'ADMIN.FEATURES._quotes_label',
    descriptionKey: 'ADMIN.FEATURES._quotes_description'
  },
  {
    key: 'purchaseEnabled',
    labelKey: 'ADMIN.FEATURES._purchases_label',
    descriptionKey: 'ADMIN.FEATURES._purchases_description'
  },
  {
    key: 'tenderingEnabled',
    labelKey: 'ADMIN.FEATURES._tendering_label',
    descriptionKey: 'ADMIN.FEATURES._tendering_description'
  },
  {
    key: 'dataSpaceEnabled',
    labelKey: 'ADMIN.FEATURES._data_space_label',
    descriptionKey: 'ADMIN.FEATURES._data_space_description'
  },
  {
    key: 'dspEnabled',
    labelKey: 'ADMIN.FEATURES._dsp_label',
    descriptionKey: 'ADMIN.FEATURES._dsp_description'
  },
  {
    key: 'catalogManagementEnabled',
    labelKey: 'ADMIN.FEATURES._catalog_management_label',
    descriptionKey: 'ADMIN.FEATURES._catalog_management_description'
  },
  {
    key: 'launchValidationEnabled',
    labelKey: 'ADMIN.FEATURES._launch_validation_label',
    descriptionKey: 'ADMIN.FEATURES._launch_validation_description'
  },
  {
    key: 'tenderDevButtonsOpenCloseEnabled',
    labelKey: 'ADMIN.FEATURES._tender_dev_actions_label',
    descriptionKey: 'ADMIN.FEATURES._tender_dev_actions_description'
  },
  {
    key: 'datasetsEnabled',
    labelKey: 'ADMIN.FEATURES._datasets_label',
    descriptionKey: 'ADMIN.FEATURES._datasets_description'
  },
  {
    key: 'apiAccessEnabled',
    labelKey: 'ADMIN.FEATURES._api_access_label',
    descriptionKey: 'ADMIN.FEATURES._api_access_description'
  },
  {
    key: 'credentialTemplatesEnabled',
    labelKey: 'ADMIN.FEATURES._credential_templates_label',
    descriptionKey: 'ADMIN.FEATURES._credential_templates_description'
  },
  {
    key: 'policyTemplatesEnabled',
    labelKey: 'ADMIN.FEATURES._policy_templates_label',
    descriptionKey: 'ADMIN.FEATURES._policy_templates_description'
  },
  {
    key: 'blueprintsEnabled',
    labelKey: 'ADMIN.FEATURES._blueprints_label',
    descriptionKey: 'ADMIN.FEATURES._blueprints_description'
  },
  {
    key: 'softwareEnabled',
    labelKey: 'ADMIN.FEATURES._software_label',
    descriptionKey: 'ADMIN.FEATURES._software_description'
  }
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readBoolean(source: Record<string, unknown>, key: RuntimeFeatureFlagKey): boolean | undefined {
  const value = source[key];
  return typeof value === 'boolean' ? value : undefined;
}

export function readFeaturesConfig(config: unknown): FeaturesConfig {
  const source = isRecord(config) ? config : {};

  const result: FeaturesConfig = {};

  result.searchEnabled = readBoolean(source, 'searchEnabled');
  result.datasetsEnabled = readBoolean(source, 'datasetsEnabled');
  result.datasetFilesEnabled = readBoolean(source, 'datasetFilesEnabled');
  result.apiAccessEnabled = readBoolean(source, 'apiAccessEnabled');
  result.credentialTemplatesEnabled = readBoolean(source, 'credentialTemplatesEnabled');
  result.policyTemplatesEnabled = readBoolean(source, 'policyTemplatesEnabled');
  result.blueprintsEnabled = readBoolean(source, 'blueprintsEnabled');
  result.softwareEnabled = readBoolean(source, 'softwareEnabled');
  result.purchaseEnabled = readBoolean(source, 'purchaseEnabled');
  result.quotesEnabled = readBoolean(source, 'quotesEnabled');
  result.tenderingEnabled = readBoolean(source, 'tenderingEnabled');
  result.dataSpaceEnabled = readBoolean(source, 'dataSpaceEnabled');
  result.dspEnabled = readBoolean(source, 'dspEnabled');
  result.catalogManagementEnabled = readBoolean(source, 'catalogManagementEnabled');
  result.launchValidationEnabled = readBoolean(source, 'launchValidationEnabled');
  result.tenderDevButtonsOpenCloseEnabled = readBoolean(source, 'tenderDevButtonsOpenCloseEnabled');

  return result;
}

export function applyRuntimeFeaturesConfig(config: unknown): void {
  const features = readFeaturesConfig(config);

  const maxSize = isRecord(config) ? config['datasetMaxSizeBytes'] : undefined;
  if (typeof maxSize === 'number' && maxSize > 0) {
    environment.DATASET_MAX_SIZE_BYTES = maxSize;
  }

  const accept = isRecord(config) ? config['datasetAcceptedTypes'] : undefined;
  if (typeof accept === 'string' && accept.trim()) {
    environment.DATASET_ACCEPT = accept.trim();
  }

  environment.SEARCH_ENABLED = features.searchEnabled ?? environment.SEARCH_ENABLED;
  environment.DATASETS_ENABLED = features.datasetsEnabled ?? environment.DATASETS_ENABLED;
  environment.DATASET_FILES_ENABLED = features.datasetFilesEnabled ?? environment.DATASET_FILES_ENABLED;
  environment.API_ACCESS_ENABLED = features.apiAccessEnabled ?? environment.API_ACCESS_ENABLED;
  environment.CREDENTIAL_TEMPLATES_ENABLED = features.credentialTemplatesEnabled ?? environment.CREDENTIAL_TEMPLATES_ENABLED;
  environment.POLICY_TEMPLATES_ENABLED = features.policyTemplatesEnabled ?? environment.POLICY_TEMPLATES_ENABLED;
  environment.BLUEPRINTS_ENABLED = features.blueprintsEnabled ?? environment.BLUEPRINTS_ENABLED;
  environment.SOFTWARE_ENABLED = features.softwareEnabled ?? environment.SOFTWARE_ENABLED;
  environment.PURCHASE_ENABLED = features.purchaseEnabled ?? true;
  environment.QUOTES_ENABLED = features.quotesEnabled ?? false;
  environment.TENDER_ENABLED = features.tenderingEnabled ?? false;
  environment.DATA_SPACE_ENABLED = features.dataSpaceEnabled ?? false;
  environment.DSP_ENABLED = features.dspEnabled ?? environment.DSP_ENABLED;
  environment.CATALOG_MANAGEMENT_ENABLED = features.catalogManagementEnabled ?? environment.CATALOG_MANAGEMENT_ENABLED;
  environment.LAUNCH_VALIDATION_ENABLED = features.launchValidationEnabled ?? false;
  environment.TENDER_DEV_BUTTONS_OPEN_CLOSE_ENABLED = features.tenderDevButtonsOpenCloseEnabled ?? false;
}
