import { API_PRODUCT_MARKER } from './api-access.model';

/** The schema that the contract management reads a `credentialsConfiguration` characteristic by. */
export const CREDENTIALS_SCHEMA_LOCATION = 'https://raw.githubusercontent.com/FIWARE/contract-management/refs/heads/main/schemas/credentials/credentialConfigCharacteristic.json';

/** One characteristic of a product as the buyer reads it. */
export interface CharacteristicRow {
  name: string;
  /** What the specification says it is for, when it says */
  description?: string;
  /** Its values, each with its unit when it has one; a characteristic of several values has several */
  values: string[];
  /** Set when the characteristic is a switch: on or off, instead of a value */
  enabled?: boolean;
}

/** The characteristics of what was bought, in the two groups the buyer cares about. */
export interface CharacteristicGroups {
  /** What the buyer chose when buying it, among the options the product has */
  configured: CharacteristicRow[];
  /** What comes with the product and nobody chooses */
  included: CharacteristicRow[];
}

/** The value types the portal keeps in the characteristics of a product for itself: the access policies, the credentials,
 * the mark of a product that sells a dataset, and where the proxy has the policies installed (`contractManagementTarget`, which is the proxy's). */
const INTERNAL_VALUE_TYPES = ['authorizationPolicy', 'credentialsConfiguration', 'dataset', 'contractManagementTarget'];

/** What of a value of a characteristic the texts here read: the value, or the range it covers, with its unit. */
export interface CharacteristicValueLike {
  value?: unknown;
  valueFrom?: unknown;
  valueTo?: unknown;
  unitOfMeasure?: string;
}

/** A characteristic as it comes in a product specification or in a product of the inventory: the TM Forum types of both fit it. */
export interface CharacteristicLike extends CharacteristicValueLike {
  name?: string;
  description?: string;
  valueType?: string;
  configurable?: boolean;
  productSpecCharacteristicValue?: CharacteristicValueLike[];
}

/** A characteristic of a product specification that says something to a buyer: not an internal one, not a certificate
 * of compliance (it has its own place) and not the switch of an optional one. */
export function isDisplayableCharacteristic(char: CharacteristicLike | null | undefined): boolean {
  const name: string = char?.name ?? '';
  return !!name
    && !INTERNAL_VALUE_TYPES.includes(char?.valueType as string)
    && name !== API_PRODUCT_MARKER
    && !name.startsWith('Compliance:')
    && !name.endsWith(' - enabled');
}

/** A value of a characteristic: the value with its unit, or the range it covers. */
export function characteristicValueText(valueSpec: CharacteristicValueLike | null | undefined): string {
  if (valueSpec?.value !== undefined && valueSpec?.value !== null) {
    return valueSpec.unitOfMeasure ? `${valueSpec.value} (${valueSpec.unitOfMeasure})` : `${valueSpec.value}`;
  }
  if (valueSpec?.valueFrom !== undefined && valueSpec?.valueTo !== undefined) {
    const range = `${valueSpec.valueFrom} - ${valueSpec.valueTo}`;
    return valueSpec.unitOfMeasure ? `${range} (${valueSpec.unitOfMeasure})` : range;
  }
  return '';
}

/** `true` or `false` when the only value of a characteristic says so: it is a switch. */
function switchOf(values: string[]): boolean | undefined {
  if (values.length !== 1) return undefined;
  const text = values[0].trim().toLowerCase();
  return text === 'true' ? true : text === 'false' ? false : undefined;
}

function rowOf(name: string, description: string | undefined, values: string[]): CharacteristicRow {
  const enabled = switchOf(values);
  return enabled === undefined
    ? { name, description, values }
    : { name, description, values: [], enabled };
}

/**
 * What the buyer knows about the characteristics of what they bought, in two groups: the ones they chose when they bought
 * it (the characteristics of the inventory product), and the fixed ones the specification says it includes, which nobody
 * chooses. The options the buyer did not choose are left out: they are not part of what they have. A fixed characteristic
 * that was also chosen is shown once, as chosen.
 */
export function characteristicGroupsOf(chosen: CharacteristicLike[] | undefined, specCharacteristics: CharacteristicLike[] | undefined): CharacteristicGroups {
  const specByName = new Map<string, CharacteristicLike>();
  for (const char of specCharacteristics ?? []) {
    if (char?.name) specByName.set(char.name, char);
  }

  const configured = (chosen ?? [])
    .filter(isDisplayableCharacteristic)
    .map(char => {
      const text = characteristicValueText(char);
      return rowOf(char.name as string, specByName.get(char.name as string)?.description, text === '' ? [] : [text]);
    });
  const taken = new Set(configured.map(row => row.name));

  const included: CharacteristicRow[] = [];
  for (const char of specCharacteristics ?? []) {
    if (!isDisplayableCharacteristic(char) || char.configurable !== false || taken.has(char.name as string)) continue;
    const values = (char.productSpecCharacteristicValue ?? []).map(characteristicValueText).filter(text => text !== '');
    if (values.length > 0) included.push(rowOf(char.name as string, char.description, values));
  }
  return { configured, included };
}
