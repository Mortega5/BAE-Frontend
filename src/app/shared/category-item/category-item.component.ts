import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { faCircle } from "@fortawesome/pro-regular-svg-icons";
import { faCircleCheck } from "@fortawesome/pro-solid-svg-icons";
import { Subject } from "rxjs";
import { takeUntil } from 'rxjs/operators';
import { Category } from "../../models/interfaces";
import { EventMessageService } from "../../services/event-message.service";
import { LocalStorageService } from "../../services/local-storage.service";
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
@Component({
    selector: 'bae-category-item',
    templateUrl: './category-item.component.html',
    styleUrl: './category-item.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ActivateDirective, FormsModule, NgClass, FaIconComponent]
})
export class CategoryItemComponent implements OnInit, OnDestroy {
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private cdr = inject(ChangeDetectorRef);


  protected readonly faCircleCheck = faCircleCheck;
  protected readonly faCircle = faCircle;
  checked = false;
  option: string | undefined;
  checkedCategories: (string | undefined)[] = [];
  simplifiedId: string | undefined;
  /** Whether the children of this category are shown. */
  open = false;
  labelClass = "inline-flex items-center justify-between w-full px-5 py-3 text-content-muted bg-surface border-2 rounded-lg cursor-pointer dark:border-line peer-checked:border-primary-50 hover:text-content-secondary dark:peer-checked:bg-primary-50 dark:peer-checked:text-secondary-100 peer-checked:text-content-secondary hover:bg-surface-muted dark:bg-tertiary-100 dark:hover:bg-primary-50";
  labelClassParentFirst = "flex items-center justify-between w-full px-5 py-3 font-medium rtl:text-right text-content-muted border border-b-0 border-line rounded-t-xl focus:ring-4 focus:ring-focus hover:bg-surface-muted dark:hover:bg-tertiary-100 gap-3 peer-checked:border-primary-50 dark:peer-checked:bg-primary-50 dark:peer-checked:text-secondary-100 peer-checked:text-content-secondary";
  labelClassParentLast = "flex items-center justify-between w-full px-5 py-3 font-medium rtl:text-right text-content-muted border border-line focus:ring-4 focus:ring-focus hover:bg-surface-muted gap-3 peer-checked:border-primary-50 dark:peer-checked:bg-primary-50 dark:peer-checked:text-secondary-100 peer-checked:text-content-secondary";
  labelClassParent = "flex items-center justify-between w-full px-5 py-3 font-medium rtl:text-right text-content-muted border-t border-r border-l border-line focus:ring-4 focus:ring-focus hover:bg-surface-muted gap-3 peer-checked:border peer-checked:border-primary-50 dark:peer-checked:bg-primary-50 dark:peer-checked:text-secondary-100 peer-checked:text-content-secondary";

  classListFirst = 'flex items-center justify-between w-full p-5 font-medium rtl:text-right text-content-muted border border-b-0 border-line rounded-t-xl focus:ring-4 focus:ring-focus hover:bg-surface-muted dark:hover:bg-tertiary-100 gap-3';
  classListLast  = 'flex items-center justify-between w-full p-5 font-medium rtl:text-right text-content-muted border border-line focus:ring-4 focus:ring-focus hover:bg-surface-muted dark:hover:bg-tertiary-100 gap-3';
  classList      = 'flex items-center justify-between w-full p-5 font-medium rtl:text-right text-content-muted border border-line focus:ring-4 focus:ring-focus hover:bg-surface-muted dark:hover:bg-tertiary-100 gap-3';

  classListFirstChecked = 'flex items-center justify-between w-full p-5 font-medium rtl:text-right text-content-muted border border-2 border-primary-50 rounded-t-xl focus:ring-4 focus:ring-focus dark:border-primary-50 hover:bg-surface-muted dark:hover:bg-tertiary-100 gap-3';
  classListLastChecked  = 'flex items-center justify-between w-full p-5 font-medium rtl:text-right text-content-muted border border-2 border-primary-50 focus:ring-4 focus:ring-focus dark:border-primary-50 hover:bg-surface-muted dark:hover:bg-tertiary-100 gap-3';
  classListChecked      = 'flex items-center justify-between w-full p-5 font-medium rtl:text-right text-content-muted border border-2 border-primary-50 focus:ring-4 focus:ring-focus dark:border-primary-50 hover:bg-surface-muted dark:hover:bg-tertiary-100 gap-3';

  @Input() data: Category | undefined;
  @Input() isParent = false;
  @Input() isFirst = false;
  @Input() isLast = false;

  private destroy$ = new Subject<void>();

