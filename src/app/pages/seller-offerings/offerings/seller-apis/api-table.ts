import { TableColumn } from 'src/app/models/table-column.model';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';

/** Columns of the picker of the APIs of the seller, shared by the forms that can sell one they already have. */
export function buildApiColumns(): TableColumn[] {
  return [
    { header: 'OFFERINGS._name', getValue: (item: any) => item.name ?? '-', cellClass: (item: any) => (item.name ?? '').split(/\s+/).some((word: string) => word.length > 20) ? 'break-all' : 'break-words' },
    { header: 'API_ACCESS._version', getValue: (item: any) => item.version ?? '-', width: 'w-[120px]', hideOnMobile: true },
    {
      header: 'OFFERINGS._status', getValue: (item: any) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), type: 'status-badge', width: 'w-[140px]',
      getStatus: (item: any) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''),
    },
  ];
}
