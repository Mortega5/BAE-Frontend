import { Component, Input, ChangeDetectionStrategy, inject } from '@angular/core';
import {Category} from "../../models/interfaces";
import {EventMessageService} from "src/app/services/event-message.service";
import { LocaleDatePipe } from '../pipes/locale-date.pipe';

@Component({
    selector: 'categories-recursion',
    templateUrl: './categories-recursion.component.html',
    styleUrl: './categories-recursion.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [LocaleDatePipe]
})
export class CategoriesRecursionComponent {
  private eventMessage = inject(EventMessageService);

  @Input() child: Category;
  @Input() selected: Category[];
  @Input() path: string;

  isCategorySelected(cat: Category){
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

  addCategory(cat: Category){
    this.eventMessage.emitCategoryAdded(cat);
  }

}
