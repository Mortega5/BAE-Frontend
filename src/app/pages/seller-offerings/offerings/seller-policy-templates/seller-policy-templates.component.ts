import { Component, inject } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { TemplateActionsComponent } from 'src/app/shared/template-section/template-actions.component';
import { TemplateDockComponent } from 'src/app/shared/template-section/template-dock.component';
import { TemplateListPage } from 'src/app/shared/template-section/template-list.base';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { PolicyTemplateDetailComponent } from './policy-template-detail.component';

/**
 * The predefined ODRL policies of the organisation: policies kept to be used again wherever a policy is asked for. Using one COPIES it, and
 * nothing links what was filled to the policy afterwards. Making and editing one is a page of its own (`policy-template-form`). What every
 * list of templates does is in `TemplateListPage`; the proxy pages and sorts it (by name and date) and searches it by name.
 */
@Component({
  selector: 'seller-policy-templates',
  standalone: true,
  imports: [TranslateModule, ContentCardComponent, ButtonComponent, FilteredPaginatedTableComponent, TemplateActionsComponent, TemplateDockComponent, PolicyTemplateDetailComponent],
  templateUrl: './seller-policy-templates.component.html',
})
export class SellerPolicyTemplatesComponent extends TemplateListPage<PolicyTemplate> {
  private readonly translate = inject(TranslateService);

  readonly service = inject(PolicyTemplateService);
  readonly textKey = 'POLICY_TEMPLATES';
  readonly editPath = (id: string): string => SellerOfferingsPaths.policyTemplates.edit(id);

  /** The search by name: what is typed goes to the proxy as `q`. */
  override readonly filters: FormField[] = [
    { type: 'string', name: 'q', label: 'POLICY_TEMPLATES._search_placeholder', placeholder: 'POLICY_TEMPLATES._search_placeholder', dataCy: 'policyTemplateSearch' },
  ];

  readonly columns: TableColumn<PolicyTemplate>[] = [
    this.nameColumn(),
    {
      header: 'POLICY_TEMPLATES._applies_to',
      hideOnMobile: true,
      width: 'w-[260px]',
      getValue: (template) => this.usesOf(template),
    },
    this.descriptionColumn(),
    this.updatedColumn(),
    this.menuColumn(),
  ];

  protected newPath(): string {
    return SellerOfferingsPaths.policyTemplates.new();
  }

  /** The uses a policy is meant for, as text; none means all of them. */
  private usesOf(template: PolicyTemplate): string {
    if (template.appliesTo.length === 0) return this.translate.instant('POLICY_TEMPLATES._applies_to_all');
    return template.appliesTo.map((use) => this.translate.instant(`POLICY_TEMPLATES._use_${use}`)).join(', ');
  }
}
