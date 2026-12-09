import { Component, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy, inject, AfterViewInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { faIdCard, faSort } from "@fortawesome/pro-solid-svg-icons";
import { initFlowbite } from 'flowbite';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LoginInfo } from 'src/app/models/interfaces';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { components } from "src/app/models/product-catalog";
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from "src/app/services/local-storage.service";
import { ApiServiceService } from 'src/app/services/product-service.service';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { LifecycleTabState } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { ContentCardComponent } from '../../../../shared/content-card/content-card.component';
import { ButtonComponent } from '../../../../shared/button/button.component';
import { LifecycleTabsComponent } from '../../../../shared/lifecycle-tabs/lifecycle-tabs.component';
import { FilteredPaginatedTableComponent as FilteredPaginatedTableComponent_1 } from '../../../../shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { TranslatePipe } from '@ngx-translate/core';
type Catalog = components["schemas"]["Catalog"];

@Component({
    selector: 'seller-catalogs',
    templateUrl: './seller-catalogs.component.html',
    styleUrl: './seller-catalogs.component.css',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [ContentCardComponent, ButtonComponent, LifecycleTabsComponent, FilteredPaginatedTableComponent_1, TranslatePipe]
})
export class SellerCatalogsComponent implements OnInit, OnDestroy, AfterViewInit {
  private api = inject(ApiServiceService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);


  protected readonly faIdCard = faIdCard;
  protected readonly faSort = faSort;

  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<Catalog>;

  searchField = new FormControl();
  filter: Record<string, string> | undefined = undefined;
  partyId: any;
  private destroy$ = new Subject<void>();

  catalogColumns: TableColumn<Catalog>[];

  defaultSort: TableSort = { key: 'name', direction: 'asc' };

  /** The Published / Draft / Deleted tab, kept in the URL. */
  readonly tabState: LifecycleTabState;

  constructor() {
    this.tabState = new LifecycleTabState(this.router, this.route);

    this.catalogColumns = [
      {
        header: 'OFFERINGS._name',
        getValue: (item: Catalog) => item.name ?? '-',
        cellClass: (item: Catalog) => this.hasLongWord(item.name, 20) ? 'break-all' : 'break-words',
        sortKey: 'name',
      },
      {
        header: 'OFFERINGS._status',
        getValue: (item: Catalog) => lifecycleStatusLabel(item.lifecycleStatus ?? ''),
        type: 'status-badge',
        width: 'w-[150px]',
        sortKey: 'lifecycleStatus',
        getStatus: (item: Catalog) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''),
      },
      {
        header: 'OFFERINGS._role',
        getValue: (item: Catalog) => item.relatedParty?.at(0)?.role ?? '-',
        width: 'w-[120px]',
      },
    ];

    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initCatalogs();
        }
      })
  }

  ngOnInit() {
    this.initCatalogs();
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
    this.router.navigate([SellerOfferingsPaths.catalogues.new()])
  }

  goToUpdate(catId: string) {
    this.router.navigate([SellerOfferingsPaths.catalogues.edit(catId)])
  }

  initCatalogs() {
    const aux = this.localStorage.getObject('login_items') as LoginInfo;
    if (aux.logged_as == aux.id) {
      this.partyId = aux.partyId;
    } else {
      const loggedOrg = aux.organizations.find((element: { id: any; }) => element.id == aux.logged_as)
      this.partyId = loggedOrg.partyId
    }

    this.paginatedTable?.refresh(true);
    const input = document.querySelector('[type=search]')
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

  fetchCatalogs = (params: PageRequest): Promise<PageResult<Catalog>> => {
    const status = this.tabState.statuses;
    return this.api.getCatalogsByUserPaged(params, this.filter, status, this.partyId);
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }
}
