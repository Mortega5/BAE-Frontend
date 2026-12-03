import { Component, inject, TemplateRef, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { BadgeComponent } from 'src/app/shared/badge/badge.component';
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
 *
 * It is the page of two routes. In the section of the seller it lists the user's own and the platform's (a label says which are the platform's, which
 * can only be duplicated). In the administration (`data.platform`) it is the page of whoever manages the platform's: only those, the switched-off
 * ones too, with the way to switch them on or off, and what is made, duplicated or edited there is the platform's.
 */
@Component({
  selector: 'seller-policy-templates',
  standalone: true,
  imports: [TranslateModule, BadgeComponent, ContentCardComponent, ButtonComponent, FilteredPaginatedTableComponent, TemplateActionsComponent, TemplateDockComponent, PolicyTemplateDetailComponent],
  templateUrl: './seller-policy-templates.component.html',
})
export class SellerPolicyTemplatesComponent extends TemplateListPage<PolicyTemplate> {
  private readonly translate = inject(TranslateService);

  readonly service = inject(PolicyTemplateService);
  readonly textKey = 'POLICY_TEMPLATES';
  /** The last one changed first, so that what was just made (a copy, say) is at the top and not between others that share the start of its name. */
  override defaultSort: TableSort = { key: 'updatedAt', direction: 'desc' };
  /** The page of the administration that manages the platform's templates (and not the seller's own). */
  readonly platform = inject(ActivatedRoute).snapshot.data['platform'] === true;
  @ViewChild('originCell', { static: true }) private originCell?: TemplateRef<{ $implicit: PolicyTemplate }>;
  readonly editPath = (id: string): string =>
    this.platform ? AdminPaths.policyTemplates.edit(id) : SellerOfferingsPaths.policyTemplates.edit(id);
  protected override duplicator = {
    duplicate: (template: PolicyTemplate, nameOf: (attempt: number) => string) => this.service.duplicate(template, nameOf, this.platform),
  };
  protected override switcher = this.platform ? this.service : undefined;

  /** The search by name (what is typed goes to the proxy as `q`) and, in the seller's list, the switch that adds the platform's to the user's own. */
  override readonly filters: FormField[] = [
    {
      type: 'string', name: 'q', label: 'POLICY_TEMPLATES._search_placeholder', placeholder: 'POLICY_TEMPLATES._search_placeholder',
      colSpan: this.platform ? 1 : 3, dataCy: 'policyTemplateSearch',
    },
    ...(this.platform
      ? []
      : [{ type: 'boolean', name: 'includePlatform', label: 'POLICY_TEMPLATES._show_platform', defaultValue: false, squared: true, colSpan: 1, dataCy: 'policyTemplateIncludePlatform' } as FormField]),
  ];
  readonly filterColumns = this.platform ? 1 : 4;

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
    {
      header: 'POLICY_TEMPLATES._origin',
      type: 'template',
      // Room for two small labels in Spanish, the longest ones ("Desactivada" and "Solo lectura"), on one line
      width: 'w-[210px]',
      getTemplate: () => this.originCell,
    },
    { ...this.descriptionColumn(), cellClass: 'truncate' },
    { ...this.updatedColumn(), width: 'w-[175px]' },
    this.menuColumn(),
  ];

  protected newPath(): string {
    return this.platform ? AdminPaths.policyTemplates.new() : SellerOfferingsPaths.policyTemplates.new();
  }

  /** In the seller's list only the user's own, unless the switch asks for the platform's too (it is not a filter of the proxy: it takes `scope` away), and only what is switched on. */
  protected override queryOf(filters: Record<string, unknown>): Record<string, unknown> {
    const { includePlatform, ...rest } = filters;
    if (this.platform) return rest;
    // What is switched off is seen and switched on in the administration, so here only what is on (the user's own always is, even for an administrator)
    return includePlatform ? { ...rest, enabled: true } : { ...rest, enabled: true, scope: 'own' };
  }

  /**
   * The global policies are managed from the administration only: in the seller's page they are seen and duplicated, never edited or removed,
   * even by an administrator, so that is how they are shown (the proxy would let an administrator change them from anywhere).
   */
  protected override presentItem(template: PolicyTemplate): PolicyTemplate {
    return !this.platform && template.scope === 'platform' ? { ...template, editable: false } : template;
  }

  /** In the administration only the platform's, the switched-off ones included (an administrator is given them). */
  protected override fixedFilters(): Record<string, unknown> {
    return this.platform ? { scope: 'platform' } : {};
  }

  /** The uses a policy is meant for, as text; none means all of them. */
  private usesOf(template: PolicyTemplate): string {
    if (template.appliesTo.length === 0) return this.translate.instant('POLICY_TEMPLATES._applies_to_all');
    return template.appliesTo.map((use) => this.translate.instant(`POLICY_TEMPLATES._use_${use}`)).join(', ');
  }
}
