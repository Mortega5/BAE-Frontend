import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ChangeDetectorRef, inject, AfterViewInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { initFlowbite } from 'flowbite';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LoginInfo } from 'src/app/models/interfaces';
import { OfferKind } from 'src/app/models/offer-kind.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from "src/app/services/local-storage.service";
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { LifecycleTabState } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { SplitButtonAction } from 'src/app/shared/split-button/split-button.component';
import { environment } from 'src/environments/environment';
import { productSpecPathsOf } from '../../seller-offerings.paths';
import { DockSelectionState } from 'src/app/shared/dock/dock-selection-state';
import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { productSpecKindFilter, productSpecTypeLabel } from './product-spec-type';
import { ContentCardComponent } from '../../../../shared/content-card/content-card.component';
import { SplitButtonComponent } from '../../../../shared/split-button/split-button.component';
import { ButtonComponent } from '../../../../shared/button/button.component';
import { LifecycleTabsComponent } from '../../../../shared/lifecycle-tabs/lifecycle-tabs.component';
import { FilteredPaginatedTableComponent as FilteredPaginatedTableComponent_1 } from '../../../../shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { ProductSpecActionsComponent } from './spec-dock/product-spec-actions.component';
import { ProductSpecDockComponent } from './spec-dock/product-spec-dock.component';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'seller-product-spec',
    templateUrl: './seller-product-spec.component.html',
    styleUrl: './seller-product-spec.component.css',
    imports: [ContentCardComponent, SplitButtonComponent, ButtonComponent, LifecycleTabsComponent, FilteredPaginatedTableComponent_1, ProductSpecActionsComponent, ProductSpecDockComponent, TranslatePipe]
})
export class SellerProductSpecComponent implements OnInit, OnDestroy, AfterViewInit {
  private prodSpecService = inject(ProductSpecServiceService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);


  @ViewChild('rowMenu', { static: true }) private rowMenu?: TemplateRef<{ $implicit: ProductSpecification }>;

  /** The kind of product specification of the section (dataset, API, blueprint), or none for all of them. */
  readonly kind: OfferKind | null;
  /** What the header says and what the button adds in the section. */
  readonly titleKey: string;
  readonly addKey: string;
  readonly addShortKey: string;

  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<ProductSpecification>;

  searchField = new FormControl();
  filter: Record<string, string> | undefined = undefined;
  isBundle: boolean | undefined = undefined;
  partyId = "";
  private destroy$ = new Subject<void>();

  prodSpecColumns: TableColumn<ProductSpecification>[];
  defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };

  /** The Published / Draft / Deleted tab, kept in the URL. */
  readonly tabState: LifecycleTabState;
  /** The specification open in the bottom dock. */
  readonly dock = new DockSelectionState<ProductSpecification>();

  constructor() {
    this.tabState = new LifecycleTabState(this.router, this.route);
    this.kind = this.route.snapshot.data['kind'] ?? null;
    this.titleKey = this.kind ? `WORKSPACE._${this.kind}_specs_title` : 'OFFERINGS._prod_spec';
    this.addKey = this.kind ? `WORKSPACE._add_${this.kind}_spec` : 'OFFERINGS._add_new_prod';
    this.addShortKey = this.kind ? `WORKSPACE._add_${this.kind}_spec_short` : 'OFFERINGS._add_new_prod_short';

    this.createActions = this.kind ? [] : [
      ...(environment.DATASETS_ENABLED ? [{ id: 'dataset', label: 'WORKSPACE._add_dataset_spec', icon: 'database' as const, dataCy: 'newDatasetSpec' }] : []),
      ...(environment.API_ACCESS_ENABLED ? [{ id: 'api', label: 'WORKSPACE._add_api_spec', icon: 'code' as const, dataCy: 'newApiSpec' }] : []),
      ...(environment.BLUEPRINTS_ENABLED ? [{ id: 'blueprint', label: 'WORKSPACE._add_blueprint_spec', icon: 'server' as const, dataCy: 'newBlueprintSpec' }] : []),
    ];
    this.hasCreateActions = this.createActions.length > 0;

    this.prodSpecColumns = [
      {
        header: 'OFFERINGS._name',
        type: 'router-link',
        getValue: (item: ProductSpecification) => item.name ?? '-',
        getRouterLink: (item: ProductSpecification) => productSpecPathsOf(this.kind).edit(item.id!),
        sortKey: 'name',
        cellClass: (item: ProductSpecification) => this.hasLongWord(item.name, 20) ? 'break-all' : 'break-words',
      },
      // In a section of a kind they are all of it
      ...(this.kind ? [] : [{
        header: 'OFFERINGS._type',
        getValue: (item: ProductSpecification) => productSpecTypeLabel(item),
        type: 'badge' as const,
        hideOnMobile: true,
        width: 'w-[230px]'
      }]),
      {
        header: 'OFFERINGS._last_update',
        type: 'date',
        hideOnMobile: true,
        sortKey: 'lastUpdate',
        getValue: (item: ProductSpecification) => item.lastUpdate,
        width: 'w-[200px]',
      },
      {
        header: 'OFFERINGS._more_actions',
        type: 'template',
        width: 'w-[56px]',
        getTemplate: () => this.rowMenu,
      },
    ];

    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.dock.close();
          this.initProdSpecs();
          this.cdr.markForCheck();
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

  editPath = (id: string) => productSpecPathsOf(this.kind).edit(id);

  onTabChange(tabId: string) {
    this.dock.close();
    this.tabState.select(tabId);
    this.paginatedTable?.refresh(true);
  }

  /** The open specification was published or deleted from the dock: it leaves this tab, so close it and reload. */
  onSpecChanged() {
    this.dock.close();
    this.paginatedTable?.refresh();
  }

  goToCreate() {
    this.router.navigate([productSpecPathsOf(this.kind).new()])
  }

  goToUpdate(prodId: string) {
    this.router.navigate([productSpecPathsOf(this.kind).edit(prodId)])
  }

  /** In the list of all of them, the kinds a spec can be made as: the main button makes a plain one. */
  readonly createActions: SplitButtonAction[];
  readonly hasCreateActions: boolean;

  onCreateAction(kind: string) {
    this.router.navigate([productSpecPathsOf(kind).new()]);
  }

  initProdSpecs() {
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
        }
      });
    }
    initFlowbite();
  }

  ngAfterViewInit() {
    initFlowbite();
  }

  fetchProdSpecs = (params: PageRequest): Promise<PageResult<ProductSpecification>> => {
    // Another page, order or filter: the row that was open may no longer be in sight
    this.dock.close();
    this.cdr.markForCheck();
    const status = this.tabState.statuses;
    const filter = this.kind ? { ...this.filter, ...productSpecKindFilter(this.kind) } : this.filter;
    return this.prodSpecService.getProdSpecByUserPaged(params, filter, status, this.partyId, this.isBundle);
  }

  onTypeChange(event: Event) {
    if ((event.target as HTMLSelectElement).value == 'simple') {
      this.isBundle = false;
    } else if ((event.target as HTMLSelectElement).value == 'bundle') {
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
