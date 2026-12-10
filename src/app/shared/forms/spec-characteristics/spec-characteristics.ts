import type { ProductSpecificationCharacteristic } from 'src/app/models/tmf/product-catalog';
import { CharValueType } from '../characteristic-value-spec/characteristic-value-spec-form.component';
import { CharacteristicItem } from '../characteristics-editor/characteristics-editor.component';

/** The two kinds of characteristic a product specification keeps in one list: the metadata describes the product and nobody chooses it, and a
 * configuration option is what the buyer chooses when buying it. Both are stored together, in the product specification; only the `configurable`
 * flag tells them apart. */
export type CharacteristicRole = 'metadata' | 'options';

/** Metadata is a characteristic that says it is not configurable. One that says nothing about it is a configuration option. */
export const isMetadataCharacteristic = (c: { configurable?: boolean; name?: string } | null | undefined): boolean => c?.configurable === false;

export const hasCharacteristicRole = (c: { configurable?: boolean; name?: string } | null | undefined, role: CharacteristicRole): boolean => isMetadataCharacteristic(c) === (role === 'metadata');

/** The characteristics that are of the given role. */
export const ofRole = <T extends { configurable?: boolean; name?: string }>(characteristics: T[] | undefined, role: CharacteristicRole): T[] => (characteristics ?? []).filter(c => hasCharacteristicRole(c, role));

/** What the editor of each role writes in the flag, so the seller never has to say it. */
export const configurableOf = (role: CharacteristicRole): boolean => role === 'options';

/** What the seller can give a characteristic of a dataset or an API as a value. */
export const METADATA_VALUE_TYPES: CharValueType[] = ['string', 'number', 'range', 'object'];

/** The characteristics of a product specification as the editor shows them. */
export function characteristicsToItems(characteristics: ProductSpecificationCharacteristic[]): CharacteristicItem[] {
  return characteristics.map(c => ({
    id: c.id,
    name: c.name ?? '',
    description: c.description ?? '',
    configurable: c.configurable ?? true,
    valueType: c.valueType as CharValueType,
    values: c.productSpecCharacteristicValue ?? [],
    schemaLocation: c['@schemaLocation'],
  }));
}

/** What the editor shows, as characteristics of a product specification. */
export function itemsToCharacteristics(items: CharacteristicItem[]): ProductSpecificationCharacteristic[] {
  return items.map(item => ({
    id: item.id,
    name: item.name,
    description: item.description,
    configurable: item.configurable,
    valueType: item.valueType,
    productSpecCharacteristicValue: item.values,
    ...(item.schemaLocation ? { '@schemaLocation': item.schemaLocation } : {}),
  }));
}

/** True when the characteristics are not the ones that were loaded, in the form they are compared. */
export const characteristicsChanged = (current: unknown[], loaded: unknown[]): boolean => JSON.stringify(current) !== JSON.stringify(loaded);
