import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import type { ProductOffering } from 'src/app/models/tmf/product-catalog';
import { LoginInfo } from 'src/app/models/interfaces';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { kindCategoryFilter, OFFER_KIND_API } from 'src/app/models/offer-kind.model';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { LifecycleTabState } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { DockSelectionState } from 'src/app/shared/dock/dock-selection-state';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { ContentCardComponent } from '../../../../../shared/content-card/content-card.component';
import { ButtonComponent } from '../../../../../shared/button/button.component';
import { LifecycleTabsComponent } from '../../../../../shared/lifecycle-tabs/lifecycle-tabs.component';
import { FilteredPaginatedTableComponent as FilteredPaginatedTableComponent_1 } from '../../../../../shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { OfferActionsComponent } from '../../seller-offer/offer-actions/offer-actions.component';
import { OfferDockComponent } from '../../seller-offer/offer-dock/offer-dock.component';
import { TranslatePipe } from '@ngx-translate/core';


/** The APIs the seller sells: the offers whose product is the one of an API. An offer does not carry the marker of its
 * product, and the offers cannot be filtered by it, so the API products are read first and the seller's offers are
 * kept when they point at one of them. Creating one opens the offer form in API mode. */
@Component({
    selector: 'seller-api-list',
    templateUrl: './seller-api-list.component.html',
    styleUrl: './seller-api-list.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, ButtonComponent, LifecycleTabsComponent, FilteredPaginatedTableComponent_1, OfferActionsComponent, OfferDockComponent, TranslatePipe]
})
export class SellerApiListComponent implements OnInit, OnDestroy {
  private api = inject(ApiServiceService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('rowMenu', { static: true }) private rowMenu?: TemplateRef<{ $implicit: ProductOffering }>;
  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<ProductOffering>;
  partyId = '';
  private destroy$ = new Subject<void>();

  readonly defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };
  /** The Published / Draft / Deleted tab, kept in the URL. */
  readonly tabState: LifecycleTabState;
  /** The offer open in the bottom dock. */
  readonly dock = new DockSelectionState<ProductOffering>();

  readonly columns: TableColumn<ProductOffering>[] = [
    {
      header: 'OFFERINGS._name', type: 'router-link', getValue: (item: ProductOffering) => item.name ?? '-', sortKey: 'name',
      getRouterLink: (item: ProductOffering) => SellerOfferingsPaths.apis.edit(item.id ?? ''),
      cellClass: (item: ProductOffering) => this.hasLongWord(item.name) ? 'break-all' : 'break-words',
    },
    { header: 'API_ACCESS._version', getValue: (item: ProductOffering) => item.version ?? '-', hideOnMobile: true, width: 'w-[120px]' },
    { header: 'OFFERINGS._last_update', type: 'date', hideOnMobile: true, sortKey: 'lastUpdate', getValue: (item: ProductOffering) => item.lastUpdate, width: 'w-[200px]' },
    {
      header: 'OFFERINGS._more_actions',
      type: 'template',
      width: 'w-[56px]',
      getTemplate: () => this.rowMenu,
    },
  ];

  constructor() {
    this.tabState = new LifecycleTabState(this.router, this.route);
    this.eventMessage.messages$.pipe(takeUntil(this.destroy$)).subscribe(ev => {
      if (ev.type === 'ChangedSession') {
        this.dock.close();
        this.initPartyInfo();
        this.cdr.markForCheck();
      }
    });
  }

  ngOnInit(): void {
    this.initPartyInfo();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initPartyInfo(): void {
    const aux = this.localStorage.getObject('login_items') as LoginInfo;
    if (aux.logged_as == aux.id) {
      this.partyId = aux.partyId;
    } else {
      this.partyId = aux.organizations.find((element: { id: string }) => element.id == aux.logged_as)?.partyId ?? '';
    }
  }

  /** The APIs are the offers that carry the system category of the kind: the TM Forum filters and pages them. While the id of that
   * category is not known (the proxy sends it with /config) there is nothing to list, never every offer. */
  fetchApis = (params: PageRequest): Promise<PageResult<ProductOffering>> => {
    // Another page, order or filter: the row that was open may no longer be in sight
    this.dock.close();
    this.cdr.markForCheck();
    const filter = kindCategoryFilter(OFFER_KIND_API);
    return filter
      ? this.api.getProductOfferByOwnerPaged(params, filter, this.tabState.statuses, this.partyId, false)
      : Promise.resolve({ items: [], total: 0 });
  };

  onTabChange(tabId: string): void {
    this.dock.close();
    this.tabState.select(tabId);
    this.paginatedTable?.refresh(true);
  }

  /** The open offer was published or deleted from the dock: it leaves this tab, so close it and reload. */
  onOfferChanged(): void {
    this.dock.close();
    this.paginatedTable?.refresh();
  }

  goToCreate(): void {
    this.router.navigate([SellerOfferingsPaths.apis.new()]);
  }

  goToUpdate(id: string): void {
    this.router.navigate([SellerOfferingsPaths.apis.edit(id)]);
  }

  private hasLongWord(text: string | undefined, threshold = 20): boolean {
    return !!text && text.split(/\s+/).some(word => word.length > threshold);
  }
}
