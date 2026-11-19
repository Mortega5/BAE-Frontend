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
import { ApiServiceService } from 'src/app/services/product-service.service';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { environment } from 'src/environments/environment';
import { SplitButtonAction } from 'src/app/shared/split-button/split-button.component';
import { LifecycleTabState } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';

@Component({
  selector: 'seller-offer',
  templateUrl: './seller-offer.component.html',
  styleUrl: './seller-offer.component.css'
})
export class SellerOfferComponent implements OnInit, OnDestroy {

  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<any>;

  searchField = new FormControl();
  filter: Record<string, string> | undefined = undefined;
  isBundle: any = undefined;
  partyId: any;
  defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };
  private destroy$ = new Subject<void>();

  offerColumns: TableColumn<any>[];

  /** The Published / Draft / Deleted tab, kept in the URL. */
  readonly tabState: LifecycleTabState;

  constructor(
    private api: ApiServiceService,
    private localStorage: LocalStorageService,
    private eventMessage: EventMessageService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.tabState = new LifecycleTabState(this.router, this.route);
    this.offerColumns = [
      {
        header: 'OFFERINGS._name',
        type: 'router-link',
        sortKey: 'name',
        getValue: (item: any) => item.name ?? '-',
        getRouterLink: (item: any) => SellerOfferingsPaths.offers.edit(item.id),
        cellClass: (item: any) => this.hasLongWord(item.name, 20) ? 'break-all' : 'break-words',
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
        getValue: (item: any) => item.lastUpdate,
        width: 'w-[200px]',
        sortKey: 'lastUpdate',
        hideOnMobile: true,
      },
    ];

    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initOffers();
        }
      })
  }

  ngOnInit() {
    this.initOffers();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** While the dock is open the table scrolls inside a height that leaves room for it: the 420px of the dock plus what sits above
   * and below the rows (site header, card title, tabs, pagination), and never less than a few rows. */
  readonly tableMaxHeight = 'max(240px, calc(100vh - 780px))';

  /** Offer whose detail is open in the bottom dock. */
  selectedOffer?: any;

  /** Clicking the open row again closes the dock. */
  onRowClick(offer: any) {
    this.selectedOffer = this.selectedOffer?.id === offer.id ? undefined : offer;
  }

  /** The open offer was published or deleted from the dock: it leaves this tab, so close it and reload. */
  onOfferChanged() {
    this.closeDetail();
    this.paginatedTable?.refresh();
  }

  closeDetail() {
    this.selectedOffer = undefined;
  }

  onTabChange(tabId: string) {
    this.closeDetail();
    this.tabState.select(tabId);
    this.paginatedTable?.refresh(true);
  }

  goToCreate() {
    this.router.navigate([SellerOfferingsPaths.offers.new()])
  }

  readonly createActions: SplitButtonAction[] = [
    ...(environment.DATASETS_ENABLED ? [{ id: 'dataset', label: 'DATASETS._add_dataset', icon: 'database' as const, dataCy: 'newDatasetOffering' }] : []),
    ...(environment.API_ACCESS_ENABLED ? [{ id: 'api', label: 'API_ACCESS._add_api', icon: 'code' as const, dataCy: 'newApiOffering' }] : []),
    ...(environment.BLUEPRINTS_ENABLED ? [{ id: 'blueprint', label: 'BLUEPRINT_OFFER._add', icon: 'server' as const, dataCy: 'newBlueprintOffering' }] : []),
  ];
  /** The split button is only worth showing when there is another kind of offer to make. */
  readonly hasCreateActions = this.createActions.length > 0;

  onCreateAction(id: string) {
    if (id === 'dataset') {
      this.router.navigate([SellerOfferingsPaths.datasets.new()]);
    } else if (id === 'api') {
      this.router.navigate([SellerOfferingsPaths.apis.new()]);
    } else if (id === 'blueprint') {
      this.router.navigate([SellerOfferingsPaths.blueprints.new()]);
    }
  }

  statusLabel(offer: any): string {
    return lifecycleStatusLabel(offer?.lifecycleStatus ?? '');
  }

  statusVariant(offer: any) {
    return lifecycleStatusBadgeVariant(offer?.lifecycleStatus ?? '');
  }

  goToUpdate(offerId: any) {
    this.router.navigate([SellerOfferingsPaths.offers.edit(offerId)])
  }

  goToCreateCustom(offer: any) {
    this.router.navigate([SellerOfferingsPaths.offers.custom()],
      { queryParams: { offerId: offer.id, partyId: this.partyId } })
  }

  initOffers() {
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

  fetchOffers = async (params: PageRequest): Promise<PageResult<any>> => {
    const status = this.tabState.statuses;
    return this.api.getProductOfferByOwnerPaged(params, this.filter, status, this.partyId, this.isBundle);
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
