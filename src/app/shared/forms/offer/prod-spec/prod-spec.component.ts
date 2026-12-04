import { DatePipe } from "@angular/common";
import { Component, EventEmitter, forwardRef, Input, OnDestroy, OnInit, Output, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  FormsModule,
  NG_VALUE_ACCESSOR,
} from "@angular/forms";
import { TranslateModule } from "@ngx-translate/core";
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
import { productSpecTypeLabel } from 'src/app/pages/seller-offerings/offerings/seller-product-spec/product-spec-type';
import { ProductSpecServiceService } from "../../../../services/product-spec-service.service";
import { PaginatedTableComponent } from '../../paginated-table/paginated-table.component';
import { TableInputComponent } from '../../table-input/table-input.component';

import { AlertComponent } from 'src/app/shared/alert/alert.component';
interface ProductSpec {
  id: string;
  name: string;
  description: string;
  status: string;
  isBundle: boolean;
  lastUpdate: string | null;
}

@Component({
    selector: 'app-prod-spec-form',
    imports: [
        AlertComponent,
        TranslateModule,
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
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './prod-spec.component.css'
})
export class ProdSpecComponent implements ControlValueAccessor, OnInit, OnDestroy {
  @Input() formType!: string;
  @Input() data: any;
  @Input() partyId: any;
  @Input() bundleChecked: boolean = false;
  /** Price plans are built against the selected spec's characteristics, so switching specs asks before dropping them. */
  @Input() hasPricePlans: boolean = false;
  @Output() formChange = new EventEmitter<FormChangeState>();
  @Output() pricePlansCleared = new EventEmitter<void>();

  selectedProdSpecInternal: ProductSpec | null = null;
  private originalValue: ProductSpec | null = null;
  private formSubscription: Subscription | null = null;
  private hasBeenModified: boolean = false;
  isEditMode: boolean = false;

  showCreateProdSpecModal = false;
  pendingProdSpec: ProductSpec | null = null;
  showProdSpecChangeConfirm = false;
  @ViewChild('prodSpecsTable') private prodSpecsTable?: PaginatedTableComponent;

  protected readonly FormControl = FormControl;

  defaultSort: TableSort = { key: 'lastUpdate', direction: 'desc' };

  prodColumns: TableColumn[] = [
    { header: 'Name', getValue: (item: any) => item.name ?? '-', sortKey: 'name' },
    { header: 'Product Type', getValue: (item: any) => productSpecTypeLabel(item), hideOnMobile: true, type: 'badge' },
    { header: 'Status', getValue: (item: any) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-40', type: 'status-badge', getStatus: (item: any) => lifecycleStatusBadgeVariant(item.lifecycleStatus), sortKey: 'lifecycleStatus' },
    { header: 'Last update', getValue: (item: any) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-52', sortKey: 'lastUpdate' },
  ];

  constructor(
    private prodSpecService: ProductSpecServiceService,
    private datePipe: DatePipe,
  ) { }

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

  fetchProdSpecs = (params: PageRequest): Promise<PageResult<any>> => {
    return this.prodSpecService.getProdSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId, undefined);
  }

  onProdSpecChange(prod: ProductSpec | null): void {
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

  private applyProdSpec(prod: ProductSpec | null): void {
    this.selectedProdSpecInternal = prod;
    this.onChange(prod);
    this.onTouched();
    if (this.isEditMode) this.hasBeenModified = true;
  }

  closeCreateProdSpecModal(): void {
    this.showCreateProdSpecModal = false;
  }

  onProdSpecCreated(created: any): void {
    this.showCreateProdSpecModal = false;
    this.onProdSpecChange(created);
    this.prodSpecsTable?.refresh(true);
  }

  // As ControlValueAccessor
  onChange: (value: any) => void = () => { };
  onTouched: () => void = () => { };

  writeValue(prodSpec: ProductSpec): void {
    console.log('📝 Writing value:', prodSpec);
    this.selectedProdSpecInternal = prodSpec;
    if (this.isEditMode) {
      this.originalValue = prodSpec;
      this.hasBeenModified = false;
    }
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  private getDirtyFields(): string[] {
    if (!this.selectedProdSpecInternal || !this.originalValue) {
      return [];
    }

    return Object.keys(this.selectedProdSpecInternal).filter(key => {
      const currentValue = (this.selectedProdSpecInternal as any)[key];
      const originalValue = (this.originalValue as any)[key];
      return JSON.stringify(currentValue) !== JSON.stringify(originalValue);
    });
  }
}

