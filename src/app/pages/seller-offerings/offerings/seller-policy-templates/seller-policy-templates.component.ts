import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { AuthGuard } from 'src/app/guard/auth.guard';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { TemplateActionsComponent, TemplateDuplicator, TemplateSwitcher } from 'src/app/shared/template-section/template-actions.component';
import { TemplateDockComponent } from 'src/app/shared/template-section/template-dock.component';
import { TemplateListPage } from 'src/app/shared/template-section/template-list.base';
import { PolicyTemplateDetailComponent } from './policy-template-detail.component';

/**
 * The predefined ODRL policies, which the contract manager keeps. A seller reads them here and an administrator also makes, changes and
 * removes them (in the section of the administration); a buyer has no page. Everybody who fills a policy field chooses them from it. Using one COPIES it, and nothing links what was filled to the policy
 * afterwards. Making and editing one is a page of its own (`policy-template-form`). What every list of templates does is in `TemplateListPage`;
 * the proxy pages it, but the contract manager has no sort or search, so the table has neither.
 */
@Component({
  selector: 'app-policy-templates',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, ContentCardComponent, ButtonComponent, FilteredPaginatedTableComponent, TemplateActionsComponent, TemplateDockComponent, PolicyTemplateDetailComponent],
  templateUrl: './seller-policy-templates.component.html',
})
export class PolicyTemplatesComponent extends TemplateListPage<PolicyTemplate> {
  readonly service = inject(PolicyTemplateService);
  readonly textKey = 'POLICY_TEMPLATES';
  /** Only an administrator, and only in the administration, makes, copies or changes a policy: the seller's section is to look at them (and the proxy refuses the rest). */
  readonly canWrite = this.platform && inject(AuthGuard).hasAnyRole(['admin']);
  /** A template opens in the pages of the section the user is in; they show it read-only unless the proxy says it can be changed. */
  readonly editPath = (id: string): string => (this.platform ? AdminPaths : SellerOfferingsPaths).policyTemplates.edit(id);

  /** One line for each cell, cut with an ellipsis: a long name or description does not make the row grow. The description gets what the others leave. */
  readonly columns: TableColumn<PolicyTemplate>[] = [
    this.unsorted({ ...this.nameColumn(), width: 'w-[30%]', cellClass: 'truncate' }),
    { ...this.descriptionColumn(), cellClass: 'truncate' },
    this.menuColumn(),
  ];

  /** Making one is the administrator's, in the administration. */
  protected newPath(): string {
    return AdminPaths.policyTemplates.new();
  }

  // Nothing is filtered
  protected override queryOf(): Record<string, unknown> {
    return {};
  }
  protected override fixedFilters(): Record<string, unknown> {
    return {};
  }
  /** Outside the administration nothing can be changed, not even by an administrator: it is shown to be looked at. */
  protected override presentItem(item: PolicyTemplate): PolicyTemplate {
    return this.platform ? item : { ...item, editable: false };
  }
  /** A copy is made like any policy (there is no platform's), and only by an administrator. */
  protected override get duplicator(): TemplateDuplicator | undefined {
    if (!this.canWrite) return undefined;
    return { duplicate: (template, nameOf) => this.service.duplicate(template as PolicyTemplate, nameOf) };
  }
  /** A policy cannot be switched on or off. */
  protected override get switcher(): TemplateSwitcher | undefined {
    return undefined;
  }

  private unsorted(column: TableColumn<PolicyTemplate>): TableColumn<PolicyTemplate> {
    const { sortKey, ...rest } = column;
    return rest;
  }
}
