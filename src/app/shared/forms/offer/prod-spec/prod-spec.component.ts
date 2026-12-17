import { DatePipe } from "@angular/common";
import { Component, EventEmitter, forwardRef, Input, OnDestroy, OnInit, Output, ViewChild, ChangeDetectorRef, inject } from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  FormsModule,
  NG_VALUE_ACCESSOR,
} from "@angular/forms";
import { TranslatePipe } from "@ngx-translate/core";
import { Subscription } from "rxjs";
import { FormChangeState } from "src/app/models/interfaces";
import { PageRequest, PageResult } from "src/app/models/pagination.model";
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import {
  CreateProductSpecComponent
} from 'src/app/pages/seller-offerings/offerings/seller-product-spec/create-product-spec/create-product-spec.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import type { ProductOffering, ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { productSpecTypeLabel } from 'src/app/pages/seller-offerings/offerings/seller-product-spec/product-spec-type';
import { ProductSpecServiceService } from "../../../../services/product-spec-service.service";
import { PaginatedTableComponent } from '../../paginated-table/paginated-table.component';
import { TableInputComponent } from '../../table-input/table-input.component';

import { AlertComponent } from 'src/app/shared/alert/alert.component';
@Component({
    selector: 'app-prod-spec-form',
    imports: [
        AlertComponent,
        TranslatePipe,
        FormsModule,
        TableInputComponent,
        PaginatedTableComponent,
        ButtonComponent,
        ModalComponent,
        ConfirmModalComponent,
        CreateProductSpecComponent,
    ],
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => ProdSpecComponent),
            multi: true
        },
        DatePipe,
    ],
    templateUrl: './prod-spec.component.html',
    styleUrl: './prod-spec.component.css'
})
export class ProdSpecComponent implements ControlValueAccessor, OnInit, OnDestroy {
  private prodSpecService = inject(ProductSpecServiceService);
  private datePipe = inject(DatePipe);
  private cdr = inject(ChangeDetectorRef);

  @Input() formType!: string;
  @Input() data: ProductOffering | null | undefined;
  @Input() partyId!: string;
  @Input() bundleChecked = false;
  /** Price plans are built against the selected spec's characteristics, so switching specs asks before dropping them. */
  @Input() hasPricePlans = false;
  @Output() formChange = new EventEmitter<FormChangeState>();
  @Output() pricePlansCleared = new EventEmitter<void>();

  selectedProdSpecInternal: ProductSpecification | null = null;
  private originalValue: ProductSpecification | null = null;
  private formSubscription: Subscription | null = null;
  private hasBeenModified = false;
  isEditMode = false;

  showCreateProdSpecModal = false;
  pendingProdSpec: ProductSpecification | null = null;
  showProdSpecChangeConfirm = false;
  @ViewChild('prodSpecsTable') private prodSpecsTable?: PaginatedTableComponent;

  protected readonly FormControl = FormControl;

  defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };

  prodColumns: TableColumn<ProductSpecification>[] = [
    { header: 'Name', getValue: (item: ProductSpecification) => item.name ?? '-', sortKey: 'name' },
    { header: 'Product Type', getValue: (item: ProductSpecification) => productSpecTypeLabel(item), hideOnMobile: true, type: 'badge' },
    { header: 'Status', getValue: (item: ProductSpecification) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-40', type: 'status-badge', getStatus: (item: ProductSpecification) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''), sortKey: 'lifecycleStatus' },
    { header: 'Last update', getValue: (item: ProductSpecification) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-52', sortKey: 'lastUpdate' },
  ];

  ngOnInit() {
    console.log('📝 Initializing form in', this.formType, 'mode');
    this.isEditMode = this.formType === 'update';
  }

  ngOnDestroy() {
    console.log('🗑️ Destroying ProdSpecComponent');
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
    }

    // Solo emitir cambios si estamos en modo edición y hay cambios reales
    if (this.isEditMode && this.hasBeenModified) {
      const dirtyFields = this.getDirtyFields();
      if (dirtyFields.length > 0) {
        const changeState: FormChangeState = {
          subformType: 'productSpecification',
          isDirty: true,
          dirtyFields,
          originalValue: this.originalValue,
          currentValue: this.selectedProdSpecInternal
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

  fetchProdSpecs = (params: PageRequest): Promise<PageResult<ProductSpecification>> => {
    return this.prodSpecService.getProdSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId, undefined);
  }

  onProdSpecChange(prod: ProductSpecification | null): void {
    const previous = this.selectedProdSpecInternal;
    if (this.hasPricePlans && previous && prod?.id !== previous.id) {
      this.pendingProdSpec = prod;
      this.showProdSpecChangeConfirm = true;
      // Keep the table showing the current spec until the change is confirmed.
      if (this.prodSpecsTable) this.prodSpecsTable.selected = previous;
      return;
    }
    this.applyProdSpec(prod);
  }

  onProdSpecChangeResolved(confirmed: boolean): void {
    const pending = this.pendingProdSpec;
    this.showProdSpecChangeConfirm = false;
    this.pendingProdSpec = null;
    if (!confirmed) return;
    this.pricePlansCleared.emit();
    this.applyProdSpec(pending);
    if (this.prodSpecsTable) this.prodSpecsTable.selected = pending;
  }

  private applyProdSpec(prod: ProductSpecification | null): void {
    this.selectedProdSpecInternal = prod;
    this.onChange(prod);
    this.onTouched();
    if (this.isEditMode) this.hasBeenModified = true;
  }

  closeCreateProdSpecModal(): void {
    this.showCreateProdSpecModal = false;
  }

  onProdSpecCreated(created: ProductSpecification): void {
    this.showCreateProdSpecModal = false;
    this.onProdSpecChange(created);
    this.prodSpecsTable?.refresh(true);
  }

  // As ControlValueAccessor
  onChange: (value: ProductSpecification | null) => void = () => { };
  onTouched: () => void = () => { };

  writeValue(prodSpec: ProductSpecification): void {
    console.log('📝 Writing value:', prodSpec);
    this.selectedProdSpecInternal = prodSpec;
    if (this.isEditMode) {
      this.originalValue = prodSpec;
      this.hasBeenModified = false;
    }
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: ProductSpecification | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  private getDirtyFields(): string[] {
    if (!this.selectedProdSpecInternal || !this.originalValue) {
      return [];
    }

    return Object.keys(this.selectedProdSpecInternal).filter(key => {
      const currentValue = this.selectedProdSpecInternal![key as keyof ProductSpecification];
      const originalValue = this.originalValue![key as keyof ProductSpecification];
      return JSON.stringify(currentValue) !== JSON.stringify(originalValue);
    });
  }
}

