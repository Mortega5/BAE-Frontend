import { ChangeDetectorRef, Component, EventEmitter, forwardRef, Input, Output, ChangeDetectionStrategy, inject, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, NG_VALUE_ACCESSOR, ReactiveFormsModule, Validators } from "@angular/forms";
import { faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from "@ngx-translate/core";
import { FormField } from 'src/app/models/formFields/form-field.model';
import { FormChangeState } from 'src/app/models/interfaces';
import { TableColumn } from 'src/app/models/table-column.model';
import { EventMessageService } from "src/app/services/event-message.service";
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { noWhitespaceValidator, uniqueValueValidatorFactory } from 'src/app/validators/validators';
import { v4 as uuidv4 } from 'uuid';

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
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './usage-spec-metrics.component.css'
})
export class UsageSpecMetricsComponent implements OnInit, OnDestroy {
  private eventMessage = inject(EventMessageService);
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);


  @Input() formType!: string;
  @Input() data: any;
  @Input() partyId: any;
  @Output() formChange = new EventEmitter<FormChangeState>();

  metrics: any[] = [];
  showCreateMetric = false;

  private originalValue: any[] = [];
  private hasBeenModified = false;
  private isEditMode = false;

  onChange: (value: any) => void = () => { };
  onTouched: () => void = () => { };

  //CHARS INFO
  metricsForm = new FormGroup({
    name: new FormControl('', [
      Validators.required, Validators.maxLength(100), noWhitespaceValidator,
      uniqueValueValidatorFactory(() => this.metrics.map(metric => metric.name))
    ]),
    description: new FormControl('')
  });

  metricFields: FormField[] = [
    { type: 'string', name: 'name', label: 'USAGE_SPECS._name', required: true, maxLength: 100, placeholder: 'USAGE_SPECS._metric_name_placeholder', dataCy: 'metricName',
      errorMessages: { nonUniqueName: 'USAGE_SPECS._metric_name_unique' } },
    { type: 'textarea', name: 'description', label: 'USAGE_SPECS._description', placeholder: 'USAGE_SPECS._metric_description_placeholder', dataCy: 'metricDescription' },
  ];

  metricColumns: TableColumn[] = [
    {
      header: 'USAGE_SPECS._name',
      getValue: (metric: any) => metric.name,
      cellClass: (metric: any) => this.hasLongWord(metric.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'USAGE_SPECS._description',
      hideOnMobile: true,
      getValue: (metric: any) => metric.description || '-',
      cellClass: (metric: any) => this.hasLongWord(metric.description, 20) ? 'break-all' : 'break-words',
    },
    {
      type: 'actions', header: 'USAGE_SPECS._actions', width: 'w-28',
      actions: [
        {
          icon: faTrash, onClick: (metric: any) => this.deleteMetric(metric), dataCy: 'deleteMetric',
          tooltip: 'USAGE_SPECS._delete_metric',
          buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white',
        },
      ],
    },
  ];

  async ngOnInit() {
    console.log('📝 Initializing form in', this.formType, 'mode');
    this.isEditMode = this.formType === 'update';
    console.log(this.metrics)
  }

  deleteMetric(metric: any) {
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
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  ngOnDestroy() {
    console.log('🗑️ Destroying Usage Spec Metrics Component');

    // Solo emitir cambios si estamos en modo edición y hay cambios reales
    if (this.isEditMode && this.hasBeenModified) {
      const currentValue = [...this.metrics];
      const dirtyFields = this.getDirtyFields(currentValue);

      if (dirtyFields.length > 0) {
        const changeState: FormChangeState = {
          subformType: 'metrics',
          isDirty: true,
          dirtyFields,
          originalValue: this.originalValue,
          currentValue
        };

        console.log('🚀 Emitting final change state:', changeState);
        this.formChange.emit(changeState);
      } else {
        console.log('📝 No real changes detected, skipping emission');
      }
    } else if (!this.isEditMode) {
      console.log('📝 Not in edit mode, skipping change detection');
    }
  }

  private getDirtyFields(currentValue: any[]): string[] {
    const dirtyFields: string[] = [];

    // Comparar arrays de categorías
    if (JSON.stringify(currentValue) !== JSON.stringify(this.originalValue)) {
      dirtyFields.push('creatingMetrics');
    }

    return dirtyFields;
  }

  writeValue(metrics: any[]): void {
    console.log('📝 Writing value to form:', metrics);
    this.metrics = [...(metrics || [])];
    this.metricsForm.controls.name.updateValueAndValidity();
    // Store original value only in edit mode
    if (this.isEditMode && metrics) {
      this.originalValue = JSON.parse(JSON.stringify(metrics));
      console.log('📝 Original value stored:', this.originalValue);
    }
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

}
