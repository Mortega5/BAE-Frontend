import { BadgeStatus } from 'src/app/shared/badge/badge.component';

export interface InventoryState {
  value: string;
  /** i18n key of its name */
  label: string;
  badge: BadgeStatus;
}

/** TMF638 service `state` values, with their label key and badge color. */
export const SERVICE_STATES: InventoryState[] = [
  { value: 'feasibilityChecked', label: 'PRODUCT_INVENTORY._feasibility', badge: 'info' },
  { value: 'designed', label: 'PRODUCT_INVENTORY._designed', badge: 'info' },
  { value: 'reserved', label: 'PRODUCT_INVENTORY._reserved', badge: 'info' },
  { value: 'inactive', label: 'PRODUCT_INVENTORY._inactive', badge: 'warning' },
  { value: 'active', label: 'PRODUCT_INVENTORY._active', badge: 'success' },
  { value: 'terminated', label: 'PRODUCT_INVENTORY._terminated', badge: 'danger' },
];

/** TMF639 resource `resourceStatus` values, with their label key and badge color. */
export const RESOURCE_STATES: InventoryState[] = [
  { value: 'standby', label: 'PRODUCT_INVENTORY._standby', badge: 'info' },
  { value: 'alarm', label: 'PRODUCT_INVENTORY._alarm', badge: 'danger' },
  { value: 'available', label: 'PRODUCT_INVENTORY._available', badge: 'success' },
  { value: 'reserved', label: 'PRODUCT_INVENTORY._reserved', badge: 'info' },
  { value: 'suspended', label: 'PRODUCT_INVENTORY._suspended', badge: 'warning' },
  { value: 'unknown', label: 'PRODUCT_INVENTORY._unknown', badge: 'neutral' },
];
