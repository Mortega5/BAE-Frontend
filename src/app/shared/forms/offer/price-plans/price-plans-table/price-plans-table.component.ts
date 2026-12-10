import {Component, EventEmitter, Input, Output, ChangeDetectionStrategy} from '@angular/core';
import {TranslatePipe} from "@ngx-translate/core";
import { faEdit, faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TableColumn } from 'src/app/models/table-column.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import type { PricePlan } from '../price-plan.model';
import { ModalComponent } from 'src/app/shared/modal/modal.component';

@Component({
    selector: 'app-price-plans-table',
    imports: [
        TranslatePipe,
        ButtonComponent,
        ModalComponent,
        TableInputComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './price-plans-table.component.html'
})
export class PricePlansTableComponent {
  private _pricePlans: PricePlan[] = [];

  @Input() set pricePlans(value: PricePlan[] | null | undefined) {
    this._pricePlans = Array.isArray(value) ? value : [];
  }

  get pricePlans(): PricePlan[] {
    return this._pricePlans;
  }
  @Output() edit = new EventEmitter<PricePlan>(); // Emitir evento al editar
  @Output() delete = new EventEmitter<number>(); // Emitir evento al eliminar

  showDeleteModal = false;
  pricePlanToDelete: PricePlan | null = null;
  planIndex: number;

  readonly columns: TableColumn[] = [
    { header: 'FORMS.PRICE_PLANS._name', getValue: (plan: PricePlan) => plan.name },
    { header: 'FORMS.PRICE_PLANS._description', cellClass: 'break-words', getValue: (plan: PricePlan) => plan.description },
    {
      header: 'FORMS.PRICE_PLANS._online_payment', type: 'status-badge', width: 'w-40',
      getValue: (plan: PricePlan) => plan.paymentOnline ? '_yes' : '_no',
      getStatus: (plan: PricePlan) => plan.paymentOnline ? 'success' : 'danger',
    },
    {
      header: 'FORMS.PRICE_PLANS._actions', type: 'actions', width: 'w-36',
      actions: [
        {
          icon: faEdit, tooltip: 'FORMS.PRICE_PLANS._edit', dataCy: 'editPricePlan',
          onClick: (plan: PricePlan) => this.editPricePlan(plan),
        },
        {
          icon: faTrash, tooltip: 'FORMS.PRICE_PLANS._delete', dataCy: 'deletePricePlan',
          buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white',
          onClick: (plan: PricePlan) => this.confirmDelete(plan, this.pricePlans.indexOf(plan)),
        },
      ],
    },
  ];

  editPricePlan(plan: PricePlan) {
    this.edit.emit(plan); // Emitir el evento con el plan a editar
  }

  confirmDelete(plan: PricePlan, index: number) {
    this.pricePlanToDelete = plan;
    this.planIndex = index;
    this.showDeleteModal = true;
  }

  deletePricePlan() {
    if (this.pricePlanToDelete && this.planIndex >= 0) {
      this.delete.emit(this.planIndex);
      this.showDeleteModal = false;
      this.pricePlanToDelete = null;
    }
  }
}
