import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, Validators } from "@angular/forms";
import { Subject } from "rxjs";
import { debounceTime, takeUntil } from "rxjs/operators";
import { TranslatePipe } from '@ngx-translate/core';
import { FormField, SelectOption } from 'src/app/models/formFields/form-field.model';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import {
  CreateCatalogComponent
} from 'src/app/pages/seller-offerings/offerings/seller-catalogs/create-catalog/create-catalog.component';
import type { Catalog, ProductOffering } from 'src/app/models/tmf/product-catalog';
import { noWhitespaceValidator } from 'src/app/validators/validators';
import { EventMessageService } from "../../../../services/event-message.service";

interface GeneralInfo {
  name?: string;
  status?: string;
  description?: string;
  version?: string;
}

@Component({
    selector: 'app-general-info-form',
    imports: [DynamicFormComponent, ButtonComponent, ModalComponent, TranslatePipe, CreateCatalogComponent],
    templateUrl: './general-info.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './general-info.component.css'
})
export class GeneralInfoComponent implements OnInit, OnChanges, OnDestroy {
  private eventMessage = inject(EventMessageService);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() form!: AbstractControl;
  @Input() formType!: string;
  @Input() data: ProductOffering & { catalogue?: Catalog } = {};
  /** Only shown/added as a control in create mode when the org has catalog management enabled. */
  @Input() catalogSelectionRequired = false;
  @Input() availableCatalogs: SelectOption[] = [];
  /** Emitted once the embedded create-catalogue flow actually creates one — the parent
   * owns availableCatalogs, so it needs to know too. */
  @Output() catalogCreated = new EventEmitter<Catalog>();

  fields: FormField[] = [];
  descriptionFields: FormField[] = [];

  showCreateCatalogModal = false;
  /** What was typed into the catalogue picker when "create" was chosen. */
  newCatalogName = '';

  private originalValue!: GeneralInfo;
  private isEditMode = false;
  private controlsReady = false;
  private destroy$ = new Subject<void>();
  /** Bridges search-select's Promise-based `onCreate` to <create-catalog>'s own
   * (created)/(cancelled) outputs: resolved on success, rejected on cancel (re-shows
   * the "Create…" prompt). */
  private pendingCatalogCreate?: { resolve: (option: SelectOption) => void; reject: (reason?: unknown) => void };

  get formGroup(): FormGroup {
    return this.form as FormGroup;
  }

  ngOnInit() {
    this.isEditMode = this.formType === 'update';

    if (this.isEditMode) {
      this.originalValue = {
        name: this.data.name,
        status: this.data.lifecycleStatus,
        description: this.data.description,
        version: this.data.version,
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
            currentValue: newValue,
          });
        }
      });
    }

    // Deferred: addControl() changes this shared FormGroup's validity synchronously,
    // which can land mid change-detection pass (the stepper above already read
    // canAdvance off this same group in this pass) and trigger NG0100. buildFields()
    // (which is what makes <app-dynamic-form> render its formControlName bindings)
    // is deferred together with it so the template never sees fields without controls.
    Promise.resolve().then(() => {
      this.formGroup.addControl('name', new FormControl<string>(this.data?.name ?? '', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]));
      this.formGroup.addControl('status', new FormControl<string>(this.data?.lifecycleStatus ?? 'Active'));
      if (this.catalogSelectionRequired) {
        this.formGroup.addControl('catalogue', new FormControl<Catalog | null>(this.data?.catalogue ?? null, Validators.required));
      }
      this.formGroup.addControl('description', new FormControl<string>(this.data?.description ?? '', Validators.maxLength(100000)));
      this.formGroup.addControl('version', new FormControl<string>(this.data?.version ?? '0.1', [Validators.required, Validators.pattern('^-?[0-9]\\d*(\\.\\d*(\\.\\d*)?)?$'), noWhitespaceValidator]));
      this.controlsReady = true;
      this.buildFields();
      this.cdr.markForCheck();
    });
  }

  ngOnChanges(changes: SimpleChanges) {
    // availableCatalogs loads asynchronously in the parent, after this component has
    // already built its fields - update just the catalogue field's options in place
    // (not a full buildFields() rebuild, which replaced every field's object identity
    // and was wiping whatever the user had already typed into name/version while the
    // catalogue list was still loading).
    if (changes['availableCatalogs'] && this.controlsReady) {
      this.updateCatalogueOptions();
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** search-select's `onCreate` handler: opens the embedded <create-catalog> modal and
   * doesn't resolve until it emits (created) or (cancelled). */
  private createCatalogueOption(query: string): Promise<SelectOption> {
    this.newCatalogName = query;
    this.showCreateCatalogModal = true;
    return new Promise<SelectOption>((resolve, reject) => {
      this.pendingCatalogCreate = { resolve, reject };
    });
  }

  onCatalogCreated(created: Catalog): void {
    this.showCreateCatalogModal = false;
    this.catalogCreated.emit(created);
    this.pendingCatalogCreate?.resolve({ value: created, label: created.name!, subtitle: created.description || '-' });
    this.pendingCatalogCreate = undefined;
  }

  closeCreateCatalogModal(): void {
    this.showCreateCatalogModal = false;
    this.pendingCatalogCreate?.reject(new Error('cancelled'));
    this.pendingCatalogCreate = undefined;
  }

  private buildFields(): void {
    this.fields = [
      { type: 'string', name: 'name', label: 'CREATE_OFFER._name', required: true, maxLength: 100, colSpan: 1, dataCy: 'offerName', placeholder: 'CREATE_OFFER._name_placeholder' },
      { type: 'string', name: 'version', label: 'CREATE_OFFER._version', required: true, colSpan: 1, dataCy: 'offerVersion' },
      ...(this.catalogSelectionRequired ? [{
        type: 'select' as const,
        name: 'catalogue',
        label: 'CREATE_OFFER._catalog',
        required: true,
        searchable: true,
        colSpan: 2,
        options: this.availableCatalogs,
        placeholder: 'CREATE_OFFER._select',
        dataCy: 'offerCatalogSelect',
        allowCreate: true,
        onCreate: (query: string) => this.createCatalogueOption(query),
      }] : []),
    ];
    this.descriptionFields = [
      { type: 'markdownTextarea', name: 'description', label: 'CREATE_OFFER._description', placeholder: 'CREATE_OFFER._overview_placeholder' },
    ];
  }

  /** Refreshes just the catalogue field's `options` in place, keeping every other
   * field's object identity untouched - unlike a full buildFields() rebuild. */
  private updateCatalogueOptions(): void {
    this.fields = this.fields.map(field =>
      field.name === 'catalogue' ? ({ ...field, options: this.availableCatalogs } as FormField) : field
    );
  }

  private getDirtyFields(currentValue: GeneralInfo): string[] {
    return Object.keys(currentValue).filter(key => {
      return JSON.stringify(currentValue[key as keyof GeneralInfo]) !== JSON.stringify(this.originalValue[key as keyof GeneralInfo]);
    });
  }
}