  constructor() {
    this.eventMessage.messages$
    .pipe(takeUntil(this.destroy$))
    .subscribe(ev => {
      const cat = ev.value as Category;
      if(ev.type === 'AddedFilter' && cat?.id === this.data?.id) {
          this.checked = true;
      } else if(ev.type === 'RemovedFilter' && cat?.id === this.data?.id) {
        this.checked = false;
      }
      if(ev.type === 'AddedFilter' && !this.isCheckedCategory(cat)){
        this.checkedCategories.push(cat.id);
        this.cdr.detectChanges();
      } else if(ev.type === 'RemovedFilter' && this.isCheckedCategory(cat)){
        const index = this.checkedCategories.findIndex(item => item === cat.id);
        if (index !== -1) {
          this.checkedCategories.splice(index, 1);
          this.cdr.detectChanges();
        }
        console.log(this.isCheckedCategory(cat))
      }
      // Filters are added and removed by messages from other components
      this.cdr.markForCheck();
    })
  }

  ngOnInit() {
    //console.log(this.data)
    //console.log(this.isParent)
    if(this.data?.id){
      if (this.data.sanitizedId) {
        this.simplifiedId = this.data.sanitizedId;
      } else {
        this.simplifiedId=this.data.id.split(':').pop();
      }
    }

    const categories = this.localStorage.getObject('selected_categories') as Category[] || [] ;
    if(categories.length >0){
      const index = categories.findIndex((item:Category) => item.id === this.data?.id);
      if(index > -1) {
        this.checked = true;
      }
    }
    this.option = this.data?.id;
    if(this.isParent && this.isFirst)
      this.labelClass = 'flex items-center justify-between w-full px-5 py-3 font-medium rtl:text-right text-content-muted border border-b-0 border-line rounded-t-xl focus:ring-4 focus:ring-focus hover:bg-surface-muted gap-3 peer-checked:border-primary-50 dark:peer-checked:bg-primary-50 dark:peer-checked:text-secondary-100 peer-checked:text-content-secondary';
    else if(this.isParent && this.isLast)
      this.labelClass = 'flex items-center justify-between w-full px-5 py-3 font-medium rtl:text-right text-content-muted border border-line focus:ring-4 focus:ring-focus hover:bg-surface-muted gap-3 peer-checked:border-primary-50 dark:peer-checked:bg-primary-50 dark:peer-checked:text-secondary-100 peer-checked:text-content-secondary';
  }

  ngOnDestroy(){
    this.destroy$.next();
    this.destroy$.complete();
  }

  onClick(checked:boolean){
    if(!checked) {
      this.checkedCategories.push((this.data as Category).id);
      this.localStorage.addCategoryFilter(this.data as Category);
      this.eventMessage.emitAddedFilter(this.data as Category);
    } else {
      this.localStorage.removeCategoryFilter(this.data as Category);
      this.eventMessage.emitRemovedFilter(this.data as Category);
      const index = this.checkedCategories.findIndex(item => item === (this.data as Category).id);
      if (index !== -1) {
        this.checkedCategories.splice(index, 1);
      }
    }
    this.checked = !this.checked;
    this.eventMessage.emitFiltersCommitted();
  }

  onClickCategory(cat:Category){
    if(!this.isCheckedCategory(cat)) {
      this.checkedCategories.push(cat.id);
      this.localStorage.addCategoryFilter(cat);
      this.eventMessage.emitAddedFilter(cat);
    } else {
      this.localStorage.removeCategoryFilter(cat);
      this.eventMessage.emitRemovedFilter(cat);
      const index = this.checkedCategories.findIndex(item => item === cat.id);
      if (index !== -1) {
        this.checkedCategories.splice(index, 1);
      }
    }
    this.eventMessage.emitFiltersCommitted();
  }

  isCheckedCategory(cat:Category){
    const index = this.checkedCategories.findIndex(item => item === cat.id);
    if (index !== -1) {
      return true
    } else {
      return false
    }
  }

  isChildsChecked(childs:Category[]|undefined):boolean {
    let check = false
    if (childs != undefined){
        for (const entry of childs) {
          if(this.isCheckedCategory(entry)){
            check = true
            return check;
          } else {
            check = this.isChildsChecked(entry.children)
            if(check==true){
              return check;
            }
          }
        }
    }
    return check
  }

  checkClasses(first:boolean,last:boolean,cat:Category){
    const categoryCheck=this.isChildsChecked(cat.children);
    if(first==true){
      if(categoryCheck){
        return this.classListFirstChecked
      } else {
        return this.classListFirst
      }
    } else if(last==true){
      if(categoryCheck){
        return this.classListLastChecked
      } else {
        return this.classListLast
      }
    } else {
      if(categoryCheck){
        return this.classListChecked
      } else {
        return this.classList
      }
    }
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

}
