import { Routes } from '@angular/router';
import { InventoryItemDetailComponent } from './inventory-item-detail/inventory-item-detail.component';
import { InventoryProductsComponent } from './inventory-items/inventory-products/inventory-products.component';
import { ProductInvDetailComponent } from './inventory-items/product-inv-detail/product-inv-detail.component';
import { InventoryResourcesComponent } from './inventory-resources/inventory-resources.component';
import { InventoryServicesComponent } from './inventory-services/inventory-services.component';
import { ProductInventoryPaths } from './product-inventory.paths';

const { segments } = ProductInventoryPaths;

/** Every element of the inventory has its own address: `products/:id`, `services/:id` and `resources/:id`. */
export const productInventoryRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: segments.products },
  { path: segments.products, component: InventoryProductsComponent },
  { path: `${segments.products}/:id`, component: ProductInvDetailComponent },
  { path: segments.services, component: InventoryServicesComponent },
  { path: `${segments.services}/:id`, component: InventoryItemDetailComponent, data: { kind: 'service' } },
  { path: segments.resources, component: InventoryResourcesComponent },
  { path: `${segments.resources}/:id`, component: InventoryItemDetailComponent, data: { kind: 'resource' } },
  // The address a product had before (`product-inventory/:id`): links already shared keep working
  { path: ':id', redirectTo: `${segments.products}/:id` },
];
