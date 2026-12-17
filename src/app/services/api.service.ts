import { Injectable, inject } from '@angular/core';
import { environment } from 'src/environments/environment';
import {
  API_CHARACTERISTICS,
  API_LIST_FILTER,
  API_PRODUCT_MARKER,
  ApiAction,
  ApiDefinition,
  ApiOperation,
} from '../models/api-access.model';
import type { ClaimRestriction } from 'src/app/shared/forms/claim-restrictions/claim-restrictions';
import { ProductSpecification_Create } from '../models/tmf/product-catalog';
import { PageRequest, PageResult } from '../models/pagination.model';
import { CREDENTIALS_SCHEMA_LOCATION } from '../models/product-characteristics';
import { buildApiPolicyCharacteristic } from './api-policy';
import { ProductSpecServiceService } from './product-spec-service.service';
import { ServiceSpecServiceService } from './service-spec-service.service';

/** One value of a stored characteristic. */
export interface StoredCharacteristicValue {
  isDefault?: boolean;
  value?: unknown;
}

/** A characteristic as the TM Forum stores it: a service specification keeps its values in `characteristicValueSpecification`, a product
 * specification in `productSpecCharacteristicValue`. */
export interface StoredCharacteristic {
  id?: string;
  name?: string;
  valueType?: string;
  configurable?: boolean;
  '@schemaLocation'?: string;
  characteristicValueSpecification?: StoredCharacteristicValue[];
  productSpecCharacteristicValue?: StoredCharacteristicValue[];
  [key: string]: unknown;
}

/** A service or product specification, as far as the API helpers read or write it. */
export interface StoredSpec {
  name?: string;
  description?: string;
  version?: string;
  specCharacteristic?: StoredCharacteristic[];
  productSpecCharacteristic?: StoredCharacteristic[];
  [key: string]: unknown;
}

/** An operation as it comes back from the TM Forum, where a single value may be wrapped in a list. */
interface StoredOperation {
  id?: string | string[];
  action?: ApiAction | ApiAction[];
  path?: string | string[];
  description?: string | string[];
  policy?: string | string[];
  restrictions?: ClaimRestriction | ClaimRestriction[];
}

/** Value of the first characteristic called `name`, whichever of `*CharacteristicValue` carries it. */
function characteristicValue(characteristics: StoredCharacteristic[] | undefined, name: string): unknown {
  const characteristic = (characteristics ?? []).find(c => c?.name === name);
  const values = characteristic?.characteristicValueSpecification ?? characteristic?.productSpecCharacteristicValue ?? [];
  return (values.find(v => v?.isDefault) ?? values[0])?.value;
}

/** The TM Forum keeps what it is given as JSON-LD, which cannot tell a list of one item from the item itself. It
 * answers `["/items"]` for the string "/items", "read" for the list ["read"], and an object for a list of one. These put
 * a value back in the shape it was written in. */
function single<T>(value: T | T[]): T {
  return (Array.isArray(value) && value.length === 1 ? value[0] : value) as T;
}

function asList<T>(value: unknown): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? (value as T[]) : [value as T];
}

function storedOperation(operation: StoredOperation): ApiOperation {
  const result: ApiOperation = { id: single(operation?.id) as string, action: single(operation?.action) as ApiAction, path: single(operation?.path) as string };
  if (operation?.description !== undefined) result.description = single(operation.description);
  if (operation?.policy !== undefined) result.policy = single(operation.policy);
  const restrictions = asList<ClaimRestriction>(operation?.restrictions);
  if (restrictions.length > 0) result.restrictions = restrictions;
  return result;
}

/** The name of the characteristic that holds the credentials configuration of an API, when the portal makes it. */
export const API_CREDENTIALS_NAME = 'Credentials configuration';

function characteristic(name: string, valueType: string, value: unknown): StoredCharacteristic {
  return { id: name, name, valueType, characteristicValueSpecification: [{ isDefault: true, value }] };
}

/** `specCharacteristic` of an API ServiceSpecification, in the TMF633 shape: each characteristic keeps its values in
 * `characteristicValueSpecification`. Having `apiOperations` is what makes the service an API. A PATCH replaces the whole
 * array, so an edit always carries the address too. */
