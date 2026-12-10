import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { TableColumn } from 'src/app/models/table-column.model';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';

/** Columns of the picker of the APIs of the seller, shared by the forms that can sell one they already have. */
export function buildApiColumns(): TableColumn<ProductSpecification>[] {
  return [
    { header: 'OFFERINGS._name', getValue: (item: ProductSpecification) => item.name ?? '-', cellClass: (item: ProductSpecification) => (item.name ?? '').split(/\s+/).some((word: string) => word.length > 20) ? 'break-all' : 'break-words' },
    { header: 'API_ACCESS._version', getValue: (item: ProductSpecification) => item.version ?? '-', width: 'w-[120px]', hideOnMobile: true },
    {
      header: 'OFFERINGS._status', getValue: (item: ProductSpecification) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), type: 'status-badge', width: 'w-[140px]',
      getStatus: (item: ProductSpecification) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''),
    },
  ];
}
