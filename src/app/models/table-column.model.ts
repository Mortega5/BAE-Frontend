import { TemplateRef } from '@angular/core';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { BadgeStatus } from 'src/app/shared/badge/badge.component';

interface BaseTableColumn<T = any> {
  header: string;
  /** Tailwind width class applied to the `<th>` to control column width when used with `table-fixed`. e.g. `'w-1/2'`, `'w-32'`. Columns without a width share the remaining space equally. */
  width?: string;
  cellClass?: string | ((item: T) => string);
  dataCy?: string;
  getValue?: (item: T) => any;
  /** Hides the column below the `sm` breakpoint. Defaults to always visible. */
  hideOnMobile?: boolean;
  /** Server-side sort key for this column (e.g. the field name expected by the API). Omit to make the column unsortable. */
  sortKey?: string;
  /** For a badge column: a label wider than the column is cut with an ellipsis, with the whole of it as the tooltip, instead of wrapping over several lines. */
  truncate?: boolean;
}

export interface TableSort {
  key: string;
  direction: 'asc' | 'desc';
}

export interface TextTableColumn<T = any> extends BaseTableColumn<T> {
  type?: 'text';
}

export interface BadgeTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'badge';
  getValue: (item: T) => string | number | boolean | null | undefined;
}

/** Renders the shared bae-badge status-dot chip instead of a plain colored span —
 * use for actual state columns (lifecycleStatus, resource status...) so they all
 * look the same across every table in the app. */
export interface StatusBadgeTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'status-badge';
  getValue: (item: T) => string | null | undefined;
  getStatus: (item: T) => BadgeStatus;
}

export interface IconButtonTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'icon-button';
  icon: IconDefinition;
  onClick: (item: T) => void;
  /** Defaults to always visible when omitted. */
  showIf?: (item: T) => boolean;
  tooltip?: string;
  /** Tailwind classes for the button background/focus ring. Defaults to the primary color. */
  buttonClass?: string;
}

export interface TableColumnAction<T = any> {
  icon: IconDefinition;
  onClick: (item: T) => void;
  /** Defaults to always visible when omitted. */
  showIf?: (item: T) => boolean;
  tooltip?: string;
  dataCy?: string;
  /** Tailwind classes for the button background/focus ring. Defaults to the primary color. */
  buttonClass?: string;
}

export interface ActionsTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'actions';
  actions: TableColumnAction<T>[];
  /** Text shown when none of `actions` is visible for the row (all `showIf` returned false). */
  emptyLabel?: (item: T) => string | null | undefined;
}

export interface DateTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'date';
  getValue: (item: T) => string | number | Date | null | undefined;
  /** Angular DatePipe format string. Defaults to `'EEEE, dd/MM/yy, HH:mm'`. */
  format?: string;
}

/** Display-only icon (not clickable — use `icon-button` / `actions` for that). A null value
 * leaves the cell empty, so items without an icon don't need a placeholder. */
export interface IconTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'icon';
  getValue: (item: T) => IconDefinition | null | undefined;
}

/** Text that links out when `getHref` returns a URL (opened in a new tab), and renders as plain
 * text otherwise — e.g. a document column where some rows have no URL yet. */
export interface LinkTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'link';
  getHref: (item: T) => string | null | undefined;
}

/** Text that navigates inside the app (Angular router) when `getRouterLink` returns a path, and
 * renders as plain text otherwise. Clicking it does not trigger the row click / selection. */
export interface RouterLinkTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'router-link';
  getValue: (item: T) => string | null | undefined;
  getRouterLink: (item: T) => string | null | undefined;
}

export interface ImageTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'image';
  getValue: (item: T) => string | null | undefined;
  alt?: string;
}

/** A cell the caller draws with its own template (a row menu, say), given the row as `let-row`. It is a getter because the template
 * of a view does not exist yet when the columns are built. By default it is a column of actions: its header is only read by screen
 * readers, it is narrow, and clicks in the cell do not select the row. With `dataColumn` it is one more column of data: with its header
 * in sight, the usual padding, and the cell selects the row. */
export interface TemplateTableColumn<T = any> extends BaseTableColumn<T> {
  type: 'template';
  dataColumn?: boolean;
  getTemplate: () => TemplateRef<{ $implicit: T }> | undefined;
}

export type TableColumn<T = any> = TemplateTableColumn<T> | TextTableColumn<T> | BadgeTableColumn<T> | StatusBadgeTableColumn<T> | IconButtonTableColumn<T> | DateTableColumn<T> | ActionsTableColumn<T> | IconTableColumn<T> | LinkTableColumn<T> | RouterLinkTableColumn<T> | ImageTableColumn<T>;