export function buildApiCharacteristics(definition: ApiDefinition): StoredCharacteristic[] {
  const result = [characteristic(API_CHARACTERISTICS.operations, 'object', definition.operations)];
  if (definition.url) {
    result.push(characteristic(API_CHARACTERISTICS.url, 'string', definition.url));
  }
  if (definition.openApiUrl) {
    result.push(characteristic(API_CHARACTERISTICS.openApiUrl, 'string', definition.openApiUrl));
  }
  if (definition.credentialsConfiguration) {
    result.push({
      ...characteristic(API_CREDENTIALS_NAME, 'credentialsConfiguration', definition.credentialsConfiguration),
      configurable: false,
      '@schemaLocation': CREDENTIALS_SCHEMA_LOCATION,
    });
  }
  return result;
}

/** Inverse of `buildApiCharacteristics`. */
export function readApiDefinition(spec: StoredSpec | null | undefined): ApiDefinition {
  const characteristics = spec?.specCharacteristic;
  const url = single(characteristicValue(characteristics, API_CHARACTERISTICS.url));
  const openApiUrl = single(characteristicValue(characteristics, API_CHARACTERISTICS.openApiUrl));
  const credentials = (characteristics ?? []).find(c => c?.valueType === 'credentialsConfiguration');
  const credentialsValue = credentials ? (credentials.characteristicValueSpecification ?? [])[0]?.value : undefined;
  return {
    name: spec?.name ?? '',
    description: spec?.description,
    version: spec?.version ?? '',
    url: typeof url === 'string' ? url : undefined,
    openApiUrl: typeof openApiUrl === 'string' ? openApiUrl : undefined,
    ...(credentialsValue && typeof credentialsValue === 'object' && !Array.isArray(credentialsValue) ? { credentialsConfiguration: credentialsValue as Record<string, unknown> } : {}),
    operations: asList<StoredOperation>(characteristicValue(characteristics, API_CHARACTERISTICS.operations)).map(storedOperation),
  };
}

/** True for a service specification that is an API: it has the `apiOperations` characteristic. */
export function isApiSpec(spec: StoredSpec | null | undefined): boolean {
  return (spec?.specCharacteristic ?? []).some(c => c?.name === API_CHARACTERISTICS.operations);
}

/** Body to create the API's ServiceSpecification. */
export function buildApiServiceSpec(definition: ApiDefinition, partyId: string, lifecycleStatus: 'Active' | 'Launched' = 'Active'): StoredSpec {
  return {
    name: definition.name,
    description: definition.description,
    version: definition.version,
    lifecycleStatus,
    isBundle: false,
    specCharacteristic: buildApiCharacteristics(definition),
    relatedParty: [{ id: partyId, role: environment.SELLER_ROLE, '@referredType': '' }],
  };
}

/** Body to edit the API: a PATCH never touches the owner. */
export function buildApiServiceSpecPatch(definition: ApiDefinition): StoredSpec {
  return {
    name: definition.name,
    description: definition.description,
    version: definition.version,
    specCharacteristic: buildApiCharacteristics(definition),
  };
}

/** True for a product specification that sells an API: it has the marker. */
export function isApiProduct(productSpec: StoredSpec | null | undefined): boolean {
  return (productSpec?.productSpecCharacteristic ?? []).some(c => c?.name === API_PRODUCT_MARKER);
}

/** The id of the API a product sells, from the marker. */
export function apiIdOf(productSpec: StoredSpec | null | undefined): string | undefined {
  const id = single(characteristicValue(productSpec?.productSpecCharacteristic, API_PRODUCT_MARKER));
  return typeof id === 'string' ? id : undefined;
}

