import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ChangeDetectorRef, inject, AfterViewInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { initFlowbite } from 'flowbite';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import type { ResourceSpecification } from 'src/app/models/tmf/resource-catalog';
import { LoginInfo } from 'src/app/models/interfaces';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from "src/app/services/local-storage.service";
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { LifecycleTabState } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { DockSelectionState } from 'src/app/shared/dock/dock-selection-state';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { resourceSpecTypeLabel } from './resource-spec-type';
import { ContentCardComponent } from '../../../../shared/content-card/content-card.component';
import { ButtonComponent } from '../../../../shared/button/button.component';
import { LifecycleTabsComponent } from '../../../../shared/lifecycle-tabs/lifecycle-tabs.component';
import { FilteredPaginatedTableComponent as FilteredPaginatedTableComponent_1 } from '../../../../shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { ResourceSpecActionsComponent } from './spec-dock/resource-spec-actions.component';
import { ResourceSpecDockComponent } from './spec-dock/resource-spec-dock.component';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'seller-resource-spec',
    templateUrl: './seller-resource-spec.component.html',
    styleUrl: './seller-resource-spec.component.css',
    imports: [ContentCardComponent, ButtonComponent, LifecycleTabsComponent, FilteredPaginatedTableComponent_1, ResourceSpecActionsComponent, ResourceSpecDockComponent, TranslatePipe]
})
export class SellerResourceSpecComponent implements OnInit, OnDestroy, AfterViewInit {
  private resSpecService = inject(ResourceSpecServiceService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);


  @ViewChild('rowMenu', { static: true }) private rowMenu?: TemplateRef<{ $implicit: ResourceSpecification }>;
  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<ResourceSpecification>;

  searchField = new FormControl();
  filter: Record<string, string> | undefined = undefined;
  sort: TableSort | undefined = undefined;
  partyId = '';
  private destroy$ = new Subject<void>();

  resSpecColumns: TableColumn<ResourceSpecification>[];
  defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };

  /** The Published / Draft / Deleted tab, kept in the URL. */
  readonly tabState: LifecycleTabState;
  /** The specification open in the bottom dock. */
  readonly dock = new DockSelectionState<ResourceSpecification>();

  constructor() {
    this.tabState = new LifecycleTabState(this.router, this.route);

    this.resSpecColumns = [
      {
        header: 'OFFERINGS._name',
        type: 'router-link',
        getValue: (item: ResourceSpecification) => item.name ?? '-',
        getRouterLink: (item: ResourceSpecification) => SellerOfferingsPaths.resourceSpecs.edit(item.id ?? ''),
        width: 'min-w-[120px]',
        sortKey: 'name',
        cellClass: (item: ResourceSpecification) => this.hasLongWord(item.name, 20) ? 'break-all' : 'break-words',
      },
      {
        header: 'OFFERINGS._type',
        getValue: (item: ResourceSpecification) => resourceSpecTypeLabel(item),
        width: 'w-[230px]',
        hideOnMobile: true,
        type: 'badge'
      },
      {
        header: 'OFFERINGS._status',
        getValue: (item: ResourceSpecification) => lifecycleStatusLabel(item.lifecycleStatus ?? ''),
        type: 'status-badge',
        width: 'w-[150px]',
        sortKey: 'lifecycleStatus',
        getStatus: (item: ResourceSpecification) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''),
      },
      {
        header: 'OFFERINGS._last_update',
        type: 'date',
        sortKey: 'lastUpdate',
        getValue: (item: ResourceSpecification) => item.lastUpdate,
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
          this.initResources();
          this.cdr.markForCheck();
        }
      })
  }

  ngOnInit() {
    this.initResources();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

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
    this.router.navigate([SellerOfferingsPaths.resourceSpecs.new()])
  }

  goToUpdate(resId: string) {
    this.router.navigate([SellerOfferingsPaths.resourceSpecs.edit(resId)])
  }

  initResources() {
    const aux = this.localStorage.getObject('login_items') as LoginInfo;
    if (aux.logged_as == aux.id) {
      this.partyId = aux.partyId;
    } else {
      const loggedOrg = aux.organizations.find((element: { id: string }) => element.id == aux.logged_as)
      this.partyId = loggedOrg?.partyId ?? ''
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

  fetchResSpecs = (params: PageRequest): Promise<PageResult<ResourceSpecification>> => {
    // Another page, order or filter: the row that was open may no longer be in sight
    this.dock.close();
    this.cdr.markForCheck();
    const status = this.tabState.statuses;
    return this.resSpecService.getResourceSpecByUserPaged(params, this.filter, status, this.partyId);
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }
}
