import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import {TranslatePipe} from "@ngx-translate/core";
import { faEdit, faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TableColumn } from 'src/app/models/table-column.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import type { PriceComponent } from '../price-plan.model';
import { ModalComponent } from 'src/app/shared/modal/modal.component';

@Component({
    selector: 'app-price-components-table',
    templateUrl: './price-components-table.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        TranslatePipe,
        ButtonComponent,
        ModalComponent,
        TableInputComponent
    ]
})
export class PriceComponentsTableComponent {
  @Input() priceComponents: PriceComponent[] = []; // Lista de price components
  @Output() edit = new EventEmitter<PriceComponent>(); // Emitir evento al editar
  @Output() delete = new EventEmitter<string>(); // Emitir evento al eliminar

  showDeleteModal = false;
  componentToDelete: PriceComponent | null = null;

  readonly columns: TableColumn[] = [
    { header: 'FORMS.PRICE_PLAN_COMPONENT._name', getValue: (component: PriceComponent) => component.name },
    { header: 'FORMS.PRICE_PLAN_COMPONENT._description', cellClass: 'break-words', getValue: (component: PriceComponent) => component.description },
    { header: 'FORMS.PRICE_PLAN_COMPONENT._price_type', getValue: (component: PriceComponent) => this.getPriceTypeLabelKey(component.priceType) },
    {
      header: 'FORMS.PRICE_PLAN_COMPONENT._actions', type: 'actions', width: 'w-36',
      actions: [
        {
          icon: faEdit, tooltip: 'FORMS.PRICE_PLAN_COMPONENT._edit', dataCy: 'ppEditPriceComponent',
          onClick: (component: PriceComponent) => this.editPriceComponent(component),
        },
        {
          icon: faTrash, tooltip: 'FORMS.PRICE_PLAN_COMPONENT._delete', dataCy: 'ppDeletePriceComponent',
          buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white',
          onClick: (component: PriceComponent) => this.confirmDelete(component),
        },
      ],
    },
  ];

  editPriceComponent(component: PriceComponent) {
    this.edit.emit(component); // Emitir evento con el componente a editar
  }

  confirmDelete(component: PriceComponent) {
    this.componentToDelete = component;
    this.showDeleteModal = true;
  }

  deletePriceComponent() {
    if (this.componentToDelete) {
      this.delete.emit(this.componentToDelete.id);
      this.showDeleteModal = false;
      this.componentToDelete = null;
    }
  }

  getPriceTypeLabelKey(priceType: string | undefined): string {
    const keys: Record<string, string> = {
      'one time': 'FORMS.PRICE_PLAN_COMPONENT._one_time',
      'recurring': 'FORMS.PRICE_PLAN_COMPONENT._recurring',
      'recurring-prepaid': 'FORMS.PRICE_PLAN_COMPONENT._recurring_prepaid',
      'usage': 'FORMS.PRICE_PLAN_COMPONENT._usage'
    };
    return keys[priceType as string] || (priceType as string);
  }
}