/** The credentials configuration a product has, as the text its editor shows; empty when it has none. */
export function credentialsConfigurationOf(productSpec: StoredSpec | null | undefined): string {
  const characteristic = (productSpec?.productSpecCharacteristic ?? []).find(c => c?.valueType === 'credentialsConfiguration');
  const values = characteristic?.productSpecCharacteristicValue ?? [];
  const value = (values.find(v => v?.isDefault) ?? values[0])?.value;
  if (value === undefined || value === null) return '';
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

/** The characteristics with the credentials configuration `text` in place of the one they had (kept as it was apart from its value), or with it
 * added when they had none, or without it when the text is empty. The text has to be JSON: the form does not let it be saved otherwise. */
export function withCredentialsConfiguration(characteristics: StoredCharacteristic[], text: string): StoredCharacteristic[] {
  const index = characteristics.findIndex(c => c?.valueType === 'credentialsConfiguration');
  if (text.trim() === '') return index < 0 ? characteristics : characteristics.filter((_, i) => i !== index);
  const stored: StoredCharacteristic = index < 0 ? {} : characteristics[index];
  const characteristic = {
    ...stored,
    name: stored.name ?? API_CREDENTIALS_NAME,
    configurable: stored.configurable ?? false,
    valueType: 'credentialsConfiguration',
    '@schemaLocation': CREDENTIALS_SCHEMA_LOCATION,
    productSpecCharacteristicValue: [{ isDefault: true, value: JSON.parse(text) }],
  };
  return index < 0 ? [...characteristics, characteristic] : characteristics.map((c, i) => (i === index ? characteristic : c));
}

/** What marks the product as the one of an API, and the policy that grants every operation of it, followed by the `characteristics` the seller
 * describes it with (its metadata and its configuration options), which only the product keeps. The policy is the portal's:
 * contract-management installs it as it is, so it is rebuilt each time the API changes. */
export function buildApiProductCharacteristics(serviceSpecId: string, definition: ApiDefinition, characteristics: StoredCharacteristic[] = []): StoredCharacteristic[] {
  return [
    {
      name: API_PRODUCT_MARKER,
      description: 'The product specification sells an API',
      valueType: 'api',
      configurable: false,
      productSpecCharacteristicValue: [{ isDefault: true, value: serviceSpecId }],
    },
    buildApiPolicyCharacteristic(serviceSpecId, definition.url ?? '', definition.operations),
    ...characteristics,
  ];
}

/** Body of the product an API is sold with: a ProductSpecification that points at the API and sells all of it. */
export function buildApiProductSpec(
  service: { id: string; href?: string; name?: string },
  definition: ApiDefinition,
  partyId: string,
  lifecycleStatus: 'Active' | 'Launched' = 'Active',
  attachment: NonNullable<ProductSpecification_Create['attachment']> = [],
  description: string = definition.description ?? '',
  characteristics: StoredCharacteristic[] = [],
): ProductSpecification_Create {
  return {
    name: `${definition.name} product spec`,
    description,
    version: definition.version,
    brand: '',
    productNumber: '',
    lifecycleStatus,
    isBundle: false,
    bundledProductSpecification: [],
    productSpecificationRelationship: [],
    attachment,
    productSpecCharacteristic: buildApiProductCharacteristics(service.id, definition, characteristics),
    relatedParty: [{ id: partyId, role: environment.SELLER_ROLE, '@referredType': '' }],
    resourceSpecification: [],
    serviceSpecification: [{ id: service.id, href: service.href ?? service.id, name: service.name ?? definition.name }],
  };
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private serviceSpecs = inject(ServiceSpecServiceService);
  private productSpecs = inject(ProductSpecServiceService);


  /** The seller's APIs, i.e. their ServiceSpecifications that have the `apiOperations` characteristic. */
  list(params: PageRequest, partyId: string, status: string[] = []): Promise<PageResult<StoredSpec>> {
    return this.serviceSpecs.getServiceSpecByUserPaged(params, API_LIST_FILTER, status, partyId);
  }

  get(id: string): Promise<StoredSpec> {
    return this.serviceSpecs.getServSpecById(id);
  }

  async getDefinition(id: string): Promise<ApiDefinition> {
    return readApiDefinition(await this.get(id));
  }

  create(definition: ApiDefinition, partyId: string, lifecycleStatus: 'Active' | 'Launched' = 'Active') {
    return this.serviceSpecs.postServSpec(buildApiServiceSpec(definition, partyId, lifecycleStatus));
  }

  update(id: string, definition: ApiDefinition) {
    return this.serviceSpecs.updateServSpec(buildApiServiceSpecPatch(definition), id);
  }

  /** The product that goes with a new API. It is its own request, so the API may exist without it if this one fails. */
  createProduct(service: { id: string; href?: string; name?: string }, definition: ApiDefinition, partyId: string, lifecycleStatus: 'Active' | 'Launched' = 'Active', attachment: NonNullable<ProductSpecification_Create['attachment']> = [], description?: string, characteristics: StoredCharacteristic[] = []) {
    return this.productSpecs.postProdSpec(buildApiProductSpec(service, definition, partyId, lifecycleStatus, attachment, description, characteristics));
  }

  /** Writes the policy of the product again after the API changed, so it grants what the API has now, followed by `others`: the
   * characteristics of the product, which only the product keeps. Purchases already made keep the policy they were installed with. */
  updateProductPolicy(productSpecId: string, serviceSpecId: string, definition: ApiDefinition, others: StoredCharacteristic[] = []) {
    return this.productSpecs.updateProdSpec({ productSpecCharacteristic: [...buildApiProductCharacteristics(serviceSpecId, definition), ...others] }, productSpecId);
  }
}
