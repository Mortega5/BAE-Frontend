
import { Component, EventEmitter, Input, OnInit, Output, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { FilterBarComponent } from 'src/app/shared/forms/filter-bar/filter-bar.component';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';

@Component({
    selector: 'app-filtered-paginated-table',
    imports: [FilterBarComponent, PaginatedTableComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './filtered-paginated-table.component.html'
})
export class FilteredPaginatedTableComponent<T = unknown> implements OnInit {
  // Filter-bar inputs
  @Input() filters: FormField[] = [];
  @Input() filterColumns = 3;
  @Input() debounceMs = 300;

  // Paginated-table inputs
  @Input() columns: TableColumn<T>[] = [];
  @Input() fetchPage!: (params: PageRequest, filters: Record<string, unknown>) => Promise<PageResult<T>>;
  @Input() pageSizeOptions: number[] = [10, 20, 50];
  @Input() pageSizeSelected = 0;
  @Input() selectable = false;
  @Input() clickable = false;
  @Input() multiple = false;
  @Input() readonly = false;
  @Input() selected: unknown;
  @Input() isSelectable?: (item: T) => boolean;
  @Input() defaultSort?: TableSort;
  /** Row highlighted as the one open in a detail panel. */
  @Input() activeItem?: T;
  /** CSS max-height of the table; its rows scroll inside past it. */
  @Input() maxHeight?: string | null;
  /** Pixels of the window to leave free under the table, which scrolls inside the rest. */
  @Input() reserveBelow?: number | null;
  /** Translation key shown when a page comes back empty (forwarded to app-paginated-table). */
  @Input() emptyMessage?: string;
  @Output() selectedChange = new EventEmitter<T>();
  @Output() rowClick = new EventEmitter<T>();
  /** The filters the user has now (also when the filter bar starts), for whoever keeps them somewhere, like the address. */
  @Output() filtersChange = new EventEmitter<Record<string, unknown>>();

  @ViewChild(PaginatedTableComponent) private paginatedTable?: PaginatedTableComponent<T>;

  currentFilters: Record<string, unknown> = {};

  ngOnInit(): void {
    this.currentFilters = this.buildDefaultFilters();
  }

  private buildDefaultFilters(): Record<string, unknown> {
    const defaults: Record<string, unknown> = {};
    for (const field of this.filters) {
      defaults[field.name] = field.defaultValue ?? null;
    }
    return defaults;
  }

  innerFetchPage = (params: PageRequest): Promise<PageResult<T>> => {
    return this.fetchPage(params, this.currentFilters);
  }

  onFiltersChange(filters: Record<string, unknown>): void {
    this.currentFilters = filters;
    this.filtersChange.emit(filters);
    this.paginatedTable?.refresh(true);
  }

  onSelectedChange(value: unknown): void {
    this.selected = value;
    this.selectedChange.emit(value as T);
  }

  refresh(resetToFirstPage = false): void {
    this.paginatedTable?.refresh(resetToFirstPage);
  }

  /** Patches the currently loaded item matching `predicate` in place, without refetching the page. */
  patchItem(predicate: (item: T) => boolean, patch: Partial<T>): void {
    this.paginatedTable?.patchItem(predicate, patch);
  }
}
