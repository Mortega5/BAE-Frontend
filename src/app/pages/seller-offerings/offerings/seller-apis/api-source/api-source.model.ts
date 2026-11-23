import { FormGroup } from '@angular/forms';
import { ApiDefinition, ApiOperation } from 'src/app/models/api-access.model';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { apiConnectionForm, apiSourceField } from '../api-fields';
import { hasErrors, operationErrors } from '../api-validation';

/** What a form that sells an API asks for it: how the API is had (a new one, or one the seller already has) and, for a new one, its endpoint and
 * its operations. The forms and the state live here so that every form that makes an API has the same ones; `app-api-source` shows them. What
 * reusing means (which API or product is picked) is the form's own. */
export class ApiSourceModel {
  readonly sourceFields: FormField[];
  readonly sourceForm: FormGroup;
  /** Where a new API is served from. */
  readonly form: FormGroup = apiConnectionForm();
  operations: ApiOperation[] = [];

  /** `existingHint` says what reusing an API does in the form that uses this. */
  constructor(existingHint?: string) {
    this.sourceFields = [apiSourceField(existingHint)];
    this.sourceForm = buildFormGroup(this.sourceFields);
  }

  /** The seller reuses an API they already have, instead of making one. */
  get existing(): boolean {
    return this.sourceForm.value.source === 'existing';
  }

  /** What a new API needs: its endpoint and at least one operation, all of them right. */
  get newValid(): boolean {
    return this.form.valid && this.operations.length > 0 && !hasErrors(operationErrors(this.operations));
  }

  setOperations(operations: ApiOperation[]): void {
    this.operations = operations;
    this.form.markAsDirty();
  }

  /** The API the seller described, with the name, the description and the version of what is sold. */
  definition(about: { name: string; description?: string; version: string }): ApiDefinition {
    return { ...about, url: (this.form.value.url ?? '').trim(), operations: this.operations };
  }
}
