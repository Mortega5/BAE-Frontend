import { CharValueType } from 'src/app/shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { CharacteristicItem } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { CharacteristicRole, configurableOf, hasCharacteristicRole } from 'src/app/shared/forms/spec-characteristics/spec-characteristics';
import { components } from 'src/app/models/product-catalog';

type CharacteristicValueSpecification = components['schemas']['CharacteristicValueSpecification'];
type ProductSpecificationCharacteristic = components['schemas']['ProductSpecificationCharacteristic'];

/** The value types of the data space configuration: they have their own table in the configuration options step. */
export const DATA_SPACE_CHARACTERISTIC_TYPES: readonly string[] = ['credentialsConfiguration', 'authorizationPolicy'];

export const isDataSpaceCharacteristicType = (type: string | undefined): boolean => !!type && DATA_SPACE_CHARACTERISTIC_TYPES.includes(type);

/** Which of the two lists a step of the form edits: the metadata of the product, or the options its buyer configures. The other steps have neither. */
export function characteristicRoleOfStep(stepId: string): CharacteristicRole | undefined {
  return stepId === 'metadata' ? 'metadata' : stepId === 'characteristics' ? 'options' : undefined;
}

/** The characteristics that are not compliance certificates, which have a step of their own. */
const withoutCompliance = (characteristics: ProductSpecificationCharacteristic[]) => characteristics.filter(c => !c.name?.startsWith('Compliance:'));

/** The characteristics of the data space configuration. */
export function dataspaceCharacteristics(characteristics: ProductSpecificationCharacteristic[]): ProductSpecificationCharacteristic[] {
  return withoutCompliance(characteristics).filter(c => isDataSpaceCharacteristicType(c.valueType));
}

/** The characteristics a step edits: the ones of its `role`, or all of them without a role, apart from the data space configuration and from
 * what `isEditable` leaves out (what the portal writes, for the product of a dataset or an API). */
export function editableCharacteristics(
  characteristics: ProductSpecificationCharacteristic[],
  role: CharacteristicRole | undefined,
  isEditable: (characteristic: ProductSpecificationCharacteristic) => boolean = () => true,
): ProductSpecificationCharacteristic[] {
  const plain = withoutCompliance(characteristics).filter(c => !isDataSpaceCharacteristicType(c.valueType) && isEditable(c));
  return role ? plain.filter(c => hasCharacteristicRole(c, role)) : plain;
}

/** The characteristics as the editor shows them; with a role, the flag is the one the role writes. */
export function characteristicsToItems(characteristics: ProductSpecificationCharacteristic[], role?: CharacteristicRole): CharacteristicItem[] {
  return characteristics.map(c => ({
    id: c.id,
    name: c.name ?? '',
    description: c.description ?? '',
    configurable: role ? configurableOf(role) : c.configurable ?? false,
    valueType: c.valueType as CharValueType,
    values: (c.productSpecCharacteristicValue ?? []) as CharacteristicValueSpecification[],
    schemaLocation: c['@schemaLocation'],
  }));
}

/** All the characteristics with the `previous` ones replaced by what the editor says they are now. A main characteristic that was removed takes its
 * "- enabled" companion with it, if it has one. */
export function replaceCharacteristics(
  all: ProductSpecificationCharacteristic[],
  previous: ProductSpecificationCharacteristic[],
  items: CharacteristicItem[],
): ProductSpecificationCharacteristic[] {
  const untouched = all.filter(c => !previous.includes(c));
  const removedEnabledCompanions = previous
    .filter(c => !c.name?.endsWith('- enabled') && !items.some(item => item.name === c.name))
    .map(c => c.name + ' - enabled');

  const updated: ProductSpecificationCharacteristic[] = items.map(item => ({
    id: item.id,
    name: item.name,
    description: item.description,
    configurable: item.configurable,
    valueType: item.valueType,
    productSpecCharacteristicValue: item.values as any[],
    ...(item.schemaLocation ? { '@schemaLocation': item.schemaLocation } : {}),
  }));

  return [...untouched, ...updated].filter(c => !removedEnabledCompanions.includes(c.name ?? ''));
}
