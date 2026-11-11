import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { SOFTWARE_CONFIG_COLUMNS, SOFTWARE_CONFIG_FIELDS } from 'src/app/models/formFields/software-resource-fields';
import { buildFormGroup } from '../dynamic-form/build-form-group.util';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';
import { SchemaFormGroup } from '../../json-schema/schema-form-group';
import { SchemaChoice } from '../../json-schema/schema-version';
import { PackageDeploymentComponent } from '../package-deployment/package-deployment';

/** What the resource specification of a software asks for, in one step: its package deployment (required) and, in a closed
 * accordion, the optional configuration. It is what the resource form shows in two steps. */
/** The form of the optional configuration, built by whoever shows this step: the step is destroyed when it is left, and what was typed stays
 * in the form. Built here when none is given. */
export const buildSoftwareConfigForm = (): FormGroup => buildFormGroup(SOFTWARE_CONFIG_FIELDS);

@Component({
  selector: 'app-software-package-config',
  standalone: true,
  imports: [TranslateModule, PackageDeploymentComponent, DynamicFormComponent],
  template: `
    <div class="flex flex-col gap-5">
      <app-package-deployment [initialValue]="deploymentInitialValue" [schemaLocation]="schemaLocation"
        (formReady)="onDeploymentFormReady($event)" (readOnly)="readOnly.emit($event)" />
      @if (configFields.length) {
        <div class="w-full border border-line rounded-lg bg-surface">
          <h3>
            <button type="button" (click)="advancedConfigOpen = !advancedConfigOpen" data-cy="softwareAdvancedConfig"
              class="flex items-center justify-between w-full p-5 font-medium rtl:text-right text-content-muted gap-3"
              [attr.aria-expanded]="advancedConfigOpen" aria-controls="software-advanced-config-body">
              <span class="text-primary-100 dark:text-primary-50">{{ 'CREATE_RES_SPEC._advanced_config' | translate }}</span>
              <svg class="w-4 h-4 text-primary-100 dark:text-primary-50 transition-transform duration-500 ease-out"
                [style.transform]="advancedConfigOpen ? 'rotateX(180deg)' : 'rotateX(0deg)'" aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24">
                <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m19 9-7 7-7-7" />
              </svg>
            </button>
          </h3>
          <div id="software-advanced-config-body" class="grid transition-[grid-template-rows] duration-300 ease-out"
            [style.grid-template-rows]="advancedConfigOpen ? '1fr' : '0fr'">
            <div class="overflow-hidden">
              <div class="p-5 pt-0">
                <app-dynamic-form class="w-full block" [fields]="configFields" [formGroup]="configForm" [columns]="configColumns" />
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class SoftwarePackageConfigComponent {
  /** The deployment to start from, shaped like the form's own value. It keeps what was typed when the step is left and opened again. */
  @Input() deploymentInitialValue?: any;
  /** The `@schemaLocation` the existing deployment was stored with. */
  @Input() schemaLocation?: string;
  /** The form of the configuration, kept by the host so that it survives leaving the step. */
  @Input() configForm: FormGroup = buildSoftwareConfigForm();
  /** Both forms, once the deployment one exists. */
  @Output() formsReady = new EventEmitter<{ deployment: SchemaFormGroup; configuration: FormGroup }>();

  /** The stored deployment cannot be edited and has to be kept as it is. */
  @Output() readOnly = new EventEmitter<SchemaChoice>();

  readonly configFields: FormField[] = SOFTWARE_CONFIG_FIELDS;
  readonly configColumns = SOFTWARE_CONFIG_COLUMNS;
  advancedConfigOpen = false;

  onDeploymentFormReady(deployment: SchemaFormGroup): void {
    this.formsReady.emit({ deployment, configuration: this.configForm });
  }
}
