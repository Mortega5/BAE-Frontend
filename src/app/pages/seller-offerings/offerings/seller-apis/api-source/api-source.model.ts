import { FormControl, FormGroup } from '@angular/forms';
import { credentialConfigValidator } from 'src/app/shared/forms/credential-config-fields/credential-config.codec';
import { ApiDefinition, ApiOperation } from 'src/app/models/api-access.model';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { API_GENERAL_FIELDS, apiConnectionForm, apiSourceField } from '../api-fields';
import { hasErrors, operationErrors } from '../api-validation';

/** What a form that sells an API asks for it: how the API is had (a new one, or one the seller already has) and, for a new one, its endpoint and
 * its operations. The forms and the state live here so that every form that makes an API has the same ones; `app-api-source` shows them. What
 * reusing means (which API or product is picked) is the form's own. */
export class ApiSourceModel {
  readonly sourceFields: FormField[];
  readonly sourceForm: FormGroup;
  /** Where a new API is served from and its OpenAPI document: asked in the general information of the form. */
  readonly form: FormGroup = apiConnectionForm();
  readonly generalFields: FormField[] = API_GENERAL_FIELDS;
  operations: ApiOperation[] = [];
  /** The credentials configuration of the API's product, as text (JSON): empty when it has none. Its fields judge it, so it is only as valid as they say. */
  readonly credentialsForm = new FormGroup({ value: new FormControl('', { nonNullable: true }) });

  /** `existingHint` says what reusing an API does in the form that uses this. An API has to say which credentials its buyers present, so
   * `credentialsRequired` makes the credentials configuration mandatory: the forms that ask for it (the ones with the data space on) say so. */
  constructor(existingHint?: string, readonly credentialsRequired = false) {
    // What is written has to be a configuration the proxy accepts, whether or not the fields that edit it are on screen (a step that is never opened has none)
    const credentials = this.credentialsForm.controls.value;
    credentials.addValidators(credentialConfigValidator);
    if (credentialsRequired) {
      credentials.addValidators(control => (String(control.value ?? '').trim() === '' ? { required: true } : null));
    }
    credentials.updateValueAndValidity({ emitEvent: false });
    this.sourceFields = [apiSourceField(existingHint)];
    this.sourceForm = buildFormGroup(this.sourceFields);
  }

  /** The seller reuses an API they already have, instead of making one. */
  get existing(): boolean {
    return this.sourceForm.value.source === 'existing';
  }

  /** The credentials configuration as written, without the blanks around it. */
  get credentialsText(): string {
    return this.credentialsForm.controls.value.value.trim();
  }

  /** The credentials configuration as an object, when it is written and is one; the form does not let it be saved otherwise. */
  get credentialsObject(): Record<string, unknown> | undefined {
    const text = this.credentialsText;
    if (!text) return undefined;
    try {
      const value = JSON.parse(text);
      return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
    } catch {
      return undefined;
    }
  }

  setCredentials(text: string): void {
    this.credentialsForm.controls.value.setValue(text, { emitEvent: false });
    this.credentialsForm.markAsPristine();
  }

  /** What a new API needs: its endpoint and at least one operation, all of them right. */
  get newValid(): boolean {
    return this.form.valid && this.credentialsForm.valid && this.operations.length > 0 && !hasErrors(operationErrors(this.operations));
  }

  setOperations(operations: ApiOperation[]): void {
    this.operations = operations;
    this.form.markAsDirty();
  }

  /** The API the seller described, with the name, the description and the version of what is sold. */
  definition(about: { name: string; description?: string; version: string }): ApiDefinition {
    return { ...about, ...this.connection(), operations: this.operations };
  }

  /** The address of the API and of its OpenAPI document, as typed (the latter only when given). */
  connection(): { url: string; openApiUrl?: string } {
    const openApiUrl = (this.form.value.openApiUrl ?? '').trim();
    return { url: (this.form.value.url ?? '').trim(), ...(openApiUrl && { openApiUrl }) };
  }

  /** Puts a stored API's addresses in the form. */
  patchConnection(definition: ApiDefinition): void {
    this.form.patchValue({ url: definition.url ?? '', openApiUrl: definition.openApiUrl ?? '' }, { emitEvent: false });
  }
}
