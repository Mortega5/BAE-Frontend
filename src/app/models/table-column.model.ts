import { AppIconName } from 'src/app/shared/icon/icons';
import { TemplateRef } from '@angular/core';
import { BadgeStatus } from 'src/app/shared/badge/badge.component';

export type ActionVariant = 'danger' | 'success';

const ACTION_VARIANT_CLASS: Record<ActionVariant, string> = {
  danger: 'bg-danger-solid hover:bg-danger-solid-hover focus:ring-danger-solid-ring text-white',
  success: 'bg-success-solid hover:bg-success-solid-hover focus:ring-success-solid-ring text-white',
};

/** Classes of an action button in a table: its variant, else the default primary background, plus `buttonClass`. */
export function actionButtonClass(action: { variant?: ActionVariant; buttonClass?: string }): string {
  const base = action.variant ? ACTION_VARIANT_CLASS[action.variant] : action.buttonClass ? '' : 'table-input-action-bg';
  return `${base} ${action.buttonClass ?? ''}`.trim();
}

/** A function of a row of the table. Declared as a method of an object so that a table of `Foo` rows still fits where a table of unknown rows is expected: the column is only ever called with a row of its own table. */
export type RowFn<T, R> = { fn(item: T): R }['fn'];

interface BaseTableColumn<T = unknown> {
  header: string;
  /** Tailwind width class applied to the `<th>` to control column width when used with `table-fixed`. e.g. `'w-1/2'`, `'w-32'`. Columns without a width share the remaining space equally. */
  width?: string;
  cellClass?: string | RowFn<T, string>;
  dataCy?: string;
  getValue?: RowFn<T, unknown>;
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

export interface TextTableColumn<T = unknown> extends BaseTableColumn<T> {
  type?: 'text';
}

export interface BadgeTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'badge';
  getValue: RowFn<T, string | number | boolean | null | undefined>;
}

/** Renders the shared bae-badge status-dot chip instead of a plain colored span —
 * use for actual state columns (lifecycleStatus, resource status...) so they all
 * look the same across every table in the app. */
export interface StatusBadgeTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'status-badge';
  getValue: RowFn<T, string | null | undefined>;
  getStatus: RowFn<T, BadgeStatus>;
}

export interface IconButtonTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'icon-button';
  icon: AppIconName;
  onClick: RowFn<T, void>;
  /** Defaults to always visible when omitted. */
  showIf?: RowFn<T, boolean>;
  tooltip?: string;
  /** Solid colour of the button for destructive / confirming actions. Defaults to the primary colour. */
  variant?: ActionVariant;
  /** Extra Tailwind classes. Without a `variant` they replace the default primary background. */
  buttonClass?: string;
}

export interface TableColumnAction<T = unknown> {
  icon: AppIconName;
  onClick: RowFn<T, void>;
  /** Defaults to always visible when omitted. */
  showIf?: RowFn<T, boolean>;
  tooltip?: string;
  dataCy?: string;
  /** Solid colour of the button for destructive / confirming actions. Defaults to the primary colour. */
  variant?: ActionVariant;
  /** Extra Tailwind classes. Without a `variant` they replace the default primary background. */
  buttonClass?: string;
}

export interface ActionsTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'actions';
  actions: TableColumnAction<T>[];
  /** Text shown when none of `actions` is visible for the row (all `showIf` returned false). */
  emptyLabel?: RowFn<T, string | null | undefined>;
}

export interface DateTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'date';
  getValue: RowFn<T, string | number | Date | null | undefined>;
  /** Angular DatePipe format string. Defaults to `'EEEE, dd/MM/yy, HH:mm'`. */
  format?: string;
}

/** Display-only icon (not clickable — use `icon-button` / `actions` for that). A null value
 * leaves the cell empty, so items without an icon don't need a placeholder. */
export interface IconTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'icon';
  getValue: RowFn<T, AppIconName | null | undefined>;
}

/** Text that links out when `getHref` returns a URL (opened in a new tab), and renders as plain
 * text otherwise — e.g. a document column where some rows have no URL yet. */
export interface LinkTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'link';
  getHref: RowFn<T, string | null | undefined>;
}

/** Text that navigates inside the app (Angular router) when `getRouterLink` returns a path, and
 * renders as plain text otherwise. Clicking it does not trigger the row click / selection. */
export interface RouterLinkTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'router-link';
  getValue: RowFn<T, string | null | undefined>;
  getRouterLink: RowFn<T, string | null | undefined>;
}

export interface ImageTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'image';
  getValue: RowFn<T, string | null | undefined>;
  alt?: string;
}

/** A cell the caller draws with its own template (a row menu, say), given the row as `let-row`. It is a getter because the template
 * of a view does not exist yet when the columns are built. By default it is a column of actions: its header is only read by screen
 * readers, it is narrow, and clicks in the cell do not select the row. With `dataColumn` it is one more column of data: with its header
 * in sight, the usual padding, and the cell selects the row. */
export interface TemplateTableColumn<T = unknown> extends BaseTableColumn<T> {
  type: 'template';
  dataColumn?: boolean;
  getTemplate: () => TemplateRef<{ $implicit: T }> | undefined;
}

export type TableColumn<T = unknown> = TemplateTableColumn<T> | TextTableColumn<T> | BadgeTableColumn<T> | StatusBadgeTableColumn<T> | IconButtonTableColumn<T> | DateTableColumn<T> | ActionsTableColumn<T> | IconTableColumn<T> | LinkTableColumn<T> | RouterLinkTableColumn<T> | ImageTableColumn<T>;
