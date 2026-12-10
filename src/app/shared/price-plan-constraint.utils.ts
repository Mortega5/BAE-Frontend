import type { CharacteristicValueSpecification } from 'src/app/models/tmf/product-catalog';

export interface CharacteristicConstraintValueUse {
  id?: string;
  name?: string;
  productSpecCharacteristicValue?: CharacteristicValueSpecification[];
}

export function isRangeCharacteristicValue(value: CharacteristicValueSpecification | null | undefined): boolean {
  return value?.valueFrom !== undefined && value?.valueTo !== undefined;
}

export function characteristicValuesOverlap(left: CharacteristicValueSpecification, right: CharacteristicValueSpecification): boolean {
  if (isRangeCharacteristicValue(left) && isRangeCharacteristicValue(right)) {
    const leftFrom = Number(left.valueFrom);
    const leftTo = Number(left.valueTo);
    const rightFrom = Number(right.valueFrom);
    const rightTo = Number(right.valueTo);
    return Number.isFinite(leftFrom) && Number.isFinite(leftTo) &&
      Number.isFinite(rightFrom) && Number.isFinite(rightTo) &&
      leftFrom <= rightTo && leftTo >= rightFrom;
  }

  return left?.value !== undefined && right?.value !== undefined &&
    String(left.value) === String(right.value);
}

export function hasConstraintValues(constraint: CharacteristicConstraintValueUse): boolean {
  return Array.isArray(constraint?.productSpecCharacteristicValue) &&
    constraint.productSpecCharacteristicValue.length > 0;
}

/** The characteristics a seller can choose from when restricting a price plan: the ones with an id and a name. The ones that make a product a
 * dataset or an API (its mark and its policy) have none, so they are not offered, and must not be counted either. */
export function isChoosableCharacteristic(characteristic: { id?: string; name?: string } | null | undefined): boolean {
  return !!(characteristic?.id && characteristic?.name);
}

export function applyCharacteristicConstraints<T extends { name?: string; productSpecCharacteristicValue?: CharacteristicValueSpecification[] }>(
  characteristics: T[],
  constraintValueUses: CharacteristicConstraintValueUse[]
): T[] {
  return characteristics.flatMap((characteristic) => {
    const matchingConstraints = constraintValueUses.filter((constraint) =>
      constraint?.name === characteristic?.name
    );
    if (matchingConstraints.length === 0) {
      return [characteristic];
    }
    if (matchingConstraints.some((constraint) => !hasConstraintValues(constraint))) {
      return [];
    }

    const sourceValues = Array.isArray(characteristic?.productSpecCharacteristicValue)
      ? characteristic.productSpecCharacteristicValue
      : [];
    const forbiddenValues = matchingConstraints.flatMap((constraint) =>
      constraint.productSpecCharacteristicValue || []
    );
    const allowedValues = sourceValues.flatMap((sourceValue) =>
      subtractForbiddenValues(sourceValue, forbiddenValues)
    );

    if (sourceValues.length > 0 && allowedValues.length === 0) {
      return [];
    }

    return [{
      ...characteristic,
      productSpecCharacteristicValue: normalizeDefaultValue(allowedValues)
    }];
  });
}

function subtractForbiddenValues(sourceValue: CharacteristicValueSpecification, forbiddenValues: CharacteristicValueSpecification[]): CharacteristicValueSpecification[] {
  if (!isRangeCharacteristicValue(sourceValue)) {
    return forbiddenValues.some((forbiddenValue) => characteristicValuesOverlap(sourceValue, forbiddenValue))
      ? []
      : [{ ...sourceValue }];
  }

  return forbiddenValues
    .filter(isRangeCharacteristicValue)
    .reduce((segments: CharacteristicValueSpecification[], forbiddenValue) => {
      const forbiddenFrom = Number(forbiddenValue.valueFrom);
      const forbiddenTo = Number(forbiddenValue.valueTo);
      if (!Number.isFinite(forbiddenFrom) || !Number.isFinite(forbiddenTo)) {
        return segments;
      }

      return segments.flatMap((segment) => {
        const segmentFrom = Number(segment.valueFrom);
        const segmentTo = Number(segment.valueTo);
        if (forbiddenTo < segmentFrom || forbiddenFrom > segmentTo) {
          return [segment];
        }

        const remainingSegments: CharacteristicValueSpecification[] = [];
        if (forbiddenFrom > segmentFrom) {
          remainingSegments.push({ ...segment, valueTo: forbiddenFrom - 1 });
        }
        if (forbiddenTo < segmentTo) {
          remainingSegments.push({ ...segment, valueFrom: forbiddenTo + 1 });
        }
        return remainingSegments;
      });
    }, [{ ...sourceValue }]);
}

function normalizeDefaultValue(values: CharacteristicValueSpecification[]): CharacteristicValueSpecification[] {
  if (values.length === 0) return values;
  const defaultIndex = values.findIndex((value) => value?.isDefault);
  return values.map((value, index) => ({
    ...value,
    isDefault: index === (defaultIndex >= 0 ? defaultIndex : 0)
  }));
}
