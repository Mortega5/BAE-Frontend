import { ChangeDetectorRef, Component, forwardRef, Input, ChangeDetectionStrategy, inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, NG_VALUE_ACCESSOR, ReactiveFormsModule, Validators } from "@angular/forms";
import { faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from "@ngx-translate/core";
import { FormField } from 'src/app/models/formFields/form-field.model';
import { FormChangeState } from 'src/app/models/interfaces';
import { TableColumn } from 'src/app/models/table-column.model';
import { UsageSpecification } from 'src/app/services/usage-service.service';
import { EventMessageService } from "src/app/services/event-message.service";
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { noWhitespaceValidator, uniqueValueValidatorFactory } from 'src/app/validators/validators';
import { v4 as uuidv4 } from 'uuid';

/** A metric of a usage specification: the fields the form edits, and whatever else the API keeps in it (a metric is saved as it came). */
export interface UsageMetric {
  /** Local id of the form, never sent. */
  id?: string;
  name?: string;
  description?: string | null;
  valueType?: string;
  [field: string]: unknown;
}

@Component({
    selector: 'usage-spec-metrics',
    imports: [TranslatePipe, ReactiveFormsModule, ButtonComponent, DynamicFormComponent, TableInputComponent],
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UsageSpecMetricsComponent),
            multi: true
        }
    ],
    templateUrl: './usage-spec-metrics.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './usage-spec-metrics.component.css'
})
export class UsageSpecMetricsComponent implements OnInit {
  private eventMessage = inject(EventMessageService);
  private cdr = inject(ChangeDetectorRef);


  @Input() formType!: string;
  @Input() data?: UsageSpecification;

  metrics: UsageMetric[] = [];
  showCreateMetric = false;

  private originalValue: UsageMetric[] = [];
  private isEditMode = false;

  onChange: (value: UsageMetric[]) => void = () => { };
  onTouched: () => void = () => { };

  //CHARS INFO
  metricsForm = new FormGroup({
    name: new FormControl('', [
      Validators.required, Validators.maxLength(100), noWhitespaceValidator,
      uniqueValueValidatorFactory(() => this.metrics.map(metric => metric.name!))
    ]),
    description: new FormControl('')
  });

  metricFields: FormField[] = [
    { type: 'string', name: 'name', label: 'USAGE_SPECS._name', required: true, maxLength: 100, placeholder: 'USAGE_SPECS._metric_name_placeholder', dataCy: 'metricName',
      errorMessages: { nonUniqueName: 'USAGE_SPECS._metric_name_unique' } },
    { type: 'textarea', name: 'description', label: 'USAGE_SPECS._description', placeholder: 'USAGE_SPECS._metric_description_placeholder', dataCy: 'metricDescription' },
  ];

  metricColumns: TableColumn<UsageMetric>[] = [
    {
      header: 'USAGE_SPECS._name',
      getValue: (metric: UsageMetric) => metric.name,
      cellClass: (metric: UsageMetric) => this.hasLongWord(metric.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'USAGE_SPECS._description',
      hideOnMobile: true,
      getValue: (metric: UsageMetric) => metric.description || '-',
      cellClass: (metric: UsageMetric) => this.hasLongWord(metric.description, 20) ? 'break-all' : 'break-words',
    },
    {
      type: 'actions', header: 'USAGE_SPECS._actions', width: 'w-28',
      actions: [
        {
          icon: faTrash, onClick: (metric: UsageMetric) => this.deleteMetric(metric), dataCy: 'deleteMetric',
          tooltip: 'USAGE_SPECS._delete_metric',
          buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white',
        },
      ],
    },
  ];

  ngOnInit() {
    this.isEditMode = this.formType === 'update';
  }

  deleteMetric(metric: UsageMetric) {
    this.metrics = this.metrics.filter(m => m.id !== metric.id);
    this.metricsForm.controls.name.updateValueAndValidity();
    this.onChange([...this.metrics]);
    const currentValue = [...this.metrics];
    const dirtyFields = this.getDirtyFields(currentValue);
    const changeState: FormChangeState = {
      subformType: 'metrics',
      isDirty: true,
      dirtyFields,
      originalValue: this.originalValue,
      currentValue
    };
    console.log('🚀 Emitting change state:', changeState);
    this.eventMessage.emitSubformChange(changeState);
  }

  saveMetric() {
    this.metricsForm.controls.name.updateValueAndValidity();
    if (!this.metricsForm.valid) {
      this.metricsForm.markAllAsTouched();
      return;
    }
    this.metrics = [...this.metrics, {
      id: uuidv4(),
      name: this.metricsForm.value.name!.trim(),
      description: this.metricsForm.value.description,
      valueType: 'number'
    }];
    this.onChange([...this.metrics]);
    this.cdr.detectChanges();
    this.showCreateMetric = false;
    const currentValue = [...this.metrics];
    const dirtyFields = this.getDirtyFields(currentValue);
    const changeState: FormChangeState = {
      subformType: 'metrics',
      isDirty: true,
      dirtyFields,
      originalValue: this.originalValue,
      currentValue
    };
    console.log('🚀 Emitting change state:', changeState);
    this.eventMessage.emitSubformChange(changeState);
    this.metricsForm.reset();
    // detectChanges() above clears the dirty flag, so closing the form needs its own mark (the component is OnPush)
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: UsageMetric[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  private getDirtyFields(currentValue: UsageMetric[]): string[] {
    const dirtyFields: string[] = [];

    // Comparar arrays de categorías
    if (JSON.stringify(currentValue) !== JSON.stringify(this.originalValue)) {
      dirtyFields.push('creatingMetrics');
    }

    return dirtyFields;
  }

  writeValue(metrics: UsageMetric[] | null): void {
    this.metrics = [...(metrics || [])];
    this.metricsForm.controls.name.updateValueAndValidity();
    // Store original value only in edit mode
    if (this.isEditMode && metrics) {
      this.originalValue = JSON.parse(JSON.stringify(metrics));
    }
    this.cdr.markForCheck();
  }

  hasLongWord(str: string | null | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

}
