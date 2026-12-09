// Named aliases of the schemas of the generated product-catalog types. Import from here, not from the .d.ts.
import type { components as C } from '../product-catalog';

export type AttachmentRefOrValue = C['schemas']['AttachmentRefOrValue'];
export type BundledProductSpecification = C['schemas']['BundledProductSpecification'];
export type Catalog = C['schemas']['Catalog'];
export type Catalog_Create = C['schemas']['Catalog_Create'];
export type Catalog_Update = C['schemas']['Catalog_Update'];
export type Category = C['schemas']['Category'];
export type Category_Create = C['schemas']['Category_Create'];
export type Category_Update = C['schemas']['Category_Update'];
export type CharacteristicValueSpecification = C['schemas']['CharacteristicValueSpecification'];
// The proxy answers with the offering prices expanded, not as references.
export type ProductOffering = Omit<C['schemas']['ProductOffering'], 'productOfferingPrice'> & {
  productOfferingPrice?: C['schemas']['ProductOfferingPrice'][];
};
export type ProductOfferingPrice = C['schemas']['ProductOfferingPrice'];
export type ProductOfferingTerm = C['schemas']['ProductOfferingTerm'];
export type ProductOffering_Create = C['schemas']['ProductOffering_Create'];
export type ProductSpecification = C['schemas']['ProductSpecification'];
export type ProductSpecificationCharacteristic = C['schemas']['ProductSpecificationCharacteristic'];
export type ProductSpecificationRelationship = C['schemas']['ProductSpecificationRelationship'];
export type ProductSpecification_Create = C['schemas']['ProductSpecification_Create'];
export type ProductSpecification_Update = C['schemas']['ProductSpecification_Update'];
export type ResourceSpecificationRef = C['schemas']['ResourceSpecificationRef'];
export type ServiceSpecificationRef = C['schemas']['ServiceSpecificationRef'];
