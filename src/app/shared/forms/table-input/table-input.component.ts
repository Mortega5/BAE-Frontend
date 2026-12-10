import { CommonModule, DatePipe } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, DoCheck, ElementRef, EventEmitter, forwardRef, HostListener, inject, Input, OnChanges, OnDestroy, Output, SimpleChanges, TemplateRef, ViewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faChevronDown } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { TableColumn, TableColumnAction, TableSort } from 'src/app/models/table-column.model';
import { BadgeComponent, BadgeStatus } from 'src/app/shared/badge/badge.component';

/** The `id` of a row, when it has one: rows are told apart by identity or by it. */
function idOf(row: unknown): unknown {
  return (row as { id?: unknown } | null | undefined)?.id;
}

const DEFAULT_DATE_FORMAT = 'EEEE, dd/MM/yy, HH:mm';

/** The least a table that fits itself above something keeps, so a few rows are always in sight. */
const MIN_FIT_HEIGHT_PX = 240;

@Component({
  selector: 'app-table-input',
  imports: [CommonModule, TranslatePipe, FaIconComponent, BadgeComponent, RouterLink],
  templateUrl: './table-input.component.html',
  styleUrl: './table-input.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TableInputComponent),
      multi: true,
    },
    DatePipe,
  ]
})
export class TableInputComponent<T = unknown> implements ControlValueAccessor, OnChanges, DoCheck, AfterViewInit, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private datePipe = inject(DatePipe);

  @Input() columns: TableColumn[] = [];
  @Input() items: T[] = [];
  @Input() multiple = false;
  @Input() readonly = false;
  @Input() selectable = true;
  @Input() clickable = false;
  /** `xs` is for a table inside something small (the dock of a list): every cell has less padding, and nothing else changes. */
  @Input() size: 'md' | 'xs' = 'md';
  /** When provided, rows for which this returns false are disabled (no toggle, no row click). */
  @Input() isSelectable?: (item: T) => boolean;
  @Input() sort?: TableSort;
  /** Row to highlight as the one being inspected (e.g. open in a detail panel). Matched by identity or `id`. */
  @Input() activeItem?: T;
  /** CSS max-height of the table: past it the rows scroll inside it, under a header that stays put. Unset, the table is as tall as its rows. */
  @Input() maxHeight?: string | null;
  /** Pixels of the window to leave free under the table (a docked panel, the pagination): the table takes the height that is left from where it
   * starts and scrolls inside it, never less than a few rows. Ignored when `maxHeight` is given. */
  @Input() reserveBelow?: number | null;

  @ViewChild('container', { static: true }) private container!: ElementRef<HTMLElement>;
  /** The height `reserveBelow` leaves, measured from where the table starts. */
  private fittedPx: number | null = null;

  get headerPaddingY(): string {
    return this.size === 'xs' ? 'py-2' : 'py-3';
  }
  get cellPaddingY(): string {
    return this.size === 'xs' ? 'py-2' : 'py-4';
  }
  get cellPaddingX(): string {
    return this.size === 'xs' ? 'px-3' : 'px-6';
  }

  /** The max height in effect: the one given, or the one that fits above what `reserveBelow` keeps free. */
  get effectiveMaxHeight(): string | null {
    return this.maxHeight || (this.fittedPx != null ? `${this.fittedPx}px` : null);
  }

  private itemsSnapshot: T[] = [];

  /** Pages add, remove and replace rows of the array they pass in (push, splice, items[i] = ...) without giving a new
   * one, which an OnPush component does not see. This notices it by comparing the rows, so the table keeps up. */
  ngDoCheck(): void {
    const items = this.items ?? [];
    if (items.length !== this.itemsSnapshot.length || items.some((item, i) => item !== this.itemsSnapshot[i])) {
      this.itemsSnapshot = [...items];
      this.cdr.markForCheck();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    // The table is laid out by the time this runs, but where it starts can still move as the page settles
    if (changes['reserveBelow']) setTimeout(() => {
      this.fit();
      this.cdr.markForCheck();
    });
  }

  private headerObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.fit();
    // The scrollbar of a scrolling table starts under the header, so the stylesheet needs to know how tall that is
    const head = this.container.nativeElement.querySelector('thead');
    if (head && typeof ResizeObserver !== 'undefined') {
      this.headerObserver = new ResizeObserver(() =>
        this.container.nativeElement.style.setProperty('--table-header-height', `${head.offsetHeight}px`));
      this.headerObserver.observe(head);
    }
  }

  ngOnDestroy(): void {
    this.headerObserver?.disconnect();
  }

  @HostListener('window:resize')
  protected fit(): void {
    if (!this.reserveBelow) {
      this.fittedPx = null;
      return;
    }
    // From where the table starts in the page (not in the window, which depends on how far it is scrolled) to the bottom of the window
    const top = this.container.nativeElement.getBoundingClientRect().top + window.scrollY;
    this.fittedPx = Math.max(MIN_FIT_HEIGHT_PX, Math.floor(window.innerHeight - top - this.reserveBelow));
  }
  /** Shown inside the selection column's header cell, e.g. by app-paginated-table to
   * surface how many rows are selected across pages. Hidden entirely when falsy/0. */
  @Input() selectedCount = 0;
  @Input() selectedCountLabel?: string;
  /** i18n key for the table-wide empty state (shown when `items` is empty). Defaults to the untranslated "No items available". */
  @Input() emptyMessage?: string;
  @Output() rowClick = new EventEmitter<T>();
  @Output() sortChange = new EventEmitter<string>();

  selected: T[] = [];
  tooltipText: string | null = null;
  tooltipPosition = { top: 0, left: 0 };
  private isDisabled = false;

  protected readonly faChevronDown = faChevronDown;

  get isReadonly(): boolean {
    return this.readonly || this.isDisabled;
  }

  private onChange: (value?: T | T[]) => void = () => { };
  private onTouched = () => { };

  writeValue(value: T): void {
    if (this.multiple) {
      this.selected = Array.isArray(value) ? value : [];
    } else {
      this.selected = value != null ? [value] : [];
    }
    // The forms API calls this from outside the view: OnPush does not notice it
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value?: T | T[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled = isDisabled;
    this.cdr.markForCheck();
  }

  isSelected(item: T): boolean {
    return this.selected.some(s => s === item || (idOf(s) != null && idOf(s) === idOf(item)));
  }

  /** The row whose detail is open elsewhere on the page (highlighted like a selection, without a checkbox). */
  isActive(item: T): boolean {
    const active = this.activeItem;
    return !!active && (active === item || (idOf(active) != null && idOf(active) === idOf(item)));
  }

  isRowSelectable(item: T): boolean {
    return !this.isSelectable || this.isSelectable(item);
  }

  toggle(item: T): void {
    if (this.isReadonly || !this.selectable || !this.isRowSelectable(item)) return;
    if (this.multiple) {
      const exists = this.isSelected(item);
      this.selected = exists
        ? this.selected.filter(s => s !== item && idOf(s) !== idOf(item))
        : [...this.selected, item];
      this.onChange(this.selected);
    } else {
      const alreadySelected = this.isSelected(item);
      this.selected = alreadySelected ? [] : [item];
      this.onChange(alreadySelected ? undefined : item);
    }
    this.onTouched();
  }

  onSortClick(column: TableColumn): void {
    if (!column.sortKey) return;
    this.sortChange.emit(column.sortKey);
  }

  isSortAscending(column: TableColumn): boolean {
    return column.sortKey === this.sort?.key && this.sort?.direction === 'asc';
  }

  /** A `template` column that is a column of actions (the default), not one more column of data. */
  isActionsTemplate(col: TableColumn): boolean {
    return col.type === 'template' && !col.dataColumn;
  }

  /** The template a `template` column draws its cells with. */
  templateOf(col: TableColumn): TemplateRef<{ $implicit: unknown }> | null {
    return col.type === 'template' ? col.getTemplate() ?? null : null;
  }

  onRowClick(item: T, event?: Event): void {
    if (this.isInIgnoredCell(event)) return;
    if (this.isReadonly || !this.isRowSelectable(item)) return;
    this.toggle(item);
    if (this.clickable) {
      event?.stopPropagation();
      this.rowClick.emit(item);
    }
  }

  /** Whether the click came from inside a cell that the row does not react to (`data-row-ignore`). The path of the event is read, and not the
   * target's ancestors: a menu in that cell closes when one of its items is chosen, which takes the item out of the page before the click gets here. */
  private isInIgnoredCell(event?: Event): boolean {
    const path = event?.composedPath?.() ?? [];
    return (
      path.some((node) => (node as HTMLElement).hasAttribute?.('data-row-ignore')) ||
      !!(event?.target as HTMLElement | null)?.closest?.('[data-row-ignore]')
    );
  }

  onColumnAction(column: TableColumn, item: T, event: Event): void {
    event.stopPropagation();
    if (column.type === 'icon-button') {
      column.onClick(item);
    }
  }

  onActionClick(action: TableColumnAction, item: T, event: Event): void {
    event.stopPropagation();
    action.onClick(item);
  }

  visibleActions(column: TableColumn, item: T): TableColumnAction[] {
    if (column.type !== 'actions') return [];
    return column.actions.filter(action => !action.showIf || action.showIf(item));
  }

  getActionsEmptyLabel(column: TableColumn, item: T): string {
    if (column.type !== 'actions' || !column.emptyLabel) return '';
    return column.emptyLabel(item) ?? '';
  }

  showTooltip(event: MouseEvent, tooltip: string | undefined): void {
    if (!tooltip) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.tooltipPosition = { top: rect.top - 8, left: rect.left + rect.width / 2 };
    this.tooltipText = tooltip;
  }

  hideTooltip(): void {
    this.tooltipText = null;
  }

  getCellClass(column: TableColumn, item: T): string {
    if (!column.cellClass) return '';
    return typeof column.cellClass === 'function' ? column.cellClass(item) : column.cellClass;
  }

  getCellValue(column: TableColumn, item: T): string {
    if (column.type === 'icon-button' || column.type === 'date' || column.type === 'actions' || column.type === 'image' || column.type === 'icon') return '';
    const value = column.getValue ? column.getValue(item) : null;
    return value == null ? '' : String(value);
  }

  getStatusValue(column: TableColumn, item: T): BadgeStatus {
    if (column.type !== 'status-badge') return 'neutral';
    return column.getStatus(item);
  }

  getDateValue(column: TableColumn, item: T): string {
    if (column.type !== 'date') return '';
    return this.datePipe.transform(column.getValue(item), column.format ?? DEFAULT_DATE_FORMAT) ?? '-';
  }

  getIconValue(column: TableColumn, item: T): IconDefinition | null {
    if (column.type !== 'icon') return null;
    return column.getValue(item) ?? null;
  }

  getLinkHref(column: TableColumn, item: T): string | null {
    if (column.type !== 'link') return null;
    return column.getHref(item) || null;
  }

  getImageValue(column: TableColumn, item: T): string {
    if (column.type !== 'image') return '';
    return column.getValue(item) ?? '';
  }

}
