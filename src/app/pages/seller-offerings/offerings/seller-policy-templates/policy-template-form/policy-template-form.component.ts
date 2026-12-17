import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PolicyPlaceholder, PolicyTemplate, PolicyTemplateForm } from 'src/app/models/policy-template.model';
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
 * the name and the description and the policy, which the same editor as everywhere writes (raw JSON or the visual one).
 * Choosing one when a policy is asked for COPIES it. What every such page does is in `TemplateFormPage`.
 */
@Component({
    selector: 'app-policy-template-form',
    imports: [TranslatePipe, DynamicFormComponent, TemplateFormShellComponent, PlaceholdersEditorComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './policy-template-form.component.html'
})
export class PolicyTemplateFormComponent extends TemplateFormPage<PolicyTemplate, PolicyTemplateForm> {
  protected readonly service = inject(PolicyTemplateService);
  readonly textKey = 'POLICY_TEMPLATES';
  readonly dataCyPrefix = 'policyTemplate';

  readonly fields: FormField[] = [
    ...templateFormFields(this.textKey, this.dataCyPrefix),
    {
      type: 'odrlPolicy', name: 'policy', label: 'POLICY_TEMPLATES._policy', help: 'POLICY_TEMPLATES._policy_hint', required: true, rows: 10,
      dataCy: 'policyTemplatePolicy', validators: [policyObjectValidator], errorMessages: { notObject: 'POLICY_TEMPLATES._json_not_object' },
    },
    { type: 'textarea', name: 'naturalLanguage', label: 'POLICY_TEMPLATES._natural_language', help: 'POLICY_TEMPLATES._natural_language_hint', rows: 4, maxLength: 1000, dataCy: 'policyTemplateNaturalLanguage' },
  ];
  readonly form: FormGroup = this.makeForm();

  /** There is no platform's: every policy is made the same way. */
  protected override createTemplate(body: PolicyTemplateForm): Promise<PolicyTemplate> {
    return this.service.create(body);
  }
  /** A policy is changed only in the administration, and only if the proxy says the user can: the seller's section only shows it. */
  override get isEditable(): boolean {
    return this.platform && super.isEditable;
  }
  /** The contract manager has no switch to turn a policy on or off. */
  override get canSwitch(): boolean {
    return false;
  }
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

  protected contentToForm(template: PolicyTemplate): Record<string, unknown> {
    return { policy: JSON.stringify(template.odrl, null, 2), naturalLanguage: template.naturalLanguage ?? '', placeholders: template.placeholders ?? [] };
  }

  protected contentFromForm(value: Record<string, unknown>): Omit<PolicyTemplateForm, 'name' | 'description'> {
    return {
      odrl: JSON.parse(value['policy'] as string),
      placeholders: (value['placeholders'] as PolicyPlaceholder[] | undefined) ?? [],
      ...(String(value['naturalLanguage'] ?? '').trim() ? { naturalLanguage: String(value['naturalLanguage']).trim() } : {})
    };
  }
}
