import { Component, inject } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { TemplateActionsComponent } from 'src/app/shared/template-section/template-actions.component';
import { TemplateDockComponent } from 'src/app/shared/template-section/template-dock.component';
import { TemplateListPage } from 'src/app/shared/template-section/template-list.base';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { CredentialConfigDetailComponent } from './config-dock/credential-config-detail.component';

/**
 * The templates of credential configuration of the organisation. A template is a configuration kept to be used again:
 * choosing one when a product is made COPIES it, and nothing links the product to the template afterwards.
 * Making and editing one is a page of its own (`credential-config-form`). What every list of templates does is in `TemplateListPage`.
 *
 * The proxy pages and sorts the list (by name, kind of credential and date). It can also filter it by kind of credential and says
 * which kinds there are (`CredentialConfigService.types`); the page does not offer that filter yet.
 */
@Component({
  selector: 'seller-credential-configs',
  standalone: true,
  imports: [TranslateModule, ContentCardComponent, ButtonComponent, FilteredPaginatedTableComponent, TemplateActionsComponent, TemplateDockComponent, CredentialConfigDetailComponent],
  templateUrl: './seller-credential-configs.component.html',
})
export class SellerCredentialConfigsComponent extends TemplateListPage<CredentialConfigTemplate> {
  readonly service = inject(CredentialConfigService);
  readonly textKey = 'CREDENTIAL_CONFIGS';
  readonly editPath = (id: string): string => SellerOfferingsPaths.credentialConfigs.edit(id);

  readonly columns: TableColumn<CredentialConfigTemplate>[] = [
    this.nameColumn(),
    {
      header: 'CREDENTIAL_CONFIGS._credential_type',
      type: 'badge',
      // A configuration without a type has no badge
      getValue: (template) => template.credentialsType || null,
      sortKey: 'credentialsType',
      truncate: true,
      width: 'w-[240px]',
    },
    this.descriptionColumn(),
    this.updatedColumn(),
    this.menuColumn(),
  ];

  protected newPath(): string {
    return SellerOfferingsPaths.credentialConfigs.new();
  }
}
