import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { swap } from 'src/app/shared/animations/swap.animation';
import { CredentialsConfigSectionComponent } from 'src/app/shared/forms/credentials-config/credentials-config-section.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ApiDefinitionFieldsComponent } from '../api-definition-fields/api-definition-fields.component';
import { ApiSourceModel } from './api-source.model';

/** The step of a form that sells an API: how it is had and, for a new one, its operations. What reusing an API shows (the API or
 * the product picked) is given by the form, as the content of this one. Without a `choice` the API is always a new one. */
@Component({
    selector: 'app-api-source',
    imports: [DynamicFormComponent, ApiDefinitionFieldsComponent, CredentialsConfigSectionComponent],
    animations: [swap],
    host: { class: 'flex flex-col gap-5' },
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    @if (choice) {
    <app-dynamic-form class="block" [fields]="model.sourceFields" [formGroup]="model.sourceForm" />
    }
    @if (choice && model.existing) {
    <div @swap class="w-full">
      <ng-content />
    </div>
    } @else {
    <div @swap>
      <app-api-definition-fields [operations]="model.operations" (operationsChange)="model.setOperations($event)" />
    </div>
    }
    @if (credentials && (!model.existing || credentialsOnExisting)) {
    <!-- Under the policies of the operations: the credentials the buyer has to present, kept in the product of the API -->
    <app-credentials-config-section [model]="model.credentials" dataCy="apiCredentialsConfiguration" titleKey="API_ACCESS._credentials_title"
      descKey="API_ACCESS._credentials_desc" requiredKey="API_ACCESS._credentials_required" />
    }
  `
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
