import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AbstractControl, FormControl, FormGroup, ValidationErrors } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { POLICY_USES, PolicyPlaceholder, PolicyTemplate, PolicyTemplateForm } from 'src/app/models/policy-template.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { TemplateFormShellComponent } from 'src/app/shared/template-section/template-form-shell.component';
import { TemplateFormPage, templateFormFields } from 'src/app/shared/template-section/template-form.base';
import { PlaceholdersEditorComponent, placeholdersValidator } from './placeholders-editor.component';
import { jsonValidator } from 'src/app/validators/validators';

/** The proxy asks of a policy that it is a JSON object (not a list or a single value); what each use needs of it is checked where it is used. */
const policyObjectValidator = (control: AbstractControl): ValidationErrors | null => {
  const text = control.value;
  if (typeof text !== 'string' || text.trim() === '' || jsonValidator(control)) return null;
  const parsed = JSON.parse(text);
  return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? null : { notObject: true };
};

/**
 * Makes or edits a predefined ODRL policy, as its own page like the other resources (`new` and `:id`, told apart by the `mode` of the route):
 * the name and the description, the uses it is meant for and the policy, which the same editor as everywhere writes (raw JSON or the visual one).
 * Choosing one when a policy is asked for COPIES it. What every such page does is in `TemplateFormPage`.
 */
@Component({
  selector: 'app-policy-template-form',
  standalone: true,
  imports: [TranslateModule, DynamicFormComponent, TemplateFormShellComponent, PlaceholdersEditorComponent],
  templateUrl: './policy-template-form.component.html',
})
export class PolicyTemplateFormComponent extends TemplateFormPage<PolicyTemplate, PolicyTemplateForm> {
  protected readonly service = inject(PolicyTemplateService);
  readonly textKey = 'POLICY_TEMPLATES';
  /** The page of the administration that manages the platform's templates: what is made here is the platform's, and the way back is its list. */
  readonly platform = inject(ActivatedRoute).snapshot.data['platform'] === true;
  readonly dataCyPrefix = 'policyTemplate';

  readonly fields: FormField[] = [
    ...templateFormFields(this.textKey, this.dataCyPrefix),
    {
      type: 'select', name: 'appliesTo', label: 'POLICY_TEMPLATES._applies_to', hint: 'POLICY_TEMPLATES._applies_to_hint', multiple: true, searchable: true, showSearch: false,
      defaultValue: [], placeholder: 'POLICY_TEMPLATES._applies_to_all', dataCy: 'policyTemplateAppliesTo',
      // Each use says what it is for: the names of the data space ones do not
      options: POLICY_USES.map((use) => ({ value: use, label: `POLICY_TEMPLATES._use_${use}`, subtitle: `POLICY_TEMPLATES._use_${use}_desc` })),
    },
    {
      type: 'odrlPolicy', name: 'policy', label: 'POLICY_TEMPLATES._policy', hint: 'POLICY_TEMPLATES._policy_hint', required: true, rows: 10,
      dataCy: 'policyTemplatePolicy', validators: [policyObjectValidator], errorMessages: { notObject: 'POLICY_TEMPLATES._json_not_object' },
    },
  ];
  readonly form: FormGroup = this.makeForm();
  /** What the template had, kept as it is: nothing here writes it yet. */
  private naturalLanguage?: string;

  /** The text of the policy now, from which the placeholders are told. */
  get odrlText(): string {
    return String(this.form.get('policy')?.value ?? '');
  }

  /** The fields, and the list of placeholders: not a field of its own, the editor under the policy keeps it from the tokens in the text. */
  private makeForm(): FormGroup {
    const form = buildFormGroup(this.fields);
    form.addControl('placeholders', new FormControl<PolicyPlaceholder[]>([], placeholdersValidator(() => String(form.get('policy')?.value ?? ''))));
    return form;
  }

  protected listPath(): string {
    return this.platform ? AdminPaths.policyTemplates.list() : SellerOfferingsPaths.policyTemplates.list();
  }

  /** In the administration a template is made as the platform's. */
  protected override createTemplate(body: PolicyTemplateForm): Promise<PolicyTemplate> {
    return this.platform ? this.service.createForPlatform(body) : this.service.create(body);
  }

  /** In the administration, a saved template of the platform has the switch that turns it on or off for everybody. */
  override get canSwitch(): boolean {
    return this.platform && this.isUpdate && !!this.template && !this.loading;
  }

  override get enabled(): boolean {
    return this.template?.enabled !== false;
  }

  /** The switch does not wait for the form to be saved: it is the administrator's, not a field of the template, and it is told at once. */
  override async setEnabled(enabled: boolean): Promise<void> {
    if (!this.template || enabled === this.enabled) return;
    try {
      this.template = await this.service.setEnabled(this.template.id, enabled);
      this.notifications.showSuccess(`POLICY_TEMPLATES._${enabled ? 'enabled' : 'disabled'}_success`);
    } catch (error: any) {
      this.notifications.showError('POLICY_TEMPLATES._switch_error', { details: error?.error?.error || error?.error?.message || error?.message });
    }
  }

  /** A global policy is changed only in the administration: in the seller's page it is shown, not edited, even for an administrator. */
  override get isEditable(): boolean {
    const template = this.template as PolicyTemplate | undefined;
    return template?.editable !== false && (this.platform || template?.scope !== 'platform');
  }

  /** A template of the platform that the user cannot change is shown with its content but not saved: it says so, and how to get one to change. */
  get readOnlyNotice(): boolean {
    return this.isUpdate && !!this.template && !this.isEditable;
  }

  protected contentToForm(template: PolicyTemplate): Record<string, unknown> {
    this.naturalLanguage = template.naturalLanguage;
    return { policy: JSON.stringify(template.odrl, null, 2), placeholders: template.placeholders ?? [], appliesTo: template.appliesTo };
  }

  protected contentFromForm(value: Record<string, any>): Omit<PolicyTemplateForm, 'name' | 'description'> {
    return {
      odrl: JSON.parse(value['policy']),
      placeholders: value['placeholders'] ?? [],
      ...(this.naturalLanguage ? { naturalLanguage: this.naturalLanguage } : {}),
      appliesTo: value['appliesTo'] ?? []
    };
  }
}
