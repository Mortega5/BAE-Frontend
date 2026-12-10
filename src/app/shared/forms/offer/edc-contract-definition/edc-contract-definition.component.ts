import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, ChangeDetectionStrategy, inject } from '@angular/core';
import { RevealComponent } from 'src/app/shared/animations/reveal.component';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { TranslatePipe } from "@ngx-translate/core";
import { Subject } from "rxjs";
import { takeUntil } from 'rxjs/operators';
import type { ProductOffering, StoredProductOfferingTerm } from 'src/app/models/tmf/product-catalog';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { EventMessageService } from "src/app/services/event-message.service";
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { jsonValidator } from "src/app/validators/validators";
import { FormChangeState } from "../../../../models/interfaces";

interface EdcContractDefinition {
  name: 'edc:contractDefinition';
  // A string while editing; the stored term holds the parsed policy object (see StoredProductOfferingTerm).
  accessPolicy: unknown;
  contractPolicy: unknown;
  dspCompatible: boolean
}

@Component({
    selector: 'app-edc-contract-definition-form',
    imports: [
        ReactiveFormsModule,
        TranslatePipe,
        DynamicFormComponent
    , RevealComponent],
    templateUrl: './edc-contract-definition.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './edc-contract-definition.component.css'
})
export class EdcContractDefinitionComponent implements OnInit, OnDestroy {
  private eventMessage = inject(EventMessageService);

  @Input() form!: AbstractControl;
  @Input() formType!: string;
  @Input() data: ProductOffering | null | undefined;
  @Output() formChange = new EventEmitter<FormChangeState>();
  private destroy$ = new Subject<void>();

