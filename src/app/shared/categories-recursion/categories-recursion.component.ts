import { Component, Input, ChangeDetectorRef, ChangeDetectionStrategy, inject } from '@angular/core';
import {Category} from "../../models/interfaces";
import {EventMessageService} from "src/app/services/event-message.service";
import {DatePipe, NgClass} from "@angular/common";
import {TranslatePipe} from "@ngx-translate/core";
import { LocaleDatePipe } from '../pipes/locale-date.pipe';

@Component({
    selector: 'categories-recursion',
    templateUrl: './categories-recursion.component.html',
    styleUrl: './categories-recursion.component.css',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [LocaleDatePipe]
})
export class CategoriesRecursionComponent {
  private cdr = inject(ChangeDetectorRef);
  private eventMessage = inject(EventMessageService);

  @Input() child: Category;
  @Input() parent: Category;
  @Input() selected: Category[];
  @Input() path: string;

  isCategorySelected(cat:any){
    if(this.selected!=undefined){
      const index = this.selected.findIndex(item => item.id === cat.id);
      if (index !== -1) {
        return true;
      } else {
        return false;
      }
    } else {
      return false;
    }
  }

  addCategory(cat:any){
    this.eventMessage.emitCategoryAdded(cat);
  }

}
