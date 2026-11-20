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

/** The metadata as characteristics of a product specification, with the same ids and values, so that a price plan can be made on them. The
 * product of a dataset or an API carries them next to the ones that make it that kind: the specification of the dataset or the API keeps them too. */
export function metadataToSpecCharacteristics(metadata: any[] | undefined): any[] {
  return (metadata ?? []).map(c => ({
    id: c.id,
    name: c.name,
    description: c.description ?? '',
    configurable: c.configurable ?? false,
    valueType: c.valueType,
    productSpecCharacteristicValue: c.characteristicValueSpecification ?? [],
  }));
}

/** The characteristics of a product specification that are neither the ones of its kind (`isReserved`) nor one of the metadata given: what
 * the seller added to the product itself, which has to be kept when the metadata is written in it again. */
export function otherCharacteristics(characteristics: any[] | undefined, isReserved: (c: any) => boolean, ...metadataLists: any[][]): any[] {
  const metadataIds = new Set(metadataLists.flat().map(c => c?.id).filter(id => !!id));
  return (characteristics ?? []).filter(c => !isReserved(c) && !metadataIds.has(c?.id));
}
