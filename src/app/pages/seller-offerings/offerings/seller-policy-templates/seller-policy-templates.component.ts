import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { TemplateActionsComponent } from 'src/app/shared/template-section/template-actions.component';
import { TemplateDockComponent } from 'src/app/shared/template-section/template-dock.component';
import { TemplateOriginComponent } from 'src/app/shared/template-section/template-origin.component';
import { TemplateListPage } from 'src/app/shared/template-section/template-list.base';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { PolicyTemplateDetailComponent } from './policy-template-detail.component';

/**
 * The predefined ODRL policies of the organisation: policies kept to be used again wherever a policy is asked for. Using one COPIES it, and
 * nothing links what was filled to the policy afterwards. Making and editing one is a page of its own (`policy-template-form`). What every
 * list of templates does is in `TemplateListPage`; the proxy pages and sorts it (by name and date) and searches it by name.
 *
 * It is the page of two routes (the seller's and, with `data.platform`, the administration's): see `TemplateListPage`.
 */
@Component({
    selector: 'seller-policy-templates',
    imports: [TranslateModule, TemplateOriginComponent, ContentCardComponent, ButtonComponent, FilteredPaginatedTableComponent, TemplateActionsComponent, TemplateDockComponent, PolicyTemplateDetailComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './seller-policy-templates.component.html'
})
export class SellerPolicyTemplatesComponent extends TemplateListPage<PolicyTemplate> {
  private readonly translate = inject(TranslateService);

  readonly service = inject(PolicyTemplateService);
  readonly textKey = 'POLICY_TEMPLATES';
  readonly editPath = (id: string): string =>
    this.platform ? AdminPaths.policyTemplates.edit(id) : SellerOfferingsPaths.policyTemplates.edit(id);

  override readonly filters = this.searchFilters('policyTemplate');

  /** One line for each cell, cut with an ellipsis: a long name or description does not make the row grow. The description gets what the others leave. */
  readonly columns: TableColumn<PolicyTemplate>[] = [
    { ...this.nameColumn(), width: 'w-[20%]', cellClass: 'truncate' },
    {
      header: 'POLICY_TEMPLATES._applies_to',
      hideOnMobile: true,
      width: 'w-[150px]',
      cellClass: 'truncate',
      getValue: (template) => this.usesOf(template),
    },
    this.originColumn(),
    { ...this.descriptionColumn(), cellClass: 'truncate' },
    { ...this.updatedColumn(), width: 'w-[175px]' },
    this.menuColumn(),
  ];

  protected newPath(): string {
    return this.platform ? AdminPaths.policyTemplates.new() : SellerOfferingsPaths.policyTemplates.new();
  }

  /** The uses a policy is meant for, as text; none means all of them. */
  private usesOf(template: PolicyTemplate): string {
    if (template.appliesTo.length === 0) return this.translate.instant('POLICY_TEMPLATES._applies_to_all');
    return template.appliesTo.map((use) => this.translate.instant(`POLICY_TEMPLATES._use_${use}`)).join(', ');
  }
}
