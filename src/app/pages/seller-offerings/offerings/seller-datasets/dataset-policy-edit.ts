import { FormControl, FormGroup } from '@angular/forms';
import type { ProductSpecificationCharacteristic } from 'src/app/models/tmf/product-catalog';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { Dataset } from 'src/app/services/dataset.service';
import { ClaimRestriction, PolicyClaim, restrictionsOf, withoutOrphans, withRestrictions } from 'src/app/shared/forms/claim-restrictions/claim-restrictions';
import { checkDatasetPolicy, DATASET_POLICY_TEMPLATE, datasetPolicyPath, expectedDatasetPolicy, ownDatasetPolicies, withDatasetPolicy } from './dataset-policy';
import { DATASET_SOLD_VISIBILITY_FIELD } from './dataset-visibility';
import { datasetVisibility } from './dataset-table';

/** What the seller changes of the access policy of a dataset that already has a product: whether it is the one the system makes (`private`, with the
 * conditions on claims the seller adds to it) or their own (`custom`, its text), and what it says. Nothing can be changed while `locked`. */
export class DatasetPolicyEdit {
  /** The same choice the seller made when the dataset was made. */
  readonly visibilityFields: FormField[] = [DATASET_SOLD_VISIBILITY_FIELD];
  readonly visibilityForm = new FormGroup({ visibility: new FormControl('private') });
  readonly form = new FormGroup({ policy: new FormControl('') });
  readonly fields: FormField[];
  /** Whether the product has a policy of its dataset to change. */
  has = false;
  private conditions: ClaimRestriction[] = [];
  private loadedVisibility: 'private' | 'custom' = 'private';
  private loaded = '';

  constructor(private readonly dataset: () => Dataset | undefined, private readonly claims: () => PolicyClaim[], private readonly locked: () => boolean) {
    this.fields = [{
      type: 'odrlPolicy', name: 'policy', label: 'DATASETS._policy_title', help: 'DATASETS._policy_hint', required: true, rows: 12, predefined: true, dataCy: 'datasetPolicy',
      local: () => !!this.dataset()?.fileId,
      externalError: () => this.error,
    }];
    this.visibilityForm.controls.visibility.valueChanges.subscribe(visibility => this.turnInto(visibility === 'custom' ? 'custom' : 'private'));
  }

  get visibility(): 'private' | 'custom' {
    return this.visibilityForm.value.visibility === 'custom' ? 'custom' : 'private';
  }

  /** What the product has: no policy of its dataset, the one the system makes, or the seller's own. */
  get kind(): 'none' | 'simple' | 'custom' {
    return !this.has ? 'none' : this.visibility === 'custom' ? 'custom' : 'simple';
  }

  /** Reads the policy of the dataset out of the characteristics of its product. */
  load(characteristics: ProductSpecificationCharacteristic[], dataset: Dataset): void {
    const own = ownDatasetPolicies(characteristics, dataset);
    this.has = own.length > 0;
    this.loadedVisibility = datasetVisibility(dataset) === 'custom' ? 'custom' : 'private';
    const custom = this.loadedVisibility === 'custom';
    const text = custom ? JSON.stringify(own.length === 1 ? own[0] : own, null, 2) : '';
    this.conditions = custom ? [] : restrictionsOf(own[0]);
    this.visibilityForm.setValue({ visibility: this.loadedVisibility }, { emitEvent: false });
    this.form.setValue({ policy: text });
    this.fields[0].readonly = this.locked();
    this.loaded = this.contentKey;
  }

  /** The seller picks the other kind: the policy the system makes keeps the conditions the own one has, and a new own one starts from what the policy says now. */
  private turnInto(visibility: 'private' | 'custom'): void {
    if (visibility === 'custom') {
      const base = withRestrictions(JSON.parse(DATASET_POLICY_TEMPLATE), this.conditions);
      this.form.setValue({ policy: JSON.stringify(base, null, 2) });
    } else {
      this.conditions = restrictionsOf(checkDatasetPolicy(this.form.value.policy).policy);
    }
  }

  private get contentKey(): string {
    return this.kind === 'custom' ? (this.form.value.policy ?? '') : JSON.stringify(this.conditions);
  }

  get restrictions(): ClaimRestriction[] {
    return this.kind === 'custom' ? restrictionsOf(checkDatasetPolicy(this.form.value.policy).policy) : this.conditions;
  }

  setRestrictions(restrictions: ClaimRestriction[]): void {
    if (this.kind !== 'custom') {
      this.conditions = restrictions;
      return;
    }
    const policy = checkDatasetPolicy(this.form.value.policy).policy;
    if (!policy) return;
    this.form.controls.policy.setValue(JSON.stringify(withRestrictions(policy, restrictions), null, 2));
    this.form.controls.policy.markAsDirty();
  }

  /** A condition goes when the credentials configuration no longer has its claim. */
  dropOrphans(): void {
    const current = this.restrictions;
    const kept = withoutOrphans(current, this.claims());
    if (kept.length !== current.length) this.setRestrictions(kept);
  }

  /** First problem with the own policy the seller is writing; none while it is as it was loaded. */
  get error(): string | undefined {
    return this.kind === 'custom' && this.changed ? checkDatasetPolicy(this.form.value.policy).error : undefined;
  }

  /** Whether the seller picked the other kind of policy. */
  get visibilityChanged(): boolean {
    return this.has && !this.locked() && this.visibility !== this.loadedVisibility;
  }

  get changed(): boolean {
    if (this.locked() || !this.has) return false;
    return this.visibilityChanged || this.contentKey !== this.loaded;
  }

  /** The characteristics with the policy as the seller left it, when it changed. */
  apply(characteristics: ProductSpecificationCharacteristic[]): ProductSpecificationCharacteristic[] {
    const dataset = this.dataset();
    if (!dataset || !this.changed) return characteristics;
    const policy = this.kind === 'custom'
      ? checkDatasetPolicy(this.form.value.policy).policy
      : withRestrictions(expectedDatasetPolicy(datasetPolicyPath(dataset)), this.conditions);
    return policy ? withDatasetPolicy(characteristics, dataset, policy) : characteristics;
  }

  /** What was saved is what the seller sees as loaded. */
  markSaved(): void {
    this.loadedVisibility = this.visibility;
    this.loaded = this.contentKey;
  }
}
