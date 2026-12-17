import { TableColumn } from 'src/app/models/table-column.model';
import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';

/** Columns for the bundle step's product spec picker, shared by create-product-spec (selectable)
 * and update-product-spec (read-only). The selection checkbox comes from app-paginated-table. */
export function buildBundleProductColumns(): TableColumn<ProductSpecification>[] {
  return [
    { header: 'CREATE_PROD_SPEC._product_name', getValue: (prod: ProductSpecification) => prod.name, cellClass: 'break-words' },
    {
      header: 'CREATE_PROD_SPEC._status', type: 'status-badge', hideOnMobile: true, width: 'w-[140px]',
      getValue: (prod: ProductSpecification) => lifecycleStatusLabel(prod.lifecycleStatus ?? ''),
      getStatus: (prod: ProductSpecification) => lifecycleStatusBadgeVariant(prod.lifecycleStatus ?? ''),
    },
    {
      header: 'CREATE_PROD_SPEC._type', hideOnMobile: true, width: 'w-28',
      getValue: (prod: ProductSpecification) => prod.isBundle ? 'CREATE_PROD_SPEC._bundle' : 'CREATE_PROD_SPEC._simple',
    },
    { header: 'CREATE_PROD_SPEC._last_update', type: 'date', hideOnMobile: true, width: 'w-[200px]', getValue: (prod: ProductSpecification) => prod.lastUpdate },
  ];
}
