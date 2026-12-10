import { Component, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { isSystemCategoryId } from 'src/app/models/offer-kind.model';
import { firstValueFrom, Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { AuthGuard } from 'src/app/guard/auth.guard';
import { EventMessageService } from 'src/app/services/event-message.service';
import { faSwatchbook } from "@fortawesome/pro-solid-svg-icons";
import { environment } from 'src/environments/environment';
import type { Category } from 'src/app/models/tmf/product-catalog';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { fetchAllPages, PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { expandLifecycleStatusFilter, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { canManageCategories } from '../admin.access';
import { AdminPaths } from '../admin.paths';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { ButtonComponent } from '../../../shared/button/button.component';
import { FilteredPaginatedTableComponent } from '../../../shared/forms/filtered-paginated-table/filtered-paginated-table.component';

/** A category row: parentName names its direct parent, since the table has no nested rows. */
type CategoryRow = Category & { parentName: string };

@Component({
    selector: 'admin-categories',
    templateUrl: './categories.component.html',
    styleUrl: './categories.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, ButtonComponent, FilteredPaginatedTableComponent, TranslatePipe]
})
export class CategoriesComponent implements OnDestroy {
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private api = inject(ApiServiceService);
  private auth = inject(AuthGuard);
  private eventMessage = inject(EventMessageService);
  private translate = inject(TranslateService);

  categoryFilters: FormField[] = [
    {
      name: 'status',
      label: 'OFFERINGS._filter_state',
      type: 'select',
      icon: faSwatchbook,
      multiple: true,
      defaultValue: ['Active', 'Launched'],
      options: [
        { value: 'Active', label: 'OFFERINGS._active' },
        { value: 'Launched', label: 'OFFERINGS._launched' },
        { value: 'Retired', label: 'OFFERINGS._retired' },
      ],
    },
  ];

  categoryColumns: TableColumn<CategoryRow>[] = [
    {
      header: 'ADMIN._name',
      getValue: (cat) => isSystemCategoryId(cat.id) ? `${cat.name} ${this.systemSuffix}` : cat.name,
      cellClass: (cat) => this.hasLongWord(cat.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'ADMIN._parent',
      getValue: (cat) => cat.parentName || '—',
      cellClass: (cat) => this.hasLongWord(cat.parentName, 20) ? 'break-all' : 'break-words',
      hideOnMobile: true,
    },
    {
      header: 'ADMIN._status',
      getValue: (cat) => lifecycleStatusLabel(cat.lifecycleStatus ?? ''),
      type: 'status-badge',
      width: 'w-[140px]',
      getStatus: (cat) => lifecycleStatusBadgeVariant(cat.lifecycleStatus ?? ''),
    },
    {
      header: 'ADMIN._last_update',
      type: 'date',
      getValue: (cat) => cat.lastUpdate,
      width: 'w-[220px]',
      hideOnMobile: true,
    },
  ];

  /** The whole tree, flattened depth-first. Loaded once: the status filter and paging only slice it. */
  private allRows?: Promise<CategoryRow[]>;
  /** The tag after the name of a protected category. It is read once the translations are loaded: `instant` gives the key before that. */
  private systemSuffix = '';

  /** Organization sessions only get a read-only list: the backend rejects their category writes. */
  canManage: boolean;

  private destroy$ = new Subject<void>();

  constructor() {
    this.canManage = canManageCategories(this.auth);
    this.eventMessage.messages$
      .pipe(
        filter(ev => ev.type === 'ChangedSession'),
        takeUntil(this.destroy$),
      )
      .subscribe(() => {
        this.canManage = canManageCategories(this.auth);
        this.cdr.markForCheck();
      });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  createCategory() {
    this.router.navigate([AdminPaths.categories.new()]);
  }

  goToUpdate(catId: string) {
    this.router.navigate([AdminPaths.categories.edit(catId)]);
  }

  /**
   * The status filter applies per row rather than per subtree, so a matching category
   * still shows (with its parent named) under a parent whose own status is filtered out.
   */
  fetchCategories = async (params: PageRequest, filters: Record<string, unknown>): Promise<PageResult<CategoryRow>> => {
    this.systemSuffix = await firstValueFrom(this.translate.get('UPDATE_CATEGORIES._system_suffix'));
    this.allRows ??= this.loadAllRows();
    let rows: CategoryRow[];
    try {
      rows = await this.allRows;
    } catch (error) {
      this.allRows = undefined;
      throw error;
    }

    const statuses = expandLifecycleStatusFilter((filters['status'] ?? []) as string[]);
    const filtered = statuses.length > 0
      ? rows.filter(row => statuses.includes(row.lifecycleStatus ?? ''))
      : rows;

    return {
      items: filtered.slice(params.offset, params.offset + params.limit),
      total: filtered.length,
    };
  }

  /** The ids of the categories that are a seller's catalog's own: the proxy makes one per catalog, named after it, and it is not part of the
   * categories of the marketplace. The default catalog is not a seller's. */
  private async catalogCategoryIds(): Promise<Set<string>> {
    const catalogs = await fetchAllPages(params => this.api.getAllCatalogsPaged(params));
    return new Set(
      catalogs
        .filter(catalog => catalog.id !== environment.DFT_CATALOG_ID)
        .flatMap(catalog => (catalog.category ?? []).map(category => category.id!)),
    );
  }

  /** The categories of the marketplace: the ones of the system (Dataset, API, Blueprint) and the ones the administrator makes, whether or not
   * the default catalog has them. What a seller's catalog has as its own stays out, and so does what hangs from it. */
  private async loadAllRows(): Promise<CategoryRow[]> {
    const [all, owned]: [Category[], Set<string>] = await Promise.all([
      fetchAllPages(params => this.api.getCategoriesPaged(params)),
      this.catalogCategoryIds(),
    ]);
    const excluded = new Set<string>(owned);
    // What hangs from an excluded category goes with it
    for (let grew = true; grew;) {
      grew = false;
      for (const cat of all) {
        if (cat.id && !excluded.has(cat.id) && cat.parentId && excluded.has(cat.parentId)) {
          excluded.add(cat.id);
          grew = true;
        }
      }
    }
    const categories = all.filter(cat => !excluded.has(cat.id ?? ''));
    const byId = new Map(categories.map(cat => [cat.id, cat]));
    const childrenOf = new Map<string, Category[]>();
    const roots: Category[] = [];

    for (const cat of categories) {
      // A child whose parent isn't in the list is shown at the top level instead of being dropped.
      if (cat.isRoot || !cat.parentId || !byId.has(cat.parentId)) {
        roots.push(cat);
      } else {
        const siblings = childrenOf.get(cat.parentId) ?? [];
        siblings.push(cat);
        childrenOf.set(cat.parentId, siblings);
      }
    }

    const byName = (a: Category, b: Category) => (a.name ?? '').localeCompare(b.name ?? '');
    const visited = new Set<string | undefined>();
    // Still flattened depth-first so children sit right below their parent.
    const flatten = (nodes: Category[], parent?: Category): CategoryRow[] =>
      [...nodes].sort(byName).flatMap(cat => {
        if (visited.has(cat.id)) return [];
        visited.add(cat.id);
        return [{ ...cat, parentName: parent?.name ?? '' }, ...flatten(childrenOf.get(cat.id ?? '') ?? [], cat)];
      });

    return flatten(roots);
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }
}
