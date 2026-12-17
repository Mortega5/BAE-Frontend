import { HttpEventType, HttpResponse } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import { filter, lastValueFrom, map, tap } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { Dataset, DATASET_FORMAT_FIELD, DatasetService, DatasetSource, datasetSourceFieldWithExisting } from 'src/app/services/dataset.service';
import { CredentialsConfigModel } from 'src/app/shared/forms/credentials-config/credentials-config.model';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { environment } from 'src/environments/environment';
import { DATASET_FILE_FIELD, DATASET_URL_FIELD } from '../dataset-file-panel/dataset-file-panel.component';
import { ClaimRestriction, claimsOf, PolicyClaim, restrictionsOf, withoutOrphans, withRestrictions } from 'src/app/shared/forms/claim-restrictions/claim-restrictions';
import { checkDatasetPolicy, DATASET_POLICY_TEMPLATE, JsonObject } from '../dataset-policy';
import { DATASET_SOLD_VISIBILITY_FIELD } from '../dataset-visibility';

/** What a form that sells a dataset asks for it: how the dataset is had (a file, an endpoint, or one the seller already has), what a new one is made
 * from, and the policy the seller writes for a custom one. The forms and the state live here so that every form that sells a dataset has the same
 * ones; `app-dataset-source` shows them. What reusing means (which product or dataset is picked) is the form's own. */
export class DatasetSourceModel {
  /** What the dataset is made from, or the one the seller already has: the last card. A file is only offered when the marketplace has a file service. */
  readonly sourceFields: FormField[];
  readonly sourceForm: FormGroup;
  /** What the seller says about a new dataset: who can read it. Its name comes from the form's, with a suffix. */
  readonly fields: FormField[] = [DATASET_SOLD_VISIBILITY_FIELD];
  readonly form: FormGroup = buildFormGroup(this.fields);
  readonly fileFields: FormField[] = [DATASET_FILE_FIELD];
  readonly fileForm: FormGroup = buildFormGroup(this.fileFields);
  /** The endpoint and its format are two fields of one form: the format is shown beside the visibility, the endpoint under them. */
  readonly urlFields: FormField[] = [DATASET_URL_FIELD];
  readonly urlFormatFields: FormField[] = [DATASET_FORMAT_FIELD];
  readonly urlForm: FormGroup = buildFormGroup([...this.urlFields, ...this.urlFormatFields]);
  /** The seller's access policy for a custom dataset; kept while the same dataset stays chosen. */
  readonly policyForm = new FormGroup({ policy: new FormControl(DATASET_POLICY_TEMPLATE) });
  readonly policyFields: FormField[] = [{
    type: 'odrlPolicy', name: 'policy', label: 'DATASETS._policy_title', help: 'DATASETS._policy_hint', required: true, rows: 12, predefined: true, dataCy: 'datasetPolicy',
    // The marketplace serves an uploaded file, so its own PAP installs the policy, whatever contract management the organisation has
    local: () => this.fileSource,
    // The policy is judged by `checkDatasetPolicy` and, when the proxy refuses it (422), by the server: the field shows both in its foot
    externalError: () => this.policyError(true) ?? (this.policyServerError || undefined),
  }];
  /** The proxy's message when it refuses the policy (422), shown next to the editor */
  policyServerError = '';

  /** The credentials configuration of the dataset's product, under the file or the endpoint: optional, and mandatory when the dataset is served
   * from an endpoint, which the buyers reach with credentials. A file is the marketplace's own, so it has none to ask for. */
  readonly credentials = new CredentialsConfigModel(() => this.credentialsEnabled && this.urlSource && !this.existing);

  /** `existingHint` says what reusing a dataset does in the form that uses this. `credentialsEnabled` is whether the form asks for the credentials
   * configuration (the ones with the data space on do). */
  constructor(existingHint: string, readonly credentialsEnabled = false) {
    this.sourceFields = [datasetSourceFieldWithExisting(this.filesEnabled, existingHint)];
    this.sourceForm = buildFormGroup(this.sourceFields);
    this.credentials.form.controls.value.valueChanges.subscribe(() => this.dropOrphanRestrictions());
  }

  /** The claims of the credentials configuration that the policy can restrict by. */
  get claims(): PolicyClaim[] {
    return claimsOf(this.credentials.object);
  }

