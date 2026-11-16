import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { initFlowbite } from 'flowbite';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LoginInfo } from 'src/app/models/interfaces';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from "src/app/services/local-storage.service";
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { LifecycleTabState } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { productSpecTypeLabel } from './product-spec-type';

@Component({
  selector: 'seller-product-spec',
  templateUrl: './seller-product-spec.component.html',
  styleUrl: './seller-product-spec.component.css'
})
export class SellerProductSpecComponent implements OnInit, OnDestroy {

  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<any>;

  searchField = new FormControl();
  filter: Record<string, string> | undefined = undefined;
  isBundle: any = undefined;
  partyId: any;
  private destroy$ = new Subject<void>();

  prodSpecColumns: TableColumn<any>[];
  defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };

  /** The Published / Draft / Deleted tab, kept in the URL. */
  readonly tabState: LifecycleTabState;

  constructor(
    private prodSpecService: ProductSpecServiceService,
    private localStorage: LocalStorageService,
    private eventMessage: EventMessageService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    this.tabState = new LifecycleTabState(this.router, this.route);

    this.prodSpecColumns = [
      {
        header: 'OFFERINGS._name',
        getValue: (item: any) => item.name ?? '-',
        sortKey: 'name',
        cellClass: (item: any) => this.hasLongWord(item.name, 20) ? 'break-all' : 'break-words',
      },
      {
        header: 'OFFERINGS._type',
        getValue: (item: any) => productSpecTypeLabel(item),
        type: 'badge',
        hideOnMobile: true,
        width: 'w-[230px]'
      },
      {
        header: 'OFFERINGS._status',
        getValue: (item: any) => lifecycleStatusLabel(item.lifecycleStatus ?? ''),
        type: 'status-badge',
        width: 'w-[140px]',
        sortKey: 'lifecycleStatus',
        getStatus: (item: any) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''),
      },
      {
        header: 'OFFERINGS._last_update',
        type: 'date',
        hideOnMobile: true,
        sortKey: 'lastUpdate',
        getValue: (item: any) => item.lastUpdate,
        width: 'w-[200px]',
      },
    ];

    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initProdSpecs();
        }
      })
  }

  ngOnInit() {
    this.initProdSpecs();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onTabChange(tabId: string) {
    this.tabState.select(tabId);
    this.paginatedTable?.refresh(true);
  }

  goToCreate() {
    this.router.navigate([SellerOfferingsPaths.productSpecs.new()])
  }

  goToUpdate(prodId: string) {
    this.router.navigate([SellerOfferingsPaths.productSpecs.edit(prodId)])
  }

  initProdSpecs() {
    let aux = this.localStorage.getObject('login_items') as LoginInfo;
    if (aux.logged_as == aux.id) {
      this.partyId = aux.partyId;
    } else {
      let loggedOrg = aux.organizations.find((element: { id: any; }) => element.id == aux.logged_as)
      this.partyId = loggedOrg.partyId
    }

    this.paginatedTable?.refresh(true);
    let input = document.querySelector('[type=search]')
    if (input != undefined) {
      input.addEventListener('input', e => {
        // Easy way to get the value of the element who trigger the current `e` event
        console.log(`Input updated`)
        if (this.searchField.value == '') {
          this.filter = undefined;
          this.paginatedTable?.refresh(true);
        }
      });
    }
    initFlowbite();
  }

  ngAfterViewInit() {
    initFlowbite();
  }

  fetchProdSpecs = (params: PageRequest): Promise<PageResult<any>> => {
    const status = this.tabState.statuses;
    return this.prodSpecService.getProdSpecByUserPaged(params, this.filter, status, this.partyId, this.isBundle);
  }

  onTypeChange(event: any) {
    if (event.target.value == 'simple') {
      this.isBundle = false;
    } else if (event.target.value == 'bundle') {
      this.isBundle = true;
    } else {
      this.isBundle = undefined;
    }
    this.paginatedTable?.refresh(true);
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }
}
