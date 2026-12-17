
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, inject, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-paginated-table',
  imports: [FormsModule, TranslatePipe, TableInputComponent, LoadingSpinnerComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paginated-table.component.html'
})
export class PaginatedTableComponent<T = unknown> implements OnInit, OnChanges {
  private readonly cdr = inject(ChangeDetectorRef);
  @Input() columns: TableColumn<T>[] = [];
  @Input() fetchPage!: (params: PageRequest) => Promise<PageResult<T>>;
  @Input() pageSizeOptions: number[] = [5, 10, 20, 50];
  @Input() pageSizeSelected = 0;
  @Input() selectable = false;
  @Input() clickable = false;
  @Input() multiple = false;
  @Input() readonly = false;
  @Input() selected: unknown;
  @Input() isSelectable?: (item: T) => boolean;
  @Input() defaultSort?: TableSort;
  /** Row highlighted as the one open in a detail panel (forwarded to app-table-input). */
  @Input() activeItem?: T;
  /** CSS max-height of the table body area, so it scrolls inside instead of growing (forwarded to app-table-input). */
  @Input() maxHeight?: string | null;
  /** Pixels of the window to leave free under the table, which scrolls inside the rest (forwarded to app-table-input). */
  @Input() reserveBelow?: number | null;
  /** Translation key shown when a page comes back empty (forwarded to app-table-input). */
  @Input() emptyMessage?: string;
  @Output() selectedChange = new EventEmitter<T>();
  @Output() rowClick = new EventEmitter<T>();

  items: T[] = [];
  total = 0;
  currentPage = 1;
  loading = false;
  error = false;
  sort?: TableSort;

  private _pageSize?: number;

  get pageSize(): number {
    if (this._pageSize === undefined) {
      this._pageSize = this.resolveInitialPageSize();
    }
    return this._pageSize;
  }

  set pageSize(value: number) {
    this._pageSize = value;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  get offset(): number {
    return (this.currentPage - 1) * this.pageSize;
  }

  get rangeStart(): number {
    return this.total === 0 ? 0 : this.offset + 1;
  }

  get rangeEnd(): number {
    return Math.min(this.offset + this.pageSize, this.total);
  }

  private hasIdentity(value: unknown): boolean {
    return value != null && value !== '';
  }

  get selectedCount(): number {
    if (this.multiple) {
      return Array.isArray(this.selected) ? this.selected.filter(v => this.hasIdentity(v)).length : 0;
    }
    return this.hasIdentity(this.selected) ? 1 : 0;
  }

  ngOnInit(): void {
    this.sort = this.defaultSort;
    this.loadPage();
  }

  private resolveInitialPageSize(): number {
    if (this.pageSizeSelected < 0 || this.pageSizeSelected >= this.pageSizeOptions.length) {
      console.warn(`PaginatedTableComponent: pageSizeSelected (${this.pageSizeSelected}) is out of bounds for pageSizeOptions (length ${this.pageSizeOptions.length}). Falling back to the first option.`);
      return this.pageSizeOptions[0];
    }
    return this.pageSizeOptions[this.pageSizeSelected];
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['fetchPage'] && !changes['fetchPage'].firstChange) {
      this.currentPage = 1;
      this.loadPage();
    }
  }

  async loadPage(): Promise<void> {
    this.loading = true;
    this.error = false;
    // Also called by the parent (refresh) and after an await, not only from this view's events
    this.cdr.markForCheck();
    try {
      const result = await this.fetchPage({
        limit: this.pageSize,
        offset: this.offset,
        orderBy: this.sort?.key,
        orderDirection: this.sort?.direction,
      });
      this.items = result.items;
      this.total = result.total;

      if (this.offset >= this.total && this.currentPage > 1) {
        this.currentPage = 1;
        await this.loadPage();
        return;
      }
    } catch (err) {
      console.error('Error loading page:', err);
      this.error = true;
      this.items = [];
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) return;
    this.currentPage = page;
    this.loadPage();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = Number(size);
    this.currentPage = 1;
    this.loadPage();
  }

  onSortChange(key: string): void {
    if (this.sort?.key !== key) {
      this.sort = { key, direction: 'desc' };
    } else if (this.sort.direction === 'desc') {
      this.sort = { key, direction: 'asc' };
    } else {
      this.sort = undefined;
    }
    this.currentPage = 1;
    this.loadPage();
  }

  onSelectionChange(value: unknown): void {
    this.selected = value;
    this.selectedChange.emit(value as T);
  }

  onRowClick(item: T): void {
    this.rowClick.emit(item);
  }

  refresh(resetToFirstPage = false): void {
    if (resetToFirstPage) {
      this.currentPage = 1;
    }
    this.loadPage();
  }

  /** Patches the currently loaded item matching `predicate` in place, without refetching the page. */
  patchItem(predicate: (item: T) => boolean, patch: Partial<T>): void {
    const index = this.items.findIndex(predicate);
    if (index !== -1) {
      // A new array: the table below is OnPush and only looks at the reference
      this.items = this.items.map((item, i) => (i === index ? { ...item, ...patch } : item));
      this.cdr.markForCheck();
    }
  }
}
