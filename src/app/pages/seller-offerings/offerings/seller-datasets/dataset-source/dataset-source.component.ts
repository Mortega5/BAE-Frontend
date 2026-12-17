import { ChangeDetectorRef, Component, DoCheck, Input, inject } from '@angular/core';
import { RevealComponent } from 'src/app/shared/animations/reveal.component';
import { CredentialsConfigSectionComponent } from 'src/app/shared/forms/credentials-config/credentials-config-section.component';
import { ClaimRestrictionsComponent } from 'src/app/shared/forms/claim-restrictions/claim-restrictions.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { DatasetFileFormatComponent } from '../dataset-file-panel/dataset-file-panel.component';
import { DatasetSourceModel } from './dataset-source.model';

/** The step of a form that sells a dataset: how it is had, what a new one is made from, and the policy for a custom one. What reusing a dataset
 * shows (the dataset or the product picked) is given by the form, as the content of this one. */
@Component({
    selector: 'app-dataset-source',
    imports: [DynamicFormComponent, DatasetFileFormatComponent, CredentialsConfigSectionComponent, RevealComponent, ClaimRestrictionsComponent],
    host: { class: 'flex flex-col gap-5' },
    template: `
    <app-dynamic-form class="block" [fields]="model.sourceFields" [formGroup]="model.sourceForm" />
    @if (model.existing) {
    <div animate.enter="anim-swap">
      <ng-content />
    </div>
    } @else {
    @if (model.urlSource) {
    <app-dynamic-form animate.enter="anim-swap" class="block" [fields]="model.urlFields" [formGroup]="model.urlForm" />
    } @else {
    <app-dynamic-form animate.enter="anim-swap" class="block" [fields]="model.fileFields" [formGroup]="model.fileForm" />
    }
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <app-dynamic-form class="block" [fields]="model.fields" [formGroup]="model.form" />
      @if (model.urlSource) {
      <app-dynamic-form animate.enter="anim-swap" class="block" [fields]="model.urlFormatFields" [formGroup]="model.urlForm" />
      } @else {
      <app-dataset-file-format animate.enter="anim-swap" class="block" [form]="model.fileForm" />
      }
    </div>
    }
    @if (custom) {
    <app-reveal animate.enter="anim-reveal-in" animate.leave="anim-reveal-out">
      <app-dynamic-form [fields]="model.policyFields" [formGroup]="model.policyForm" />
    </app-reveal>
    }
    @if (credentials && (!model.existing || credentialsOnExisting)) {
    <!-- Under the policy: the credentials the buyer has to present, kept in the product of the dataset -->
    <app-credentials-config-section [model]="model.credentials" dataCy="datasetCredentialsConfiguration" titleKey="DATASETS._credentials_title"
      descKey="DATASETS._credentials_desc" requiredKey="DATASETS._credentials_required" />
    }
    @if (credentials && !model.existing) {
    <app-claim-restrictions [claims]="model.claims" [restrictions]="model.restrictions" (restrictionsChange)="model.setRestrictions($event)" />
    }
  `
})
export class DatasetSourceComponent implements DoCheck {
  private readonly cdr = inject(ChangeDetectorRef);
  private seen = '';

  /** What the view reads of the model changes in the model (the forms it holds, set by the form that owns it): compared on every check of the parent. */
  ngDoCheck(): void {
    const m = this.model;
    if (!m) return;
    const seen = `${m.existing}|${m.urlSource}|${m.credentials.required}|${m.credentials.text}`;
    if (seen !== this.seen) {
      this.seen = seen;
      this.cdr.markForCheck();
    }
  }

  @Input({ required: true }) model!: DatasetSourceModel;
  /** The dataset sold has the seller's policy: the one picked, or the one a new dataset is made with. */
  @Input() custom = false;
  /** Asks for the credentials configuration of the dataset's product, under the policy. */
  @Input() credentials = false;
  /** It is asked for when the dataset reused is picked too, for the form whose product is always a new one (the offer's reuses the product, which has its own). */
  @Input() credentialsOnExisting = false;
}
