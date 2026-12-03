import { Directive, TemplateRef, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { TemplateBase } from 'src/app/models/template.model';
import { NotificationService } from 'src/app/services/notification.service';
import { TemplateHttpService } from 'src/app/services/template-http.service';
import { DockSelectionState } from 'src/app/shared/dock/dock-selection-state';
import type { TemplateDuplicator, TemplateSwitcher } from './template-actions.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';

/**
 * What the list page of any kind of template does, the same for all: a paginated table that the proxy pages and sorts, a dock with the one
 * that was clicked, and the way to the page that makes a new one. A kind says what it is (`service`, `textKey`, the two routes) and what its
 * rows show (`columns`, built with the helpers here for the columns that every kind has); its HTML puts the table, the row menu
 * (`#rowMenu`, a template: the table asks for it) and the dock with the preview of the kind.
 *
 * The texts of the kind are in the namespace `textKey`: `_name`, `_description`, `_load_error`.
 */
@Directive()
export abstract class TemplateListPage<T extends TemplateBase> {
  @ViewChild('rowMenu', { static: true }) protected rowMenu?: TemplateRef<{ $implicit: T }>;
  @ViewChild(FilteredPaginatedTableComponent) protected table?: FilteredPaginatedTableComponent<T>;

  protected abstract readonly service: TemplateHttpService<T, any>;
  /** The namespace of the texts of the kind, e.g. `CREDENTIAL_CONFIGS`. */
  protected abstract readonly textKey: string;
  protected abstract newPath(): string;
  abstract readonly columns: TableColumn<T>[];
  /** The route of the page that edits the template with the id given. */
  abstract editPath: (id: string) => string;

  defaultSort: TableSort = { key: 'name', direction: 'asc' };
  /** What the list can be filtered by (the filter bar of the table); none by default. What they hold goes to the proxy as the filters of `listPage`. */
  readonly filters: FormField[] = [];
  /** What makes a copy of a template, for the kinds that offer "Duplicate"; none by default. */
  protected duplicator?: TemplateDuplicator;
  /** What switches a template of the platform on or off, for the kinds that have them and for an administrator; none by default. */
  protected switcher?: TemplateSwitcher;
  /** The template open in the bottom dock. */
  readonly dock = new DockSelectionState();

  protected readonly router = inject(Router);
  protected readonly notifications = inject(NotificationService);

  /** The name, which goes to the page that edits the template. */
  protected nameColumn(): TableColumn<T> {
    return {
      header: `${this.textKey}._name`,
      type: 'router-link',
      getValue: (template) => template.name,
      getRouterLink: (template) => this.editPath(template.id),
      sortKey: 'name',
      cellClass: (template) => (this.hasLongWord(template.name) ? 'break-all' : 'break-words'),
    };
  }

  protected descriptionColumn(): TableColumn<T> {
    return { header: `${this.textKey}._description`, hideOnMobile: true, getValue: (template) => template.description };
  }

  protected updatedColumn(): TableColumn<T> {
    return {
      header: 'OFFERINGS._last_update',
      type: 'date',
      hideOnMobile: true,
      sortKey: 'updatedAt',
      getValue: (template) => template.updatedAt,
      width: 'w-[200px]',
    };
  }

  /** The column of the three dots: the menu of the row is the `#rowMenu` of the HTML. */
  protected menuColumn(): TableColumn<T> {
    return { header: 'OFFERINGS._more_actions', type: 'template', width: 'w-[56px]', getTemplate: () => this.rowMenu };
  }

  /** What the proxy is asked from what the filter bar says, for a kind whose filters are not all the proxy's (a switch that says "also these"); as is by default. */
  protected queryOf(filters: Record<string, unknown>): Record<string, unknown> {
    return filters;
  }
  /** A template as this list shows it: a kind can change what the page lets be done to it (e.g. what is managed somewhere else); as it is by default. */
  protected presentItem(item: T): T {
    return item;
  }
  /** What every page of this list is asked with besides what the filter bar says (e.g. only the templates of the platform); nothing by default. */
  protected fixedFilters(): Record<string, unknown> {
    return {};
  }
  /** One page for the table; a failure is told to the user and leaves the list empty. */
  fetchTemplates = async (params: PageRequest, filters: Record<string, unknown> = {}): Promise<PageResult<T>> => {
    try {
      const asked = { ...this.queryOf(filters), ...this.fixedFilters() };
      const page = await (Object.keys(asked).length > 0 ? this.service.listPage(params, asked) : this.service.listPage(params));
      return { ...page, items: page.items.map((item) => this.presentItem(item)) };
    } catch (error: any) {
      this.notifications.showError(`${this.textKey}._load_error`, { details: this.errorDetail(error) });
      return { items: [], total: 0 };
    }
  };

  goToCreate(): void {
    this.router.navigate([this.newPath()]);
  }

  /** A template was deleted, copied or switched from the menu of its row or from the dock: close the dock and reload (a deleted one leaves the list). */
  onChanged(): void {
    this.dock.close();
    this.table?.refresh();
  }

  hasLongWord(text: string | undefined, threshold = 20): boolean {
    return !!text && text.split(/\s+/).some((word) => word.length > threshold);
  }

  private errorDetail(error: any): string | undefined {
    return error?.error?.error || error?.error?.message || error?.message || undefined;
  }
}
