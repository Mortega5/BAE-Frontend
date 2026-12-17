import { Directive, TemplateRef, ViewChild, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { PlatformTemplateFields, TemplateBase, TemplateFormBase, TemplateIdentity } from 'src/app/models/template.model';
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
 * Every kind has templates of the platform, the ones that every user sees ("Global"). The page is the one of two routes: in the section of the
 * seller it lists the user's own and, with the switch, the platform's (which can only be duplicated); in the administration (`data.platform`) it
 * lists only the platform's, the switched-off ones too, with the way to switch them, and what is made, duplicated or edited there is the platform's.
 * The HTML of the kind also has `#originCell` (an `app-template-origin`), which `originColumn()` shows.
 *
 * The texts of the kind are in the namespace `textKey`: `_name`, `_description`, `_origin`, `_search_placeholder`, `_show_platform`, `_load_error`.
 */
@Directive()
export abstract class TemplateListPage<T extends TemplateIdentity> {
  @ViewChild('rowMenu', { static: true }) protected rowMenu?: TemplateRef<{ $implicit: T }>;
  @ViewChild('originCell', { static: true }) protected originCell?: TemplateRef<{ $implicit: T }>;
  @ViewChild(FilteredPaginatedTableComponent) protected table?: FilteredPaginatedTableComponent<T>;

  protected abstract readonly service: TemplateHttpService<T, TemplateFormBase>;
  /** The namespace of the texts of the kind, e.g. `CREDENTIAL_CONFIGS`. */
  protected abstract readonly textKey: string;
  protected abstract newPath(): string;
  abstract readonly columns: TableColumn<T>[];
  /** The route of the page that edits the template with the id given. */
  abstract editPath: (id: string) => string;

  /** The last one changed first, so that what was just made (a copy, say) is at the top and not between others that share the start of its name. */
  defaultSort: TableSort = { key: 'updatedAt', direction: 'desc' };
  /** The page of the administration that manages the platform's templates (and not the seller's own). */
  readonly platform = inject(ActivatedRoute).snapshot.data['platform'] === true;
  /** What the list can be filtered by (the filter bar of the table); a kind sets it with `searchFilters`. What they hold goes to the proxy as the filters of `listPage`. */
  readonly filters: FormField[] = [];
  /** How many columns the filter bar has: the search and, in the seller's list, the switch. */
  get filterColumns(): number { return this.platform ? 1 : 4; }
  /** What makes a copy of a template ("Duplicate"): in the administration it is the platform's. */
  protected get duplicator(): TemplateDuplicator | undefined {
    return { duplicate: (template, nameOf) => this.service.duplicate(template as T, nameOf, this.platform) };
  }
  /** What switches a template of the platform on or off: only the administration has it. */
  protected get switcher(): TemplateSwitcher | undefined {
    return this.platform ? this.service : undefined;
  }
  /** The template open in the bottom dock. */
  readonly dock = new DockSelectionState<T>();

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
      getValue: (template) => (template as Partial<TemplateBase>).updatedAt,
      width: 'w-[200px]',
    };
  }

  /** The search by name (what is typed goes to the proxy as `q`) and, in the seller's list, the switch that adds the platform's to the user's own. */
  protected searchFilters(dataCyPrefix: string): FormField[] {
    return [
      {
        type: 'string', name: 'q', label: `${this.textKey}._search_placeholder`, placeholder: `${this.textKey}._search_placeholder`,
        colSpan: this.platform ? 1 : 3, dataCy: `${dataCyPrefix}Search`,
      },
      ...(this.platform
        ? []
        : [{ type: 'boolean', name: 'includePlatform', label: `${this.textKey}._show_platform`, defaultValue: false, squared: true, colSpan: 1, dataCy: `${dataCyPrefix}IncludePlatform` } as FormField]),
    ];
  }

  /** What a template is besides its name: whose it is, that it is switched off, that it cannot be changed (the `#originCell` of the HTML). */
  protected originColumn(): TableColumn<T> {
    // Room for two small labels in Spanish, the longest ones ("Desactivada" and "Solo lectura"), on one line
    return { header: `${this.textKey}._origin`, type: 'template', width: 'w-[210px]', getTemplate: () => this.originCell };
  }

  /** The column of the three dots: the menu of the row is the `#rowMenu` of the HTML. */
  protected menuColumn(): TableColumn<T> {
    return { header: 'OFFERINGS._more_actions', type: 'template', width: 'w-[56px]', getTemplate: () => this.rowMenu };
  }

  /**
   * What the proxy is asked from what the filter bar says. In the seller's list only the user's own, unless the switch asks for the platform's too
   * (it is not a filter of the proxy: it takes `scope` away), and only what is switched on: what is switched off is seen and switched on in the
   * administration (the user's own always is on, even for an administrator).
   */
  protected queryOf(filters: Record<string, unknown>): Record<string, unknown> {
    const { includePlatform, ...rest } = filters;
    if (this.platform) return rest;
    return includePlatform ? { ...rest, enabled: true } : { ...rest, enabled: true, scope: 'own' };
  }
  /**
   * A template as this list shows it. The global ones are managed from the administration only: in the seller's page they are seen and duplicated,
   * never edited or removed, even by an administrator, so that is how they are shown (the proxy would let an administrator change them from anywhere).
   */
  protected presentItem(item: T): T {
    const template = item as T & Partial<PlatformTemplateFields>;
    return !this.platform && template.scope === 'platform' ? { ...item, editable: false } : item;
  }
  /** In the administration only the platform's, the switched-off ones included (an administrator is given them). */
  protected fixedFilters(): Record<string, unknown> {
    return this.platform ? { scope: 'platform' } : {};
  }
  /** One page for the table; a failure is told to the user and leaves the list empty. */
  fetchTemplates = async (params: PageRequest, filters: Record<string, unknown> = {}): Promise<PageResult<T>> => {
    try {
      const asked = { ...this.queryOf(filters), ...this.fixedFilters() };
      const page = await (Object.keys(asked).length > 0 ? this.service.listPage(params, asked) : this.service.listPage(params));
      return { ...page, items: page.items.map((item) => this.presentItem(item)) };
    } catch (error: unknown) {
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

  private errorDetail(error: unknown): string | undefined {
    const e = error as { error?: { error?: string; message?: string }; message?: string } | null | undefined;
    return e?.error?.error || e?.error?.message || e?.message || undefined;
  }
}