  /** The conditions on claims of a dataset that has the policy the system makes: it has no text to write them in, so they are kept here. */
  private conditions: ClaimRestriction[] = [];

  /** The conditions on claims that the policy has now: the ones in the text of the seller's policy, or the ones for the policy the system makes. */
  get restrictions(): ClaimRestriction[] {
    return this.newIsCustom ? restrictionsOf(checkDatasetPolicy(this.policyForm.value.policy).policy) : this.conditions;
  }

  /** Writes the conditions on claims into the policy the seller is editing, which is not written while it is not a policy yet. */
  setRestrictions(restrictions: ClaimRestriction[]): void {
    if (!this.newIsCustom) {
      this.conditions = restrictions;
      return;
    }
    const policy = checkDatasetPolicy(this.policyForm.value.policy).policy;
    if (!policy) return;
    this.policyForm.controls.policy.setValue(JSON.stringify(withRestrictions(policy, restrictions), null, 2));
    this.policyForm.controls.policy.markAsDirty();
  }

  /** A condition on a claim goes when its credentials configuration no longer has the claim, which is also when the configuration is taken away.
   * A configuration that is being typed (not JSON yet) leaves them alone. */
  private dropOrphanRestrictions(): void {
    if (this.credentials.text !== '' && !this.credentials.object) return;
    const current = this.restrictions;
    const kept = withoutOrphans(current, this.claims);
    if (kept.length !== current.length) this.setRestrictions(kept);
  }

  get filesEnabled(): boolean {
    return !!environment.DATASET_FILES_ENABLED;
  }
  get source(): DatasetSource {
    return this.sourceForm.value.source;
  }
  get urlSource(): boolean {
    return this.source === 'url';
  }
  get fileSource(): boolean {
    return this.source === 'file';
  }
  /** The seller reuses a dataset they already have, instead of making one. */
  get existing(): boolean {
    return this.source === 'existing';
  }

  /** A new dataset asks for the seller's own policy. */
  get newIsCustom(): boolean {
    return !this.existing && this.form.value.visibility === 'custom';
  }
  /** What a new dataset needs: its visibility and the endpoint or the file. */
  get newValid(): boolean {
    return this.form.valid && (this.urlSource ? this.urlForm.valid : this.fileForm.valid) && this.credentials.valid;
  }

  /** First problem with the policy draft, when the dataset sold has the seller's policy (`custom`). */
  policyError(custom: boolean): string | undefined {
    return custom ? checkDatasetPolicy(this.policyForm.value.policy).error : undefined;
  }
  /** The policy the seller wrote, when the dataset sold has it (`custom`); otherwise the one that grants reading it, when there are conditions on
   * claims to add to it, and none when there are not (the system makes it). */
  policy(custom: boolean): JsonObject | undefined {
    if (custom) return checkDatasetPolicy(this.policyForm.value.policy).policy;
    return this.conditions.length > 0 ? withRestrictions(JSON.parse(DATASET_POLICY_TEMPLATE), this.conditions) : undefined;
  }
  /** The draft is only worth keeping for the dataset it was written for. */
  resetPolicy(): void {
    this.policyForm.reset({ policy: DATASET_POLICY_TEMPLATE });
    this.conditions = [];
  }

  /** Makes the dataset the seller described, named after what is sold, and tells the progress of its file (a percentage, then null) while it is
   * uploaded. */
  async create(datasetService: DatasetService, name: string, onProgress: (percent: number | null) => void = () => {}): Promise<Dataset> {
    const { visibility } = this.form.value;
    const url = this.urlSource ? (this.urlForm.value.url ?? '').trim() : undefined;
    const file: File | undefined = this.fileSource ? this.fileForm.value.file.file : undefined;
    try {
      return await lastValueFrom(datasetService.create({ name, visibility, ...(url ? { url, format: this.urlForm.value.format } : {}) }, file).pipe(
        tap(event => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            onProgress(Math.round((100 * event.loaded) / event.total));
          }
        }),
        filter((event): event is HttpResponse<Dataset> => event.type === HttpEventType.Response),
        map(event => event.body as Dataset),
      ));
    } finally {
      onProgress(null);
    }
  }
}
