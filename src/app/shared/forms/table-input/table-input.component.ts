import { CommonModule, DatePipe } from '@angular/common';
import { Component, EventEmitter, forwardRef, Input, Output } from '@angular/core';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronDown } from '@fortawesome/pro-solid-svg-icons';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TableColumn, TableColumnAction, TableSort } from 'src/app/models/table-column.model';
import { BadgeComponent, BadgeStatus } from 'src/app/shared/badge/badge.component';

const DEFAULT_DATE_FORMAT = 'EEEE, dd/MM/yy, HH:mm';

@Component({
  selector: 'app-table-input',
  standalone: true,
  imports: [CommonModule, TranslateModule, FaIconComponent, BadgeComponent, RouterLink],
  templateUrl: './table-input.component.html',
  styleUrl: './table-input.component.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TableInputComponent),
      multi: true,
    },
    DatePipe,
  ],
})
export class TableInputComponent implements ControlValueAccessor {
  @Input() columns: TableColumn[] = [];
  @Input() items: any[] = [];
  @Input() multiple: boolean = false;
  @Input() readonly: boolean = false;
  @Input() selectable: boolean = true;
  @Input() clickable: boolean = false;
  /** When provided, rows for which this returns false are disabled (no toggle, no row click). */
  @Input() isSelectable?: (item: any) => boolean;
  @Input() sort?: TableSort;
  /** Row to highlight as the one being inspected (e.g. open in a detail panel). Matched by identity or `id`. */
  @Input() activeItem?: any;
  /** CSS max-height of the table: past it the rows scroll inside it, under a header that stays put. Unset, the table is as tall as its rows. */
  @Input() maxHeight?: string | null;
  /** Shown inside the selection column's header cell, e.g. by app-paginated-table to
   * surface how many rows are selected across pages. Hidden entirely when falsy/0. */
  @Input() selectedCount = 0;
  @Input() selectedCountLabel?: string;
  /** i18n key for the table-wide empty state (shown when `items` is empty). Defaults to the untranslated "No items available". */
  @Input() emptyMessage?: string;
  @Output() rowClick = new EventEmitter<any>();
  @Output() sortChange = new EventEmitter<string>();

  selected: any[] = [];
  tooltipText: string | null = null;
  tooltipPosition = { top: 0, left: 0 };
  private isDisabled: boolean = false;

  protected readonly faChevronDown = faChevronDown;

  constructor(private datePipe: DatePipe) { }

  get isReadonly(): boolean {
    return this.readonly || this.isDisabled;
  }

  private onChange = (_: any) => { };
  private onTouched = () => { };

  writeValue(value: any): void {
    if (this.multiple) {
      this.selected = Array.isArray(value) ? value : [];
    } else {
      this.selected = value != null ? [value] : [];
    }
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled = isDisabled;
  }

  isSelected(item: any): boolean {
    return this.selected.some(s => s === item || (s?.id != null && s.id === item?.id));
  }

  /** The row whose detail is open elsewhere on the page (highlighted like a selection, without a checkbox). */
  isActive(item: any): boolean {
    const active = this.activeItem;
    return !!active && (active === item || (active.id != null && active.id === item?.id));
  }

  isRowSelectable(item: any): boolean {
    return !this.isSelectable || this.isSelectable(item);
  }

  toggle(item: any): void {
    if (this.isReadonly || !this.selectable || !this.isRowSelectable(item)) return;
    if (this.multiple) {
      const exists = this.isSelected(item);
      this.selected = exists
        ? this.selected.filter(s => s !== item && s?.id !== item?.id)
        : [...this.selected, item];
      this.onChange(this.selected);
    } else {
      const alreadySelected = this.isSelected(item);
      this.selected = alreadySelected ? [] : [item];
      this.onChange(alreadySelected ? null : item);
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

  onRowClick(item: any, event?: Event): void {
    if (this.isReadonly || !this.isRowSelectable(item)) return;
    this.toggle(item);
    if (this.clickable) {
      event?.stopPropagation();
      this.rowClick.emit(item);
    }
  }

  onColumnAction(column: TableColumn, item: any, event: Event): void {
    event.stopPropagation();
    if (column.type === 'icon-button') {
      column.onClick(item);
    }
  }

  onActionClick(action: TableColumnAction, item: any, event: Event): void {
    event.stopPropagation();
    action.onClick(item);
  }

  visibleActions(column: TableColumn, item: any): TableColumnAction[] {
    if (column.type !== 'actions') return [];
    return column.actions.filter(action => !action.showIf || action.showIf(item));
  }

  getActionsEmptyLabel(column: TableColumn, item: any): string {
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

  getCellClass(column: TableColumn, item: any): string {
    if (!column.cellClass) return '';
    return typeof column.cellClass === 'function' ? column.cellClass(item) : column.cellClass;
  }

  getCellValue(column: TableColumn, item: any): string {
    if (column.type === 'icon-button' || column.type === 'date' || column.type === 'actions' || column.type === 'image' || column.type === 'icon') return '';
    const value = column.getValue ? column.getValue(item) : null;
    return value == null ? '' : String(value);
  }

  getStatusValue(column: TableColumn, item: any): BadgeStatus {
    if (column.type !== 'status-badge') return 'neutral';
    return column.getStatus(item);
  }

  getDateValue(column: TableColumn, item: any): string {
    if (column.type !== 'date') return '';
    return this.datePipe.transform(column.getValue(item), column.format ?? DEFAULT_DATE_FORMAT) ?? '-';
  }

  getIconValue(column: TableColumn, item: any): IconDefinition | null {
    if (column.type !== 'icon') return null;
    return column.getValue(item) ?? null;
  }

  getLinkHref(column: TableColumn, item: any): string | null {
    if (column.type !== 'link') return null;
    return column.getHref(item) || null;
  }

  getImageValue(column: TableColumn, item: any): string {
    if (column.type !== 'image') return '';
    return column.getValue(item) ?? '';
  }

}
