import { Component, TemplateRef, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { DockSelectionState } from 'src/app/shared/dock/dock-selection-state';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { CredentialConfigActionsComponent } from './config-dock/credential-config-actions.component';
import { CredentialConfigDockComponent } from './config-dock/credential-config-dock.component';

/**
 * The templates of credential configuration of the organisation. A template is a configuration kept to be used again:
 * choosing one when a product is made COPIES it, and nothing links the product to the template afterwards.
 * Making and editing one is a page of its own (`credential-config-form`).
 *
 * The proxy pages and sorts the list (by name, kind of credential and date). It can also filter it by kind of credential and says
 * which kinds there are (`CredentialConfigService.types`); the page does not offer that filter yet.
 */
@Component({
  selector: 'seller-credential-configs',
  standalone: true,
  imports: [TranslateModule, ContentCardComponent, ButtonComponent, FilteredPaginatedTableComponent, CredentialConfigActionsComponent, CredentialConfigDockComponent],
  templateUrl: './seller-credential-configs.component.html',
})
export class SellerCredentialConfigsComponent {
  @ViewChild('rowMenu', { static: true }) private rowMenu?: TemplateRef<{ $implicit: CredentialConfigTemplate }>;
  @ViewChild(FilteredPaginatedTableComponent) private table?: FilteredPaginatedTableComponent<CredentialConfigTemplate>;

  defaultSort: TableSort = { key: 'name', direction: 'asc' };
  /** The configuration open in the bottom dock. */
  readonly dock = new DockSelectionState();

  readonly columns: TableColumn<CredentialConfigTemplate>[] = [
    {
      header: 'CREDENTIAL_CONFIGS._name',
      type: 'router-link',
      getValue: (template) => template.name,
      getRouterLink: (template) => SellerOfferingsPaths.credentialConfigs.edit(template.id),
      sortKey: 'name',
      cellClass: (template) => (this.hasLongWord(template.name) ? 'break-all' : 'break-words'),
    },
    {
      header: 'CREDENTIAL_CONFIGS._credential_type',
      type: 'badge',
      // A configuration without a type has no badge
      getValue: (template) => template.credentialsType || null,
      sortKey: 'credentialsType',
      truncate: true,
      width: 'w-[240px]',
    },
    {
      header: 'CREDENTIAL_CONFIGS._description',
      hideOnMobile: true,
      getValue: (template) => template.description,
    },
    {
      header: 'OFFERINGS._last_update',
      type: 'date',
      hideOnMobile: true,
      sortKey: 'updatedAt',
      getValue: (template) => template.updatedAt,
      width: 'w-[200px]',
    },
    {
      header: 'OFFERINGS._more_actions',
      type: 'template',
      width: 'w-[56px]',
      getTemplate: () => this.rowMenu,
    },
  ];

  constructor(
    private router: Router,
    private service: CredentialConfigService,
    private notifications: NotificationService,
  ) {}

  fetchTemplates = async (params: PageRequest): Promise<PageResult<CredentialConfigTemplate>> => {
    try {
      return await this.service.listPage(params);
    } catch (error: any) {
      this.notifications.showError('CREDENTIAL_CONFIGS._load_error', { details: this.errorDetail(error) });
      return { items: [], total: 0 };
    }
  };

  goToCreate(): void {
    this.router.navigate([SellerOfferingsPaths.credentialConfigs.new()]);
  }

  /** A configuration was deleted from the menu of its row or from the dock: it leaves the list, so close the dock and reload. */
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
