import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { ServiceSpecFormComponent } from 'src/app/pages/seller-offerings/offerings/seller-service-spec/service-spec-form/service-spec-form.component';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';

/** The step where a product picks the service specifications it includes: the seller's own (active or launched) ones in a table,
 * and a modal to make a new one without leaving the form. Shared by the product specification forms and the software offer. */
@Component({
    selector: 'app-service-specs-picker',
    imports: [TranslatePipe, ButtonComponent, ModalComponent, PaginatedTableComponent, ServiceSpecFormComponent],
    templateUrl: './service-specs-picker.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    providers: [DatePipe]
})
export class ServiceSpecsPickerComponent {
  private servSpecService = inject(ServiceSpecServiceService);
  private datePipe = inject(DatePipe);

  @Input() partyId: any;
  @Input() selected: any[] = [];
  @Output() selectedChange = new EventEmitter<any[]>();

  showCreateModal = false;
  readonly defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };
  @ViewChild('serviceSpecsTable') private table?: PaginatedTableComponent;

  readonly columns: TableColumn[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: (item: any) => item.name ?? '-', sortKey: 'name' },
    { header: 'CREATE_PROD_SPEC._status', getValue: (item: any) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-[140px]', type: 'status-badge', getStatus: (item: any) => lifecycleStatusBadgeVariant(item.lifecycleStatus), sortKey: 'lifecycleStatus' },
    { header: 'CREATE_PROD_SPEC._last_update', getValue: (item: any) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-[200px]', sortKey: 'lastUpdate' },
  ];

  fetchPage = (params: PageRequest): Promise<PageResult<any>> =>
    this.servSpecService.getServiceSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId);

  select(specs: any[]): void {
    this.selected = specs;
    this.selectedChange.emit(specs);
  }

  onCreated(created: any): void {
    this.showCreateModal = false;
    this.select([...this.selected, created]);
    this.table?.refresh(true);
  }
}
