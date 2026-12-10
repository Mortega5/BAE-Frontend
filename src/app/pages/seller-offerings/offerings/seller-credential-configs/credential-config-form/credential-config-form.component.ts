import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { CredentialConfigTemplate, CredentialConfigTemplateForm } from 'src/app/models/credential-config.model';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { credentialConfigValidator } from 'src/app/shared/forms/credential-config-fields/credential-config.codec';
import { CredentialConfigFieldsComponent } from 'src/app/shared/forms/credential-config-fields/credential-config-fields.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { TemplateFormShellComponent } from 'src/app/shared/template-section/template-form-shell.component';
import { TemplateFormPage, templateFormFields } from 'src/app/shared/template-section/template-form.base';

/**
 * The form: the name and the description, which the dynamic form draws, and the configuration, a control that keeps it as JSON text and
 * that `app-credential-config-fields` edits, as fields or as the JSON. The proxy asks of it at least a `credentialsType`, which is
 * told in the field and not when it is sent.
 */
const buildForm = (fields: FormField[]): FormGroup => {
  const form = buildFormGroup(fields);
  form.addControl('config', new FormControl('', [Validators.required, credentialConfigValidator]));
  return form;
};

/**
 * Makes or edits a template of credential configuration, as its own page like the other resources (`new` and `:id`, told
 * apart by the `mode` of the route). A template is a configuration kept to be used again: choosing one when a product is
 * made COPIES it, and nothing links the product to the template afterwards. What every such page does is in `TemplateFormPage`.
 */
@Component({
    selector: 'app-credential-config-form',
    imports: [TranslatePipe, CredentialConfigFieldsComponent, DynamicFormComponent, TemplateFormShellComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './credential-config-form.component.html'
})
export class CredentialConfigFormComponent extends TemplateFormPage<CredentialConfigTemplate, CredentialConfigTemplateForm> {
  protected readonly service = inject(CredentialConfigService);
  readonly textKey = 'CREDENTIAL_CONFIGS';
  readonly dataCyPrefix = 'credentialConfig';

  readonly fields: FormField[] = templateFormFields(this.textKey, this.dataCyPrefix);
  readonly form = buildForm(this.fields);
  /** The name goes first, then what kind of credential it is (its fields are the ones of the configuration), then the description. */
  readonly nameFields = this.fields.filter((field) => field.name === 'name');
  readonly descriptionFields = this.fields.filter((field) => field.name !== 'name');

  protected listPath(): string {
    return this.platform ? AdminPaths.credentialConfigs.list() : SellerOfferingsPaths.credentialConfigs.list();
  }

  protected contentToForm(template: CredentialConfigTemplate): Record<string, unknown> {
    return { config: JSON.stringify(template.config, null, 2) };
  }

  protected contentFromForm(value: Record<string, unknown>): Omit<CredentialConfigTemplateForm, 'name' | 'description'> {
    return { config: JSON.parse(value['config'] as string) };
  }
}
