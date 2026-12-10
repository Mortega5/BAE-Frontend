import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ChangeDetectionStrategy, ChangeDetectorRef, inject, AfterViewInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { initFlowbite } from 'flowbite';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LoginInfo } from 'src/app/models/interfaces';
import { isSystemCategoryId } from 'src/app/models/offer-kind.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import type { ProductOffering } from 'src/app/models/tmf/product-catalog';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from "src/app/services/local-storage.service";
import { ApiServiceService } from 'src/app/services/product-service.service';
import { DockSelectionState } from 'src/app/shared/dock/dock-selection-state';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { LifecycleTabState } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { SplitButtonAction } from 'src/app/shared/split-button/split-button.component';
import { environment } from 'src/environments/environment';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { ContentCardComponent } from '../../../../shared/content-card/content-card.component';
import { SplitButtonComponent } from '../../../../shared/split-button/split-button.component';
import { ButtonComponent } from '../../../../shared/button/button.component';
import { LifecycleTabsComponent } from '../../../../shared/lifecycle-tabs/lifecycle-tabs.component';
import { FilteredPaginatedTableComponent as FilteredPaginatedTableComponent_1 } from '../../../../shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { BadgeComponent } from '../../../../shared/badge/badge.component';
import { OfferActionsComponent } from './offer-actions/offer-actions.component';
import { OfferDockComponent } from './offer-dock/offer-dock.component';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'seller-offer',
    templateUrl: './seller-offer.component.html',
    styleUrl: './seller-offer.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, SplitButtonComponent, ButtonComponent, LifecycleTabsComponent, FilteredPaginatedTableComponent_1, BadgeComponent, OfferActionsComponent, OfferDockComponent, TranslatePipe]
})
export class SellerOfferComponent implements OnInit, OnDestroy, AfterViewInit {
  private api = inject(ApiServiceService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);


  @ViewChild('categories', { static: true }) private categoriesCell?: TemplateRef<{ $implicit: ProductOffering }>;
  @ViewChild('rowMenu', { static: true }) private rowMenu?: TemplateRef<{ $implicit: ProductOffering }>;
  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<ProductOffering>;

  searchField = new FormControl();
  filter: Record<string, string> | undefined = undefined;
  isBundle: boolean | undefined = undefined;
  partyId = '';
  defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };
  private destroy$ = new Subject<void>();

  offerColumns: TableColumn<ProductOffering>[];

  /** The Published / Draft / Deleted tab, kept in the URL. */
  readonly tabState: LifecycleTabState;

  constructor() {
    this.tabState = new LifecycleTabState(this.router, this.route);
    this.offerColumns = [
      {
        header: 'OFFERINGS._name',
        type: 'router-link',
        sortKey: 'name',
        getValue: (item: ProductOffering) => item.name ?? '-',
        getRouterLink: (item: ProductOffering) => SellerOfferingsPaths.offers.edit(item.id!),
        cellClass: (item: ProductOffering) => this.hasLongWord(item.name, 20) ? 'break-all' : 'break-words',
      },
      {
        header: 'OFFERINGS._detail_categories',
        type: 'template',
        dataColumn: true,
        width: 'w-[220px]',
        getTemplate: () => this.categoriesCell,
        hideOnMobile: true,
      },
      {
        header: 'OFFERINGS._last_update',
        type: 'date',
        getValue: (item: ProductOffering) => item.lastUpdate,
        width: 'w-[200px]',
        sortKey: 'lastUpdate',
        hideOnMobile: true,
      },
      {
        header: 'OFFERINGS._more_actions',
        type: 'template',
        width: 'w-[52px]',
        getTemplate: () => this.rowMenu,
      },
    ];

    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.dock.close();
          this.initOffers();
          this.cdr.markForCheck();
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

  readonly dock = new DockSelectionState<ProductOffering>();

  /** The open offer was published or deleted from the dock: it leaves this tab, so close it and reload. */
  onOfferChanged() {
    this.dock.close();
    this.paginatedTable?.refresh();
  }

  onTabChange(tabId: string) {
    this.dock.close();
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
    ...(environment.SOFTWARE_ENABLED ? [{ id: 'software', label: 'SOFTWARE_OFFER._add', icon: 'laptop-code' as const, dataCy: 'newSoftwareOffering' }] : []),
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
    } else if (id === 'software') {
      this.router.navigate([SellerOfferingsPaths.software.new()]);
    }
  }

  goToUpdate(offerId: string) {
    this.router.navigate([SellerOfferingsPaths.offers.edit(offerId)])
  }

  initOffers() {
    const aux = this.localStorage.getObject('login_items') as LoginInfo;
    if (aux.logged_as == aux.id) {
      this.partyId = aux.partyId;
    } else {
      const loggedOrg = aux.organizations.find((element: { id: string }) => element.id == aux.logged_as)!
      this.partyId = loggedOrg.partyId
    }

    this.paginatedTable?.refresh(true);
    const input = document.querySelector('[type=search]')
    if (input != undefined) {
      input.addEventListener('input', () => {
        // Easy way to get the value of the element who trigger the current `e` event
        console.log(`Input updated`)
        if (this.searchField.value == '') {
          this.filter = undefined;
          this.paginatedTable?.refresh(true);
          this.cdr.markForCheck();
        }
      });
    }
    initFlowbite();
  }

  ngAfterViewInit() {
    initFlowbite();
  }

  fetchOffers = async (params: PageRequest): Promise<PageResult<ProductOffering>> => {
    // Another page, order or filter: the row that was open may no longer be in sight
    this.dock.close();
    this.cdr.markForCheck();
    const status = this.tabState.statuses;
    return this.api.getProductOfferByOwnerPaged(params, this.filter, status, this.partyId, this.isBundle);
  }

  onTypeChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (value == 'simple') {
      this.isBundle = false;
    } else if (value == 'bundle') {
      this.isBundle = true;
    } else {
      this.isBundle = undefined;
    }
    this.paginatedTable?.refresh(true);
  }

  /** The names of the categories of the offer a seller picks, without the system ones (Dataset, API...), which every offer of that kind carries. */
  categoryNames(offer?: ProductOffering): string[] {
    return (offer?.category ?? [])
      .filter((category) => !isSystemCategoryId(category?.id) && category?.name)
      .map((category) => category.name!);
  }

  /** A name that fits its label: the cell has a fixed width, and a long one would make the row grow. */
  shortName(name: string): string {
    return name.length > 18 ? `${name.slice(0, 17)}…` : name;
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }
}
