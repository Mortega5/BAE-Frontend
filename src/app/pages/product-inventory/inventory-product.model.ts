import type { InventoryItem } from 'src/app/services/product-inventory-service.service';
import type { CharacteristicLike } from 'src/app/models/product-characteristics';
import type { AttachmentRefOrValue, ProductOffering } from 'src/app/models/tmf/product-catalog';

/** An item of the product inventory after PaginationService.getOffers gave it the data of its offering (`product`). */
export interface InventoryProduct extends InventoryItem {
  /** The offering of the item, with the attachments of its specification. `unavailable` is set when it could not be read. */
  product?: Pick<ProductOffering, 'name' | 'category' | 'description' | 'lastUpdate' | 'productSpecification' | 'productOfferingTerm' | 'version'> & {
    id?: string;
    attachment?: AttachmentRefOrValue[];
    unavailable?: boolean;
  };
  productOffering?: { id: string };
  productCharacteristic?: CharacteristicLike[];
}
