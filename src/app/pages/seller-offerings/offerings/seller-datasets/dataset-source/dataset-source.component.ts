import { Component, Input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { reveal } from 'src/app/shared/animations/reveal.animation';
import { CredentialsConfigSectionComponent } from 'src/app/shared/forms/credentials-config/credentials-config-section.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { DatasetFileFormatComponent } from '../dataset-file-panel/dataset-file-panel.component';
import { DatasetSourceModel } from './dataset-source.model';

/** The step of a form that sells a dataset: how it is had, what a new one is made from, and the policy for a custom one. What reusing a dataset
 * shows (the dataset or the product picked) is given by the form, as the content of this one. */
@Component({
  selector: 'app-dataset-source',
  standalone: true,
  imports: [TranslateModule, DynamicFormComponent, DatasetFileFormatComponent, CredentialsConfigSectionComponent],
  animations: [reveal],
  host: { class: 'flex flex-col gap-5' },
  template: `
    <app-dynamic-form class="block" [fields]="model.sourceFields" [formGroup]="model.sourceForm" />
    @if (model.existing) {
    <div @reveal>
      <ng-content />
    </div>
    } @else {
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <app-dynamic-form class="block" [fields]="model.fields" [formGroup]="model.form" />
      @if (model.urlSource) {
      <app-dynamic-form @reveal class="block" [fields]="model.urlFormatFields" [formGroup]="model.urlForm" />
      } @else {
      <app-dataset-file-format class="block" [form]="model.fileForm" />
      }
    </div>
    @if (model.urlSource) {
    <app-dynamic-form @reveal class="block" [fields]="model.urlFields" [formGroup]="model.urlForm" />
    } @else {
    <app-dynamic-form @reveal class="block" [fields]="model.fileFields" [formGroup]="model.fileForm" />
    }
    }
    @if (credentials && (!model.existing || credentialsOnExisting)) {
    <!-- Under the file or the endpoint: the credentials the buyer has to present, kept in the product of the dataset -->
    <app-credentials-config-section [model]="model.credentials" dataCy="datasetCredentialsConfiguration" titleKey="DATASETS._credentials_title"
      descKey="DATASETS._credentials_desc" requiredKey="DATASETS._credentials_required" />
    }
    @if (custom) {
    <div @reveal>
      <app-dynamic-form [fields]="model.policyFields" [formGroup]="model.policyForm" />
      @if (policyError || model.policyServerError) {
      <p data-cy="datasetPolicyError" class="text-sm text-danger mt-1">{{ policyError ? (policyError | translate) : model.policyServerError }}</p>
      }
    </div>
    }
  `,
})
export class DatasetSourceComponent {
  @Input({ required: true }) model!: DatasetSourceModel;
  /** The dataset sold has the seller's policy: the one picked, or the one a new dataset is made with. */
  @Input() custom = false;
  /** Asks for the credentials configuration of the dataset's product, under the file or the endpoint. */
  @Input() credentials = false;
  /** It is asked for when the dataset reused is picked too, for the form whose product is always a new one (the offer's reuses the product, which has its own). */
  @Input() credentialsOnExisting = false;

  get policyError(): string | undefined {
    return this.model.policyError(this.custom);
  }
}
