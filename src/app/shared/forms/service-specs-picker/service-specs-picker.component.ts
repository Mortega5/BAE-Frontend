import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { ServiceSpecFormComponent } from 'src/app/pages/seller-offerings/offerings/seller-service-spec/service-spec-form/service-spec-form.component';
import type { Dataset } from 'src/app/services/dataset.service';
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
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [DatePipe]
})
export class ServiceSpecsPickerComponent {
  private servSpecService = inject(ServiceSpecServiceService);
  private datePipe = inject(DatePipe);

  @Input() partyId = '';
  @Input() selected: ServiceSpecification[] = [];
  @Output() selectedChange = new EventEmitter<ServiceSpecification[]>();

  showCreateModal = false;
  readonly defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };
  @ViewChild('serviceSpecsTable') private table?: PaginatedTableComponent<ServiceSpecification>;

  readonly columns: TableColumn<ServiceSpecification>[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: (item: ServiceSpecification) => item.name ?? '-', sortKey: 'name' },
    { header: 'CREATE_PROD_SPEC._status', getValue: (item: ServiceSpecification) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-[140px]', type: 'status-badge', getStatus: (item: ServiceSpecification) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''), sortKey: 'lifecycleStatus' },
    { header: 'CREATE_PROD_SPEC._last_update', getValue: (item: ServiceSpecification) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-[200px]', sortKey: 'lastUpdate' },
  ];

  fetchPage = (params: PageRequest): Promise<PageResult<ServiceSpecification>> =>
    this.servSpecService.getServiceSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId);

  select(specs: ServiceSpecification[]): void {
    this.selected = specs;
    this.selectedChange.emit(specs);
  }

  onCreated(created: Dataset | ServiceSpecification): void {
    this.showCreateModal = false;
    // The embedded form creates a service specification (a dataset only comes from its own page)
    this.select([...this.selected, created as ServiceSpecification]);
    this.table?.refresh(true);
  }
}
