import type { ProductOfferingPrice, ProductSpecificationCharacteristic } from 'src/app/models/tmf/product-catalog';
import type { UsageSpecification } from 'src/app/services/usage-service.service';
import type { CharacteristicConstraintValueUse } from 'src/app/shared/price-plan-constraint.utils';

/** How a paid plan is built: a standard plan prices a fixed configuration profile, a flex plan prices per characteristic. */
export type PlanSubType = 'standard' | 'flex';

/** The charge types a price component can have. */
export type PriceComponentType = 'one time' | 'recurring' | 'recurring-prepaid' | 'usage';

/** The validity period of a price plan (the TMF `validFor` of its price). */
export type PricePlanValidFor = NonNullable<ProductOfferingPrice['validFor']>;

/** One characteristic of the product spec as a price component or a profile stores it (its values narrowed to the chosen ones). */
export type SelectedCharacteristic = ProductSpecificationCharacteristic;

/** A price component as the plans form holds it, before it is turned into a TMF product offering price. */
export interface PriceComponent {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency?: string;
  priceType?: PriceComponentType;
  recurringPeriod?: string;
  /** Name of the usage metric a `usage` component charges for. */
  usageUnit?: string;
  usageSpecId?: string;
  discountValue?: number | null;
  discountUnit?: string | null;
  discountDuration?: number | null;
  discountDurationUnit?: string | null;
  /** The characteristic (and value or range) the component prices; null or empty when it prices the whole plan. */
  selectedCharacteristic?: SelectedCharacteristic[] | null;
}

/** The value a standard plan's profile has picked for one characteristic (`productProfile.selectedValues`). */
export interface ProfileSelection {
  id?: string;
  name?: string;
  /** A bare value, or a whole value entry when it comes from `prodSpecCharValueUse`. */
  selectedValue?: unknown;
}

/** The configuration profile of a standard plan, as the plan form keeps it. */
export interface PlanProfile {
  selectedValues: ProfileSelection[];
}

/** A row of the profile table: a profile characteristic with the value it has picked. */
export type ProfileRow = ProductSpecificationCharacteristic & { selectedValue?: unknown };

/** A price plan as the plans form holds it (the raw value of one plan group). */
export interface PricePlan {
  id: string;
  href?: string | null;
  name: string;
  description: string;
  isBundle: boolean;
  lastUpdate: string | null;
  lifecycleStatus: string;
  paymentOnline: boolean;
  priceType: string;
  planSubType: PlanSubType | null;
  currency: string;
  unitOfMeasure: string | null;
  validFor: PricePlanValidFor | null;
  priceComponents: PriceComponent[];
  /** The characteristics (or values of them) this plan and its components may not use. */
  forbiddenCharacteristic: CharacteristicConstraintValueUse[];
  constraintPriceId: string | null;
  /** The profile of a standard plan once it is saved: the characteristics with the chosen value as their default. */
  prodSpecCharValueUse?: ProductSpecificationCharacteristic[] | null;
  /** The profile of a standard plan while it is edited. */
  productProfile?: PlanProfile;
  /** Only read for the currency of plans loaded from an existing offer. */
  price?: { unit?: string };
}

/** A usage spec with the metrics (`specCharacteristic`) a usage component can charge for, which the generic UsageSpecification does not declare. */
export type UsageSpecWithMetrics = UsageSpecification & { specCharacteristic?: { name: string }[] };

/** What changed in one price component of a plan. */
export interface PriceComponentChange {
  id: string;
  name: string;
  price: number;
  currency?: string;
  recurringPeriod?: string;
  usageUnit?: string;
  modifiedFields: string[];
  oldValue?: PriceComponent;
  newValue?: PriceComponent;
}

/** What changed in one price plan, and in its components. */
export interface PricePlanChange {
  id: string;
  isNew: boolean;
  modifiedFields: string[];
  oldValue?: PricePlan;
  newValue?: PricePlan;
  priceComponents: {
    added: PriceComponentChange[];
    modified: PriceComponentChange[];
    deleted: string[];
  };
}
