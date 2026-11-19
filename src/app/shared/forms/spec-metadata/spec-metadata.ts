import { CharValueType } from '../characteristic-value-spec/characteristic-value-spec-form.component';
import { CharacteristicItem } from '../characteristics-editor/characteristics-editor.component';

/** The metadata of a dataset or an API: the characteristics of its service specification the seller adds, next to the ones the kind itself keeps
 * (its address, its file, its operations...), which are hidden from them and kept when the metadata is written. */

/** What the seller can give a metadata characteristic as a value. */
export const METADATA_VALUE_TYPES: CharValueType[] = ['string', 'number', 'range', 'object'];

/** The characteristics that are not one of the reserved ones. */
export function metadataOf(characteristics: any[] | undefined, reserved: readonly string[]): any[] {
  return (characteristics ?? []).filter(c => !reserved.includes(c?.name));
}

/** The characteristics that are one of the reserved ones. */
export function reservedOf(characteristics: any[] | undefined, reserved: readonly string[]): any[] {
  return (characteristics ?? []).filter(c => reserved.includes(c?.name));
}

/** The reserved characteristics of a specification with the metadata in place of the ones it had. */
export function withMetadata(characteristics: any[] | undefined, reserved: readonly string[], metadata: any[]): any[] {
  return [...reservedOf(characteristics, reserved), ...metadata];
}

export function metadataToItems(metadata: any[]): CharacteristicItem[] {
  return metadata.map(c => ({
    id: c.id,
    name: c.name ?? '',
    description: c.description ?? '',
    configurable: c.configurable ?? false,
    valueType: c.valueType as CharValueType,
    values: c.characteristicValueSpecification ?? [],
  }));
}

export function itemsToMetadata(items: CharacteristicItem[]): any[] {
  return items.map(item => ({
    id: item.id,
    name: item.name,
    description: item.description,
    configurable: item.configurable,
    valueType: item.valueType,
    characteristicValueSpecification: item.values,
  }));
}

/** True when the metadata is not the one that was loaded, in the form it is compared. */
export const metadataChanged = (current: any[], loaded: any[]): boolean => JSON.stringify(current) !== JSON.stringify(loaded);
