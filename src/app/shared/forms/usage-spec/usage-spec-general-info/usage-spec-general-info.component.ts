import { Component, Input, OnInit, OnDestroy, OnChanges, Output, EventEmitter, SimpleChanges, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import {AbstractControl, FormControl, FormGroup, ValidationErrors} from "@angular/forms";
import {EventMessageService} from "../../../../services/event-message.service";
import {FormChangeState} from "../../../../models/interfaces";
import {Observable, Subject, catchError, map, of, switchMap, timer} from "rxjs";
import {debounceTime, takeUntil} from "rxjs/operators";
import { noWhitespaceValidator } from 'src/app/validators/validators';
import { UsageServiceService, UsageSpecification } from 'src/app/services/usage-service.service';
import { TranslatePipe } from '@ngx-translate/core';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';

interface GeneralInfo {
  name: string;
  description: string;
}

@Component({
    selector: 'usage-spec-general-info',
    imports: [
        DynamicFormComponent,
        TranslatePipe
    ],
    templateUrl: './usage-spec-general-info.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './usage-spec-general-info.component.css'
})
export class UsageSpecGeneralInfoComponent implements OnInit, OnDestroy, OnChanges {
  private eventMessage = inject(EventMessageService);
  private usageService = inject(UsageServiceService);
  private cdr = inject(ChangeDetectorRef);

  @Input() form!: AbstractControl;
  @Input() formType!: string;
  @Input() data?: UsageSpecification;
  /** The provider whose usage specs the name has to be different from. */
  @Input() partyId = '';
  /** The usage spec being edited, which does not clash with itself. */
  @Input() currentSpecId?: string;
  @Output() formChange = new EventEmitter<FormChangeState>();

  fields: FormField[] = [];

  private originalValue!: GeneralInfo;
  private isEditMode = false;
  private destroy$ = new Subject<void>();

  /** The name control, once the step has built it: it is PENDING while the API is asked if the name is taken. */
  get nameControl(): AbstractControl | null {
    return this.formGroup?.get('name') ?? null;
  }

  get formGroup(): FormGroup {
    return this.form as FormGroup;
  }

  ngOnInit() {
    this.isEditMode = this.formType === 'update';

    if (this.isEditMode && this.data) {
      this.originalValue = {
        name: this.data.name!,
        description: this.data.description!
      };

      this.formGroup.valueChanges.pipe(
        debounceTime(500),
        takeUntil(this.destroy$)
      ).subscribe((newValue) => {
        const dirtyFields = this.getDirtyFields(newValue);
        if (dirtyFields.length > 0) {
          this.eventMessage.emitSubformChange({
            subformType: 'generalInfo',
            isDirty: true,
            dirtyFields,
            originalValue: this.originalValue,
            currentValue: newValue
          });
        }
      });
    }

    // Deferred: addControl() changes this shared FormGroup's validity synchronously,
    // which can land mid change-detection pass (the parent stepper above already read
    // canNavigate/validateCurrentStep off this same group in this pass) and trigger
    // NG0100. buildFields() (which is what makes <app-dynamic-form> render its
    // formControlName bindings) is deferred together with it so the template never
    // sees fields without controls.
    Promise.resolve().then(() => {
      this.formGroup.addControl('name', new FormControl<string>(this.data?.name ?? '', {
        validators: [noWhitespaceValidator],
        asyncValidators: [control => this.validateName(control)]
      }));
      this.formGroup.addControl('description', new FormControl<string>(this.data?.description ?? ''));
      this.buildFields();
      // Built in a microtask, after the first check; the name is also PENDING while the API is asked
      this.formGroup.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.cdr.markForCheck());
      this.cdr.markForCheck();
    });
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['partyId'] || changes['currentSpecId']) this.nameControl?.updateValueAndValidity();
  }

  /** Asks the API, half a second after the last keystroke, if the provider already has a usage spec with this name.
   * Angular unsubscribes on every edit, which cancels the wait and the request for the previous name. If the API
   * cannot answer the name is refused: it cannot be told apart from a taken one. */
  private validateName(control: AbstractControl): Observable<ValidationErrors | null> {
    const name = String(control.value ?? '').trim();
    if (!name) return of(null);
    // Still the name the spec has: it cannot clash with the others
    if (this.formType === 'update' && name === String(this.data?.name ?? '').trim()) return of(null);
    if (!this.partyId) return of({ nameCheckFailed: true });
    return timer(500).pipe(
      switchMap(() => this.usageService.isUsageSpecNameTaken(name, this.partyId, this.currentSpecId)),
      map(taken => taken ? { nonUniqueName: true } : null),
      catchError(() => of({ nameCheckFailed: true })),
      takeUntil(this.destroy$)
    );
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private buildFields(): void {
    this.fields = [
      {
        type: 'string', name: 'name', label: 'USAGE_SPECS._name', required: true, maxLength: 100, dataCy: 'usageSpecName',
        errorMessages: { nonUniqueName: 'USAGE_SPECS._unique', nameCheckFailed: 'USAGE_SPECS._name_check_error' }
      },
      { type: 'markdownTextarea', name: 'description', label: 'USAGE_SPECS._description', maxLength: 100000 },
    ];
  }

  private getDirtyFields(currentValue: GeneralInfo): string[] {
    return Object.keys(currentValue).filter(key => {
      const currentFieldValue = currentValue[key as keyof GeneralInfo];
      const originalFieldValue = this.originalValue[key as keyof GeneralInfo];
      return JSON.stringify(currentFieldValue) !== JSON.stringify(originalFieldValue);
    });
  }
}
