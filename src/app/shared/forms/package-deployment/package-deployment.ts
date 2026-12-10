
import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Subject, merge } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import type { SoftwareDeploymentDefinition } from '../../../models/software.model';
import { FormField, SelectOption } from '../../../models/formFields/form-field.model';
import { disjointValueChannelsValidator, yamlValidator } from '../../../validators/validators';
import { buildFormGroup } from '../dynamic-form/build-form-group.util';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';

import { AlertComponent } from 'src/app/shared/alert/alert.component';
type DeploymentType = 'helm' | 'docker';

const DEPLOYMENT_TYPE_OPTIONS: SelectOption[] = [
  { value: 'helm', label: 'PACKAGE_DEPLOYMENT._type_helm' },
  { value: 'docker', label: 'PACKAGE_DEPLOYMENT._type_docker' },
];

const TOP_FIELDS: FormField[] = [
  { type: 'select', name: 'type', label: 'PACKAGE_DEPLOYMENT._type', help: { text: 'PACKAGE_DEPLOYMENT._type_help', title: 'PACKAGE_DEPLOYMENT._type_help_title' }, required: true, options: DEPLOYMENT_TYPE_OPTIONS, defaultValue: 'helm', colSpan: 1 },
  { type: 'string', name: 'version', label: 'PACKAGE_DEPLOYMENT._schema_version', placeholder: 'PACKAGE_DEPLOYMENT._ph_schema_version', required: true, colSpan: 1 },
];

/** The provider has two value channels and they sit at opposite ends of the merge: `values` is applied
 * below everything the consumer sets, `enforcedValues` above it. A key belongs to exactly one of them —
 * writing it in both means the default can never take effect. Release identity is deliberately absent:
 * it is chosen per deployment, not per artifact. */
const HELM_FIELDS: FormField[] = [
  { type: 'string', name: 'repository', label: 'PACKAGE_DEPLOYMENT._repository_url', placeholder: 'PACKAGE_DEPLOYMENT._ph_repository_url', required: true },
  { type: 'string', name: 'chart', label: 'PACKAGE_DEPLOYMENT._chart_name', placeholder: 'PACKAGE_DEPLOYMENT._ph_chart_name', required: true, colSpan: 2 },
  { type: 'string', name: 'version', label: 'PACKAGE_DEPLOYMENT._chart_version', placeholder: 'PACKAGE_DEPLOYMENT._ph_chart_version', required: true, colSpan: 2 },
  {
    type: 'code', language: 'yaml', name: 'values',
    label: 'PACKAGE_DEPLOYMENT._default_helm_values',
    help: 'PACKAGE_DEPLOYMENT._default_helm_values_hint',
    placeholder: 'replicaCount: 1', validators: [yamlValidator],
  },
  {
    type: 'code', language: 'yaml', name: 'enforcedValues',
    label: 'PACKAGE_DEPLOYMENT._enforced_helm_values',
    help: 'PACKAGE_DEPLOYMENT._enforced_helm_values_hint',
    placeholder: 'image:\n  tag: 1.16.0', validators: [yamlValidator],
  },
];

const DOCKER_FIELDS: FormField[] = [
  { type: 'string', name: 'image', label: 'PACKAGE_DEPLOYMENT._docker_image', placeholder: 'PACKAGE_DEPLOYMENT._ph_docker_image', required: true, colSpan: 3 },
  { type: 'string', name: 'tag', label: 'PACKAGE_DEPLOYMENT._image_tag', placeholder: 'PACKAGE_DEPLOYMENT._ph_image_tag', defaultValue: 'latest', colSpan: 1 },
  { type: 'code', language: 'yaml', name: 'composeFile', label: 'PACKAGE_DEPLOYMENT._compose_file', placeholder: 'PACKAGE_DEPLOYMENT._ph_compose_file', validators: [yamlValidator] },
  { type: 'textarea', name: 'envFile', label: 'PACKAGE_DEPLOYMENT._env_file', placeholder: 'PACKAGE_DEPLOYMENT._ph_env_file' },
];

@Component({
    selector: 'app-package-deployment',
    templateUrl: './package-deployment.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [AlertComponent, ReactiveFormsModule, TranslatePipe, DynamicFormComponent]
})
export class PackageDeploymentComponent implements OnInit, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);

  /** Existing deployment value to edit, shaped like this component's own form.value (`{type, version, properties}`). */
  @Input() initialValue?: SoftwareDeploymentDefinition;

  @Output() formReady = new EventEmitter<FormGroup>();

  readonly topFields = TOP_FIELDS;
  propertiesFields: FormField[] = HELM_FIELDS;

  form = new FormGroup({
    ...buildFormGroup(TOP_FIELDS).controls,
    properties: buildFormGroup(HELM_FIELDS, [disjointValueChannelsValidator]),
  });

  get propertiesForm(): FormGroup {
    return this.form.get('properties') as FormGroup;
  }

  private destroy$ = new Subject<void>();

  ngOnInit() {
    if (this.initialValue) {
      const type: DeploymentType = this.initialValue.type === 'docker' ? 'docker' : 'helm';
      if (this.initialValue.type === 'helm') {
        // The broker round-trips a single YAML string as a one-element array; both channels need unwrapping.
        const helmProps = this.initialValue.properties;
        if (Array.isArray(helmProps.values)) helmProps.values = helmProps.values[0];
        if (Array.isArray(helmProps.enforcedValues)) helmProps.enforcedValues = helmProps.enforcedValues[0];
      }
      this.propertiesFields = type === 'docker' ? DOCKER_FIELDS : HELM_FIELDS;
      this.form.setControl('properties', this.buildPropertiesGroup());
      this.form.patchValue(this.initialValue);
    }

    this.form.get('type')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(type => this.onTypeChange(type as DeploymentType));

    // The form is also driven by whoever holds it (formReady): its errors and the fields that follow the type are drawn from it
    merge(this.form.valueChanges, this.form.statusChanges)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.cdr.markForCheck());
    this.formReady.emit(this.form);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private onTypeChange(type: DeploymentType) {
    this.propertiesFields = type === 'docker' ? DOCKER_FIELDS : HELM_FIELDS;
    this.form.setControl('properties', this.buildPropertiesGroup());
  }

  /** Only the helm branch has two value channels, so only it carries the cross-field check. */
  private buildPropertiesGroup(): FormGroup {
    const isHelm = this.propertiesFields === HELM_FIELDS;
    return buildFormGroup(this.propertiesFields, isHelm ? [disjointValueChannelsValidator] : []);
  }

  get shadowedKeys(): string[] {
    return this.propertiesForm.errors?.['shadowedKeys'] ?? [];
  }
}
