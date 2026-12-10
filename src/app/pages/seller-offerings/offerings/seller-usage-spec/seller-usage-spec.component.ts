
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { TranslatePipe } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { UsageServiceService, UsageSpecification } from 'src/app/services/usage-service.service';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { LifecycleTabsComponent } from 'src/app/shared/lifecycle-tabs/lifecycle-tabs.component';
import { LifecycleTabState } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { UsageSpecActionsComponent } from './spec-dock/usage-spec-actions.component';
import { UsageSpecDockComponent } from './spec-dock/usage-spec-dock.component';
import { DockSelectionState } from 'src/app/shared/dock/dock-selection-state';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';

@Component({
    selector: 'seller-usage-spec',
    imports: [TranslatePipe, FontAwesomeModule, ButtonComponent, ContentCardComponent, FilteredPaginatedTableComponent, LifecycleTabsComponent, UsageSpecActionsComponent, UsageSpecDockComponent],
    templateUrl: './seller-usage-spec.component.html',
    styleUrl: './seller-usage-spec.component.css'
})
export class SellerUsageSpecComponent implements OnInit, OnDestroy {
  private usageService = inject(UsageServiceService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);


  @ViewChild('rowMenu', { static: true }) private rowMenu?: TemplateRef<{ $implicit: UsageSpecification }>;
  @ViewChild(FilteredPaginatedTableComponent) paginatedTable?: FilteredPaginatedTableComponent<UsageSpecification>;

  searchField = new FormControl();
  filter: Record<string, string> | undefined = undefined;
  partyId = '';
  private destroy$ = new Subject<void>();

  usageSpecColumns: TableColumn<UsageSpecification>[] = [
    {
      header: 'USAGE_SPECS._name',
      type: 'router-link',
      getValue: (usage: UsageSpecification) => usage.name,
      getRouterLink: (usage: UsageSpecification) => SellerOfferingsPaths.usageSpecs.edit(usage.id!),
      sortKey: 'name',
      cellClass: (usage: UsageSpecification) => this.hasLongWord(usage.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'USAGE_SPECS._description',
      hideOnMobile: true,
      getValue: (usage: UsageSpecification) => usage.description,
    },
    {
      header: 'OFFERINGS._status',
      getValue: (usage: UsageSpecification) => lifecycleStatusLabel(usage.lifecycleStatus ?? ''),
      type: 'status-badge',
      width: 'w-[150px]',
      sortKey: 'lifecycleStatus',
      getStatus: (usage: UsageSpecification) => lifecycleStatusBadgeVariant(usage.lifecycleStatus ?? ''),
    },
    {
      header: 'OFFERINGS._more_actions',
      type: 'template',
      width: 'w-[56px]',
      getTemplate: () => this.rowMenu,
    },
  ];

  /** The Published / Draft / Deleted tab, kept in the URL. */
  readonly tabState: LifecycleTabState;
  /** The specification open in the bottom dock. */
  readonly dock = new DockSelectionState<UsageSpecification>();

  defaultSort: TableSort = { key: 'name', direction: 'asc' };

  constructor() {
    this.tabState = new LifecycleTabState(this.router, this.route);

    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.dock.close();
          this.initUsageSpecs();
          this.cdr.markForCheck();
        }
      })
  }

  ngOnInit() {
    this.initUsageSpecs();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  initUsageSpecs() {
    this.initPartyInfo();
    this.paginatedTable?.refresh(true);
    const input = document.querySelector('[type=search]')
    if (input != undefined) {
      input.addEventListener('input', () => {
        if (this.searchField.value == '') {
          this.filter = undefined;
          this.paginatedTable?.refresh(true);
          this.cdr.markForCheck();
        }
      });
    }
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: string }) => element.id == aux.logged_as)!
        this.partyId = loggedOrg.partyId
      }
    }
  }

  fetchUsageSpecs = (params: PageRequest): Promise<PageResult<UsageSpecification>> => {
    // Another page, order or filter: the row that was open may no longer be in sight
    this.dock.close();
    this.cdr.markForCheck();
    const status = this.tabState.statuses;
    return this.usageService.getUsageSpecByUserPaged(params, this.filter, status, this.partyId);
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
    this.router.navigate([SellerOfferingsPaths.usageSpecs.new()])
  }

  goToUpdate(usageSpecId: string) {
    this.router.navigate([SellerOfferingsPaths.usageSpecs.edit(usageSpecId)])
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

}
