/**
 * Single source of truth for every product-inventory route. Both
 * product-inventory.routes.ts and every component that navigates here import
 * from this file instead of hardcoding path strings.
 */
import { DashboardPaths } from '../dashboard/dashboard.paths';

const rootSegment = DashboardPaths.segments.inventory;
const root = DashboardPaths.inventory();

const segments = {
  products: 'products',
  services: 'services',
  resources: 'resources',
} as const;

export const ProductInventoryPaths = {
  rootSegment,
  root: () => root,
  segments,
  products: () => `${root}/${segments.products}`,
  services: () => `${root}/${segments.services}`,
  resources: () => `${root}/${segments.resources}`,
  /** The detail of a product of the inventory, `products/:id`. The ids are URNs, which are fine in a path as they are. */
  detail: (id: string) => `${root}/${segments.products}/${id}`,
  /** The detail of a service of the inventory, `services/:id`. */
  serviceDetail: (id: string) => `${root}/${segments.services}/${id}`,
  /** The detail of a resource of the inventory, `resources/:id`. */
  resourceDetail: (id: string) => `${root}/${segments.resources}/${id}`,
} as const;
