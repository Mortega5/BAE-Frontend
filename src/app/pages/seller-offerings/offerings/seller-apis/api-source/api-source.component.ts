import { Component, Input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { reveal } from 'src/app/shared/animations/reveal.animation';
import { CharacteristicValueSpecFormComponent } from 'src/app/shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ApiDefinitionFieldsComponent } from '../api-definition-fields/api-definition-fields.component';
import { ApiSourceModel } from './api-source.model';

/** The step of a form that sells an API: how it is had and, for a new one, its operations. What reusing an API shows (the API or
 * the product picked) is given by the form, as the content of this one. Without a `choice` the API is always a new one. */
@Component({
  selector: 'app-api-source',
  standalone: true,
  imports: [TranslateModule, DynamicFormComponent, ApiDefinitionFieldsComponent, CharacteristicValueSpecFormComponent],
  animations: [reveal],
  host: { class: 'flex flex-col gap-5' },
  template: `
    @if (choice) {
    <app-dynamic-form class="block" [fields]="model.sourceFields" [formGroup]="model.sourceForm" />
    }
    @if (choice && model.existing) {
    <div @reveal class="w-full">
      <ng-content />
    </div>
    } @else {
    <div @reveal>
      <app-api-definition-fields [operations]="model.operations" (operationsChange)="model.setOperations($event)" />
    </div>
    }
    @if (credentials && (!model.existing || credentialsOnExisting)) {
    <!-- Under the policies of the operations: the credentials the buyer has to present, kept in the product of the API -->
    <div @reveal class="flex flex-col gap-3" data-cy="apiCredentialsConfiguration">
      <div>
        <h3 class="text-xl font-bold text-content">{{ 'API_ACCESS._credentials_title' | translate }}
          @if (model.credentialsRequired) {
          <span class="text-danger" aria-hidden="true" data-cy="apiCredentialsRequiredMark"> *</span>
          }
        </h3>
        <p class="mt-1 text-sm text-content-muted">{{ 'API_ACCESS._credentials_desc' | translate }}</p>
      </div>
      @if (model.credentialsRequired && !model.credentialsText) {
      <p class="text-xs text-danger" role="alert" data-cy="apiCredentialsRequired">{{ 'API_ACCESS._credentials_required' | translate }}</p>
      }
      <app-characteristic-value-spec-form valueType="credentialsConfiguration" [form]="model.credentialsForm" [configurable]="true"
        [required]="model.credentialsRequired" />
    </div>
    }
  `,
})
export class ApiSourceComponent {
  @Input({ required: true }) model!: ApiSourceModel;
  /** The seller chooses between a new API and one they already have. */
  @Input() choice = true;
  /** Asks for the credentials configuration of the API's product, under its operations. Each form that asks for it keeps it where it belongs: the product of the API, or the API itself. */
  @Input() credentials = false;
  /** The credentials are asked for when the API reused is picked too, for the form whose product is always a new one (the offer's reuses the product, which has its own). */
  @Input() credentialsOnExisting = false;
}
