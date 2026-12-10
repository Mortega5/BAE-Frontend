import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { faTrash } from '@fortawesome/free-solid-svg-icons';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { finalize, firstValueFrom } from 'rxjs';
import { PluginInfo } from 'src/app/models/asset-type.model';
import { AttachmentFormField, FormField } from 'src/app/models/formFields/form-field.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { PluginManagementService } from 'src/app/services/plugin-management.service';
import { AlertComponent } from 'src/app/shared/alert/alert.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { environment } from 'src/environments/environment';

const PACKAGE_CONTROL = 'package';
const INSTALL_ERRORS: Record<number, string> = {
  400: '_bad_package', 401: '_unauthorized', 403: '_forbidden', 405: '_method_error', 409: '_conflict',
  413: '_too_large', 415: '_multipart_error', 422: '_invalid_package', 502: '_catalog_error', 503: '_unavailable'
};
const DELETE_ERRORS: Record<number, string> = { 401: '_unauthorized', 403: '_forbidden', 404: '_delete_not_found', 409: '_delete_conflict' };

/**
 * The plugins of the platform: the types of asset that services and resources can be of. The administrator installs one from a package
 * (a zip) and removes the ones that no service or resource uses. The page is for the administrator (the route and the proxy say so).
 *
 * The package is a field of a dynamic form, and the installed plugins are a paginated table (the backend gives them all, so the table
 * pages and sorts them here). When an install or a removal ends in an answer that does not say what happened (the connection fell, the
 * backend failed), the table is read again so what is shown is what the backend has.
 */
