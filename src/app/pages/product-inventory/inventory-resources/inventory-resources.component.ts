import { Component, OnInit, OnDestroy, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { InventoryItem, ProductInventoryServiceService } from 'src/app/services/product-inventory-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductInventoryPaths } from 'src/app/pages/product-inventory/product-inventory.paths';
import { RESOURCE_STATES } from 'src/app/pages/product-inventory/inventory-states';
import {EventMessageService} from "src/app/services/event-message.service";
import {faSwatchbook} from "@fortawesome/pro-solid-svg-icons";
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { TableColumn } from 'src/app/models/table-column.model';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { InventoryTabsComponent } from '../inventory-tabs/inventory-tabs.component';
import { FilteredPaginatedTableComponent as FilteredPaginatedTableComponent_1 } from '../../../shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'inventory-resources',
    templateUrl: './inventory-resources.component.html',
    styleUrl: './inventory-resources.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, InventoryTabsComponent, FilteredPaginatedTableComponent_1, TranslatePipe]
})
export class InventoryResourcesComponent implements OnInit, OnDestroy {
  private inventoryService = inject(ProductInventoryServiceService);
  private localStorage = inject(LocalStorageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private eventMessage = inject(EventMessageService);


  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<InventoryItem>;

  partyId = '';
  private destroy$ = new Subject<void>();

  resourceFilters: FormField[] = [
    {
      name: 'status',
      label: 'OFFERINGS._filter_state',
      type: 'select',
      icon: faSwatchbook,
      multiple: true,
      defaultValue: [],
      options: RESOURCE_STATES.map(s => ({ value: s.value, label: s.label })),
    },
  ];

  resourceColumns: TableColumn<InventoryItem>[] = [
    {
      header: 'OFFERINGS._name',
      getValue: (res: InventoryItem) => res.name ?? '-',
      width: 'min-w-[120px]',
      cellClass: (res: InventoryItem) => this.hasLongWord(res.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'OFFERINGS._status',
      type: 'status-badge',
      width: 'w-[150px]',
      getValue: (res: InventoryItem) => RESOURCE_STATES.find(s => s.value === res.resourceStatus)?.label ?? res.resourceStatus ?? '-',
      getStatus: (res: InventoryItem) => RESOURCE_STATES.find(s => s.value === res.resourceStatus)?.badge ?? 'neutral',
    },
    { header: 'PRODUCT_INVENTORY._start_date', hideOnMobile: true, type: 'date', width: 'w-[200px]', getValue: (res: InventoryItem) => res['startOperatingDate'] as string | undefined },
  ];

  constructor() {
    this.eventMessage.messages$
    .pipe(takeUntil(this.destroy$))
    .subscribe(ev => {
      if(ev.type === 'ChangedSession') {
        this.initInventory();
        this.paginatedTable?.refresh(true);
      }
    })
  }

  ngOnInit() {
    // The filter of the state travels in the address (`?status=...`), so coming back from a detail keeps it
    const status = this.route.snapshot.queryParamMap.get('status');
    if (status !== null) {
      this.resourceFilters[0].defaultValue = status.split(',').filter(value => RESOURCE_STATES.some(state => state.value === value));
    }
    this.initInventory();
  }

  ngOnDestroy(){
    this.destroy$.next();
    this.destroy$.complete();
  }

  initInventory(){
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if(aux.logged_as==aux.id){
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find(element => element.id == aux.logged_as)!
        this.partyId = loggedOrg.partyId
      }
    }
  }

  fetchResources = (params: PageRequest, filters: Record<string, unknown>): Promise<PageResult<InventoryItem>> => {
    return this.inventoryService.getResourceInventoryPaged(params, (filters['status'] ?? []) as string[], this.partyId);
  }

  /** Opens the detail at its own address, with the item it already has so it is not read again. */
  selectResource(res: InventoryItem) {
    this.router.navigate([ProductInventoryPaths.resourceDetail(res.id!)], { state: { item: res } });
  }

  /** Keeps the filter of the state in the address, without making a page of the history of each change. */
  onFiltersChange(filters: Record<string, unknown>) {
    const status = (filters['status'] as string[] | undefined) ?? [];
    this.router.navigate([], { relativeTo: this.route, queryParams: { status: status.length > 0 ? status.join(',') : null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

}
