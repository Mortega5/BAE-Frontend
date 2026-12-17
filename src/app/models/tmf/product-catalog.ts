// Named aliases of the schemas of the generated product-catalog types. Import from here, not from the .d.ts.
import type { components as C } from '../product-catalog';
import type { RelatedParty } from '../product.model';

export type AttachmentRefOrValue = C['schemas']['AttachmentRefOrValue'];
export type BundledProductSpecification = C['schemas']['BundledProductSpecification'];
export type Catalog = C['schemas']['Catalog'];
export type Catalog_Create = C['schemas']['Catalog_Create'];
export type Catalog_Update = C['schemas']['Catalog_Update'];
export type Category = C['schemas']['Category'];
export type Category_Create = C['schemas']['Category_Create'];
export type Category_Update = C['schemas']['Category_Update'];
export type CharacteristicValueSpecification = C['schemas']['CharacteristicValueSpecification'];
// The proxy answers with the offering prices expanded, not as references; and it carries the owner in relatedParty, which the schema does not declare.
export type ProductOffering = Omit<C['schemas']['ProductOffering'], 'productOfferingPrice' | 'productOfferingTerm'> & {
  productOfferingTerm?: StoredProductOfferingTerm[];
  productOfferingPrice?: C['schemas']['ProductOfferingPrice'][];
  relatedParty?: RelatedParty[];
  // Only declared on ProductOffering_Create/_Update, but the proxy returns it on the stored offering too.
  pricingLogicAlgorithm?: C['schemas']['PricingLogicAlgorithm'][];
};
export type ProductOfferingPrice = C['schemas']['ProductOfferingPrice'];
// The portal stores paymentOnline and usageSpecId on the price, but the schema does not declare them (drop when it does).
export type StoredProductOfferingPrice = ProductOfferingPrice & { paymentOnline?: boolean; usageSpecId?: string };
export type ProductOfferingTerm = C['schemas']['ProductOfferingTerm'];
// The edc:contractDefinition term stores the access/contract ODRL policies as parsed JSON, which the schema does not declare.
export type StoredProductOfferingTerm = ProductOfferingTerm & { accessPolicy?: unknown; contractPolicy?: unknown };
export type ProductOffering_Create = C['schemas']['ProductOffering_Create'];
export type ProductSpecification = C['schemas']['ProductSpecification'];
export type ProductSpecificationCharacteristic = C['schemas']['ProductSpecificationCharacteristic'];
export type ProductSpecificationCharacteristicValueUse = C['schemas']['ProductSpecificationCharacteristicValueUse'];
export type ProductOfferingPriceRelationship = C['schemas']['ProductOfferingPriceRelationship'];
export type BundledProductOfferingPriceRelationship = C['schemas']['BundledProductOfferingPriceRelationship'];
export type ProductSpecificationRelationship = C['schemas']['ProductSpecificationRelationship'];
export type ProductSpecification_Create = C['schemas']['ProductSpecification_Create'];
export type ProductSpecification_Update = C['schemas']['ProductSpecification_Update'];
export type ResourceSpecificationRef = C['schemas']['ResourceSpecificationRef'];
export type ServiceSpecificationRef = C['schemas']['ServiceSpecificationRef'];