@Component({
  selector: 'admin-plugins',
  standalone: true,
  imports: [TranslateModule, ContentCardComponent, ButtonComponent, AlertComponent, ConfirmModalComponent, DynamicFormComponent, FilteredPaginatedTableComponent],
  templateUrl: './plugins.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PluginsComponent {
  @ViewChild(FilteredPaginatedTableComponent) private table?: FilteredPaginatedTableComponent<PluginInfo>;

  installFields: FormField[] = [];
  installForm: FormGroup = new FormGroup({});
  columns: TableColumn<PluginInfo>[] = [];
  installing = false;
  pendingDeletion: PluginInfo | null = null;
  deletingId = '';
  deleteError = '';
  deleteSuccess = '';
  deleteUncertain = false;
  listError = '';
  installError = '';
  successMessage = '';
  uncertain = false;

  constructor(
    private api: PluginManagementService,
    private translate: TranslateService,
    private destroyRef: DestroyRef,
    private cdr: ChangeDetectorRef
  ) {
    this.resetInstallForm();
    this.columns = [
      { header: 'ADMIN_PLUGINS._name', getValue: (item: PluginInfo) => item.name, sortKey: 'name', cellClass: 'break-words', dataCy: 'adminPluginRow' },
      {
        header: 'ADMIN_PLUGINS._type', type: 'badge', width: 'w-[150px]', hideOnMobile: true, sortKey: 'type',
        getValue: (item: PluginInfo) => this.translate.instant(item.type === 'service' ? 'ADMIN_PLUGINS._service' : 'ADMIN_PLUGINS._resource')
      },
      { header: 'ADMIN_PLUGINS._version', getValue: (item: PluginInfo) => item.version, width: 'w-[120px]', sortKey: 'version' },
      { header: 'ADMIN_PLUGINS._author', getValue: (item: PluginInfo) => item.author || '-', sortKey: 'author', hideOnMobile: true },
      { header: 'ADMIN_PLUGINS._category', getValue: (item: PluginInfo) => item.categoryId || '-', cellClass: 'break-all', hideOnMobile: true },
      {
        header: 'ADMIN_PLUGINS._actions', type: 'actions', width: 'w-[80px]',
        actions: [{
          icon: faTrash, tooltip: 'ADMIN_PLUGINS._delete', dataCy: 'adminDeletePlugin', buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white',
          showIf: () => this.canModify, onClick: (plugin: PluginInfo) => this.requestDelete(plugin)
        }]
      }
    ];
  }

  get busy(): boolean {
    return this.installing || !!this.deletingId;
  }

  get canModify(): boolean {
    return !this.busy;
  }

  get packageFile(): File | null {
    return this.installForm.get(PACKAGE_CONTROL)?.value?.file ?? null;
  }

  get canInstall(): boolean {
    return this.canModify && this.installForm.valid && !!this.packageFile && !this.pendingDeletion;
  }

  /** The page of the table: the backend lists every plugin, so the page is cut here, in the order that the table asks for. */
  fetchPlugins = async (params: PageRequest): Promise<PageResult<PluginInfo>> => {
    try {
      const all = [...(await firstValueFrom(this.api.listPlugins()))];
      this.listError = '';
      const key = (params.orderBy ?? 'name') as keyof PluginInfo;
      const direction = params.orderDirection === 'desc' ? -1 : 1;
      all.sort((a, b) => direction * String(a[key] ?? '').localeCompare(String(b[key] ?? ''), undefined, { numeric: true, sensitivity: 'base' }));
      return { items: all.slice(params.offset, params.offset + params.limit), total: all.length };
    } catch (error) {
      this.listError = this.errorMessage('ADMIN_PLUGINS._list_error', error);
      return { items: [], total: 0 };
    } finally {
      this.cdr.markForCheck();
    }
  };

  requestDelete(plugin: PluginInfo): void {
    if (!this.canModify) return;
    this.pendingDeletion = plugin;
    this.deleteError = '';
    this.deleteSuccess = '';
    this.deleteUncertain = false;
    this.successMessage = '';
    this.cdr.markForCheck();
  }

  onDeleteResolved(confirmed: boolean): void {
    if (confirmed) {
      this.confirmDelete();
    } else {
      this.pendingDeletion = null;
      this.cdr.markForCheck();
    }
  }

  confirmDelete(): void {
    if (!this.canModify || !this.pendingDeletion) return;
    const plugin = this.pendingDeletion;
    this.pendingDeletion = null;
    this.deletingId = plugin.id;
    this.cdr.markForCheck();
    this.api.deletePlugin(plugin.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { this.deletingId = ''; this.cdr.markForCheck(); })
    ).subscribe({
      next: () => {
        this.deleteSuccess = this.translate.instant('ADMIN_PLUGINS._delete_success', { name: plugin.name });
        this.table?.refresh();
      },
      error: error => {
        this.deleteError = this.errorMessage('ADMIN_PLUGINS.' + (DELETE_ERRORS[error.status] || '_delete_error'), error);
        this.deleteUncertain = !error.status || error.status === 408 || error.status >= 500;
        if (error.status === 404 || this.deleteUncertain) this.table?.refresh();
      }
    });
  }

  install(): void {
    const file = this.packageFile;
    if (!this.canInstall || !file) return;
    this.installing = true;
    this.deleteError = '';
    this.deleteSuccess = '';
    this.deleteUncertain = false;
    this.installError = '';
    this.successMessage = '';
    this.uncertain = false;
    this.cdr.markForCheck();
    this.api.installPlugin(file).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { this.installing = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: response => {
        this.successMessage = this.translate.instant('ADMIN_PLUGINS._success', {
          name: response.body?.name || file.name,
          version: response.body?.version || ''
        });
        this.resetInstallForm();
        this.table?.refresh(true);
      },
      error: error => {
        this.installError = this.errorMessage('ADMIN_PLUGINS.' + (INSTALL_ERRORS[error.status] || '_install_error'), error);
        this.uncertain = !error.status || error.status === 408 || error.status >= 500;
        if (this.uncertain) this.table?.refresh();
      }
    });
  }

  /** A new form for the package: the field starts empty again, which is how the file that was installed is let go. */
  private resetInstallForm(): void {
    const field: AttachmentFormField = {
      type: 'attachment', name: PACKAGE_CONTROL, label: 'ADMIN_PLUGINS._package', hint: 'ADMIN_PLUGINS._package_hint', required: true,
      deferUpload: true, accept: '.zip,application/zip', maxFileSize: environment.MAX_FILE_SIZE, dataCy: 'adminPluginPackage'
    };
    this.installFields = [field];
    this.installForm = buildFormGroup(this.installFields);
  }

  /** What went wrong, and the reason when the proxy gave one, on its own line. */
  private errorMessage(fallbackKey: string, error: unknown): string {
    const fallback = this.translate.instant(fallbackKey);
    const reason = (error as { error?: { error?: unknown } })?.error?.error;
    return typeof reason === 'string' && reason.trim() ? `${fallback}\n${reason.trim()}` : fallback;
  }
}
