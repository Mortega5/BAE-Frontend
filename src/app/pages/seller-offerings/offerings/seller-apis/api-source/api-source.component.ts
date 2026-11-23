import { Component, Input } from '@angular/core';
import { reveal } from 'src/app/shared/animations/reveal.animation';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ApiDefinitionFieldsComponent } from '../api-definition-fields/api-definition-fields.component';
import { ApiSourceModel } from './api-source.model';

/** The step of a form that sells an API: how it is had and, for a new one, its endpoint and its operations. What reusing an API shows (the API or
 * the product picked) is given by the form, as the content of this one. Without a `choice` the API is always a new one. */
@Component({
  selector: 'app-api-source',
  standalone: true,
  imports: [DynamicFormComponent, ApiDefinitionFieldsComponent],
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
      <app-api-definition-fields [form]="model.form" [operations]="model.operations" (operationsChange)="model.setOperations($event)" />
    </div>
    }
  `,
})
export class ApiSourceComponent {
  @Input({ required: true }) model!: ApiSourceModel;
  /** The seller chooses between a new API and one they already have. */
  @Input() choice = true;
}