  constructor() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'UpdateOffer') {
          if (this.isEditMode && this.hasBeenModified && this.originalValue) {
            const currentValue: EdcContractDefinition = {
              name: 'edc:contractDefinition',
              accessPolicy: this.accessControl?.value || '',
              contractPolicy: this.contractControl?.value || '',
              dspCompatible: this.dspCompatible,
            };

            const dirtyFields = this.getDirtyFields(currentValue);

            if (dirtyFields.length > 0) {
              this.formChange.emit({
                subformType: 'contractDefinition',
                isDirty: true,
                dirtyFields,
                originalValue: this.originalValue,
                currentValue
              });
            }
          }
        }
      })
  }

  private originalValue: EdcContractDefinition | null = null;
  private hasBeenModified = false;
  private isEditMode = false;

  get formGroup(): FormGroup {
    return this.form as FormGroup;
  }

  get dspCompatible(): boolean {
    return !!this.formGroup.get('dspCompatible')?.value;
  }

  get dspCompatibleControl(): FormControl {
    return this.formGroup.get('dspCompatible') as FormControl;
  }

  get accessControl(): FormControl | null {
    const control = this.formGroup.get('accessPolicy');
    return control instanceof FormControl ? control : null;
  }

  get contractControl(): FormControl | null {
    const control = this.formGroup.get('contractPolicy');
    return control instanceof FormControl ? control : null;
  }

  get policyFormFields(): FormField[] {
    return [
      { type: 'odrlPolicy', name: 'accessPolicy', label: 'CREATE_OFFER._dsp_access_policy', required: this.dspCompatible, predefined: 'dsp-access' },
      { type: 'odrlPolicy', name: 'contractPolicy', label: 'CREATE_OFFER._dsp_contract_policy', required: this.dspCompatible, predefined: 'dsp-contract' },
    ];
  }

  private updatePolicyValidators(checked: boolean): void {
    const validators = checked ? [Validators.required, jsonValidator] : [jsonValidator];
    this.accessControl?.setValidators(validators);
    this.accessControl?.updateValueAndValidity({ emitEvent: false });
    this.contractControl?.setValidators(validators);
    this.contractControl?.updateValueAndValidity({ emitEvent: false });
    if (!checked) {
      this.accessControl?.reset('', { emitEvent: false });
      this.contractControl?.reset('', { emitEvent: false });
    }
  }

  ngOnInit() {
    this.isEditMode = this.formType === 'update';
    const alreadyInitialized = this.formGroup.contains('accessPolicy');

    if (!alreadyInitialized) {
      let contractDefinition: StoredProductOfferingTerm | undefined;
      if (this.isEditMode && this.data?.productOfferingTerm && Array.isArray(this.data.productOfferingTerm)) {
        contractDefinition = this.data.productOfferingTerm.find((el: StoredProductOfferingTerm) => el.name === 'edc:contractDefinition');
      }

      if (contractDefinition) {
        this.formGroup.addControl('dspCompatible', new FormControl(true));
        this.formGroup.addControl('name', new FormControl<string>('edc:contractDefinition'));
        this.formGroup.addControl('accessPolicy', new FormControl<string>(this.jsonToString(contractDefinition.accessPolicy), [Validators.required, jsonValidator]));
        this.formGroup.addControl('contractPolicy', new FormControl<string>(this.jsonToString(contractDefinition.contractPolicy), [Validators.required, jsonValidator]));
        this.originalValue = {
          name: 'edc:contractDefinition',
          accessPolicy: contractDefinition.accessPolicy,
          contractPolicy: contractDefinition.contractPolicy,
          dspCompatible: true
        };
      } else {
        this.formGroup.addControl('dspCompatible', new FormControl(false));
        this.formGroup.addControl('name', new FormControl<string>('edc:contractDefinition'));
        this.formGroup.addControl('accessPolicy', new FormControl<string>('', [jsonValidator]));
        this.formGroup.addControl('contractPolicy', new FormControl<string>('', [jsonValidator]));
      }
    }

    this.updatePolicyValidators(this.dspCompatible);

    this.dspCompatibleControl.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(checked => {
        this.updatePolicyValidators(!!checked);
        if (checked && !this.originalValue) {
          this.originalValue = { name: 'edc:contractDefinition', accessPolicy: '', contractPolicy: '', dspCompatible: false };
        }
      });

    if (this.isEditMode) {
      this.formGroup.valueChanges
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => { this.hasBeenModified = true; });
    }
  }

  ngOnDestroy() {
    if (this.isEditMode && this.hasBeenModified && this.originalValue) {
      const currentValue: EdcContractDefinition = {
        name: 'edc:contractDefinition',
        accessPolicy: this.accessControl?.value || '',
        contractPolicy: this.contractControl?.value || '',
        dspCompatible: this.dspCompatible
      };
      const dirtyFields = this.getDirtyFields(currentValue);
      if (dirtyFields.length > 0) {
        this.formChange.emit({
          subformType: 'contractDefinition',
          isDirty: true,
          dirtyFields,
          originalValue: this.originalValue,
          currentValue
        });
      }
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  private getDirtyFields(currentValue: EdcContractDefinition): string[] {
    const dirtyFields: string[] = [];

    if (!this.originalValue) return dirtyFields;

    if (currentValue.name !== this.originalValue.name) {
      dirtyFields.push('name');
    }

    if (!this.samePolicy(currentValue.accessPolicy, this.originalValue.accessPolicy)) {
      dirtyFields.push('accessPolicy');
    }

    if (!this.samePolicy(currentValue.contractPolicy, this.originalValue.contractPolicy)) {
      dirtyFields.push('contractPolicy');
    }

    return dirtyFields;
  }

  /** The stored policy is an object and the form holds its text, so they are compared as JSON, not by reference. */
  private samePolicy(a: unknown, b: unknown): boolean {
    return this.canonicalPolicy(a) === this.canonicalPolicy(b);
  }

  private canonicalPolicy(policy: unknown): string {
    if (typeof policy === 'string') {
      if (policy.trim() === '') return '';
      try {
        return JSON.stringify(JSON.parse(policy));
      } catch {
        return policy;
      }
    }
    return policy == null ? '' : JSON.stringify(policy);
  }

  private jsonToString(json: unknown) {
    try {
      return JSON.stringify(json, null, 2);
    } catch (err) {
      console.error(`Unable to stringify json: ${json}`, err)
      return '';
    }
  }
}
