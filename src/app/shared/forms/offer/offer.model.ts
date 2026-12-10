import type { FormGroup } from '@angular/forms';
import type { PriceComponent, PricePlan } from './price-plans/price-plan.model';
import type { AttachmentRefOrValue, ProductOffering, ProductOffering_Create, ProductOfferingPrice, ProductOfferingTerm, ProductSpecification, ProductSpecification_Create } from 'src/app/models/tmf/product-catalog';

/** A term of an offering as the portal stores it: the schema only declares the text, but the DSP contract definition term
 * also carries the policies of the contract. */
export type OfferTerm = ProductOfferingTerm & {
  contractPolicy?: unknown;
  accessPolicy?: unknown;
};

/** The offer as the form hands it to the preview and to the host: a ProductOffering made from the values of the form, with the
 * product specification as it was picked (not just a reference) and its attachments, which the preview page reads. */
export type PreviewProductOffering = ProductOffering & {
  productSpecification?: ProductSpecification;
  attachment?: AttachmentRefOrValue[];
};

/** An offering as it is stored: the schema does not declare the id the DSP contract definition is registered under, and the DSP
 * terms carry policies next to the text. */
export type StoredOffering = Omit<ProductOffering, 'productOfferingTerm'> & {
  productOfferingTerm?: OfferTerm[];
  externalId?: string;
};

/** A price plan as it is read back from the stored offer to fill the plans form: only what the stored prices say, with the profile as a form group. */
export type LoadedPricePlan = Omit<Partial<PricePlan>, 'productProfile' | 'priceComponents'> & {
  productProfile: FormGroup | never[];
  priceComponents: LoadedPriceComponent[];
};

/** A price component as it is read back from the stored offer. */
export type LoadedPriceComponent = Omit<Partial<PriceComponent>, 'priceType' | 'selectedCharacteristic' | 'usageUnit'> & {
  usageUnit?: string | null;
  href?: string;
  priceType?: string;
  isBundle?: boolean;
  lastUpdate?: string;
  lifecycleStatus?: string;
  paymentOnline?: boolean;
  selectedCharacteristic?: ProductOfferingPrice['prodSpecCharValueUse'] | null;
  validFor?: ProductOfferingPrice['validFor'] | null;
};

/** What the offer saves a price plan from: the plan as the form holds it, or the change of an existing one (the values are then under
 * `newValue` and `oldValue`). */
export interface PlanInput extends Partial<Omit<PricePlan, 'priceComponents'>> {
  newValue?: Partial<PricePlan>;
  oldValue?: Partial<PricePlan>;
}

/** What the offer saves a price component from: the component, or the change of an existing one (the values are then under `newValue`). */
export type ComponentInput = ComponentValue & { newValue?: ComponentValue };
type ComponentValue = PriceComponent & { lifecycleStatus?: string };

/** The offer as it is created: the schema does not declare the id the DSP contract definition is registered under, and its terms carry policies. */
export type OfferPayload = Omit<ProductOffering_Create, 'productOfferingTerm'> & {
  productOfferingTerm?: OfferTerm[];
  externalId?: string;
};

/** What an update of an offer sends: only what changed from the stored offer. */
export interface OfferUpdatePayload {
  name?: string;
  description?: string;
  lifecycleStatus?: string;
  version?: string;
  category?: { id?: string; href?: string }[];
  productOfferingPrice?: { id?: string; href?: string }[];
  validFor?: ProductOffering['validFor'];
  productOfferingTerm: OfferTerm[];
  productSpecification?: { id?: string; href?: string };
  pricingLogicAlgorithm?: { name: string; plaSpecId: string }[];
}

/** A reference to a price of a plan (a component or its constraint) as the plan's price carries it. */
export type PriceRelationship = NonNullable<ProductOfferingPrice['bundledPopRelationship']>[number] & { relationshipType?: string };

/** The product specification of a blueprint: the schema does not declare the orchestration plan it carries. */
export type BlueprintProductSpecificationCreate = ProductSpecification_Create & { orchestrationPlan?: { steps: unknown[] } };
