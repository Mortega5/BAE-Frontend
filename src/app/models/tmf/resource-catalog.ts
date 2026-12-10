// Named aliases of the schemas of the generated resource-catalog types. Import from here, not from the .d.ts.
import type { components as C } from '../resource-catalog';

export type ResourceSpecificationCharacteristic = C['schemas']['ResourceSpecificationCharacteristic'];
// Derived from the characteristic: the schema is called ResourceSpecificationCharacteristicValue in the
// older generated files and CharacteristicValueSpecification in the newer ones, with the same fields.
export type CharacteristicValueSpecification = NonNullable<
  C['schemas']['ResourceSpecificationCharacteristic']['resourceSpecCharacteristicValue']
>[number];
export type ResourceSpecification_Create = C['schemas']['ResourceSpecification_Create'];
export type ResourceSpecification_Update = C['schemas']['ResourceSpecification_Update'];
export type ResourceSpecification = C['schemas']['ResourceSpecification'];
