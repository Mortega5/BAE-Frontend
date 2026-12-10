import { Component, OnInit, ChangeDetectorRef, OnDestroy, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import {LocalStorageService} from "src/app/services/local-storage.service";
import {EventMessageService} from "src/app/services/event-message.service";
import { NotificationService } from 'src/app/services/notification.service';
import { initFlowbite } from 'flowbite';
import { FormGroup, FormControl, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { isSystemCategoryId } from 'src/app/models/offer-kind.model';
import { firstValueFrom, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { StepChangedEvent } from 'src/app/shared/stepper/stepper.component';
import { BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { noWhitespaceValidator } from 'src/app/validators/validators';

import type { Category_Update } from 'src/app/models/tmf/product-catalog';
import type { Category } from 'src/app/models/interfaces';
import { ButtonComponent } from '../../../../shared/button/button.component';
import { NotFoundStateComponent } from '../../../../shared/not-found-state/not-found-state.component';
import { LoadingSpinnerComponent } from '../../../../shared/loading-spinner/loading-spinner.component';
import { BadgeComponent } from '../../../../shared/badge/badge.component';
import { StepperComponent } from '../../../../shared/stepper/stepper.component';
import { StepperStepDirective } from '../../../../shared/stepper/stepper-step.directive';
import { DynamicFormComponent } from '../../../../shared/forms/dynamic-form/dynamic-form.component';
import { CategoriesRecursionComponent } from '../../../../shared/categories-recursion/categories-recursion.component';
import { ConfirmModalComponent } from '../../../../shared/confirm-modal/confirm-modal.component';
import { MarkdownComponent } from 'ngx-markdown';
import { LocaleDatePipe } from '../../../../shared/pipes/locale-date.pipe';

@Component({
    selector: 'update-category',
    templateUrl: './update-category.component.html',
    styleUrl: './update-category.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ButtonComponent, NotFoundStateComponent, LoadingSpinnerComponent, BadgeComponent, StepperComponent, StepperStepDirective, DynamicFormComponent, FormsModule, ReactiveFormsModule, CategoriesRecursionComponent, ConfirmModalComponent, MarkdownComponent, TranslatePipe, LocaleDatePipe]
})
export class UpdateCategoryComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private api = inject(ApiServiceService);
  private notificationService = inject(NotificationService);
  private translate = inject(TranslateService);

  category: Category;
  loadingCategory = false;

  get notFound(): boolean {
    return !this.loadingCategory && !this.category;
  }

  partyId = '';
  categoryToUpdate:Category_Update | undefined;

  categories: Category[] = [];
  unformattedCategories: Category[] = [];

  currentStepId = 'general';

  //SERVICE GENERAL INFO:
  generalFormFields: FormField[] = [
    { type: 'string', name: 'name', label: 'UPDATE_CATEGORIES._name', required: true, maxLength: 100, dataCy: 'adminCategoryNameInput' },
    { type: 'markdownTextarea', name: 'description', label: 'UPDATE_CATEGORIES._description', dataCy: 'adminCategoryDescription' },
  ];

  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    description: new FormControl('', Validators.maxLength(100000)),
  });
  isParent=true;
  parentSelectionCheck=false;
  checkDisableParent=false;
  selectedCategory: Category | undefined = undefined;
  selected: Category[];
  loading = false;
  saving = false;
  showDeleteConfirm = false;
  showPublishConfirm = false;

  private destroy$ = new Subject<void>();

  get isDraft(): boolean {
    return this.category?.lifecycleStatus === 'Active';
  }

  /** A system category (Dataset, API, Blueprint) belongs to the platform: the proxy refuses to delete, retire, rename or move it, so only
   * its description can change. */
  /** The tag after the name of a protected category */
  systemSuffix = '';
  get isSystem(): boolean {
    return isSystemCategoryId(this.category?.id);
  }
  /** Deleting a category retires it, so a retired one has nothing left to delete. */
  get isRetired(): boolean {
    return this.category?.lifecycleStatus === 'Retired';
  }

  constructor() {
    this.eventMessage.messages$
    .pipe(takeUntil(this.destroy$))
    .subscribe(ev => {
      if(ev.type === 'ChangedSession') {
        this.initPartyInfo();
      }
      if(ev.type === 'CategoryAdded') {
        this.addCategory(ev.value as Category);
      }
    })
  }

  get canAdvance(): boolean {
    if (this.currentStepId === 'general') {
      return this.generalForm.valid && (!this.parentSelectionCheck || this.selectedCategory !== undefined);
    }
    return true;
  }

  async ngOnInit() {
    this.initPartyInfo();
    const id = this.route.snapshot.paramMap.get('id')!;
    this.loadingCategory = true;
    try {
      this.category = await this.api.getCategoryById(id);
      // `instant` gives the key before the translations are loaded, so the tag is waited for
      this.systemSuffix = await firstValueFrom(this.translate.get('UPDATE_CATEGORIES._system_suffix'));
      this.populateCatInfo();
      void this.getCategories();
    } catch (error) {
      console.error('Error loading category', error);
    } finally {
      this.loadingCategory = false;
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(){
    this.destroy$.next();
    this.destroy$.complete();
  }

  initPartyInfo(){
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if(aux.logged_as==aux.id){
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find(element => element.id == aux.logged_as)!
        this.partyId = loggedOrg.partyId
      }
    }
  }


  populateCatInfo(){
    //GENERAL INFORMATION
    const system = this.isSystem;
    this.generalForm.patchValue({
      // The suffix is only shown: a system category's name is never sent (see buildCategoryToUpdate)
      name: system ? `${this.category.name} ${this.systemSuffix}` : this.category.name,
      description: this.category.description,
    });
    if (system) {
      this.generalForm.get('name')?.disable();
      this.checkDisableParent = true;
    }
    if(this.category.isRoot==false){
      this.isParent=false;
      this.parentSelectionCheck=true;
      this.checkDisableParent=true;
    } else {
      this.isParent=true;
      this.parentSelectionCheck=false;
    }
  }

  goBack() {
    this.router.navigate([AdminPaths.categories.list()]);
  }

  async getCategories(){
    console.log('Getting categories...')
    this.loading = true;
    this.categories = [];
    this.unformattedCategories = [];

    const rootCategories = await this.api.getDefaultCategories().catch(() => []);
    const roots = Array.isArray(rootCategories) ? rootCategories : [];

    this.unformattedCategories = [...roots];
    const categoryTrees = await Promise.all(
      roots.map(root => this.loadCategorySubtree(root))
    );

    this.categories = this.removeCategoryFromTree(
      categoryTrees.filter(Boolean),
      this.category?.id
    );
    this.loading=false;

    if(this.category.isRoot==false){
      const parentCategory = this.findCategoryById(this.categories, this.category.parentId!);
      if (parentCategory) {
        this.selectedCategory = parentCategory;
        this.selected = [parentCategory];
      }
    }
    this.cdr.detectChanges();
    initFlowbite();
  }

  private async loadCategorySubtree(parent: Category): Promise<Category> {
    const children = await this.api.getCategoriesByParentId(parent.id!).catch(() => []);
    const childList = Array.isArray(children) ? children : [];
    const resolvedChildren = await Promise.all(
      childList.map(child => this.loadCategorySubtree(child))
    );

    return {
      ...parent,
      children: resolvedChildren
    };
  }

  private findCategoryById(categories: Category[], categoryId: string): Category | undefined {
    for (const category of categories || []) {
      if (category?.id === categoryId) {
        return category;
      }
      const foundInChildren = this.findCategoryById(category?.children || [], categoryId);
      if (foundInChildren) {
        return foundInChildren;
      }
    }
    return undefined;
  }

  private removeCategoryFromTree(categories: Category[], categoryId: string | undefined): Category[] {
    if (!categoryId) {
      return categories || [];
    }

    return (categories || [])
      .filter((category) => category?.id !== categoryId)
      .map((category) => ({
        ...category,
        children: this.removeCategoryFromTree(category?.children || [], categoryId)
      }));
  }

  onStepChanged(event: StepChangedEvent): void {
    this.currentStepId = event.stepId ?? 'general';
    if (event.isLastStep) {
      this.buildCategoryToUpdate();
    }
  }

  toggleParent(){
    this.isParent=!this.isParent;
    this.parentSelectionCheck=!this.parentSelectionCheck;
    this.cdr.detectChanges();
  }


  addCategory(cat: Category){
    if(this.selectedCategory==undefined){
      this.selectedCategory=cat;
      this.selected=[];
      this.selected.push(cat);
    } else {
      const index = this.selected.findIndex(item => item.id === cat.id);
      if (index !== -1) {
        this.selected=[];
        this.selectedCategory=undefined;
      } else {
        this.selectedCategory=cat;
        this.selected=[];
        this.selected.push(cat);
      }
    }

    this.cdr.detectChanges();
  }

  isCategorySelected(cat: Category){
    if(this.selectedCategory==undefined){
      return false;
    } else {
      if(cat.id==this.selectedCategory.id){
        return true
      } else {
        return false
      }
    }
  }

  private buildCategoryToUpdate(){
    if (this.isSystem) {
      // Its name and place are fixed: the proxy answers 403 to a request that carries them
      this.categoryToUpdate = { description: this.generalForm.value.description ?? '' } as Category_Update;
      return;
    }
    if(this.generalForm.value.name!=null){
      this.categoryToUpdate={
        name: this.generalForm.value.name,
        description: this.generalForm.value.description != null ? this.generalForm.value.description : '',
        isRoot: this.isParent
      }
      if(this.isParent==false){
        this.categoryToUpdate.parentId=this.selectedCategory!.id;
      }
    }
  }

  updateCategory(){
    if (!this.categoryToUpdate) return;
    this.saving = true;
    this.api.updateCategory(this.categoryToUpdate,this.category.id!).subscribe({
      next: () => {
        this.saving = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('UPDATE_CATEGORIES._update_success');
        this.goBack();
      },
      error: error => {
        console.error('There was an error while updating the category!', error);
        this.saving = false;
        this.cdr.markForCheck();
        const details = error?.error?.error || error?.error?.message || error?.message;
        this.notificationService.showError('UPDATE_CATEGORIES._update_error', details ? { details } : undefined);
      }
    })
  }

  onDeleteResolved(confirmed: boolean) {
    this.showDeleteConfirm = false;
    if (confirmed) {
      this.deleteCategory();
    }
  }

  onPublishResolved(confirmed: boolean) {
    this.showPublishConfirm = false;
    if (confirmed) {
      this.publishCategory();
    }
  }

  private deleteCategory() {
    this.saving = true;
    this.api.updateCategory({ lifecycleStatus: 'Retired' }, this.category.id!).subscribe({
      next: () => {
        this.saving = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('UPDATE_CATEGORIES._delete_success');
        this.goBack();
      },
      error: error => {
        console.error('There was an error while retiring the category!', error);
        this.saving = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_CATEGORIES._delete_error', {
          details: error?.error?.error || error?.error?.message || error?.message
        });
      },
    });
  }

  private publishCategory() {
    this.saving = true;
    this.api.updateCategory({ lifecycleStatus: 'Launched' }, this.category.id!).subscribe({
      next: () => {
        this.saving = false;
        this.cdr.markForCheck();
        this.category.lifecycleStatus = 'Launched';
        this.notificationService.showSuccess('UPDATE_CATEGORIES._publish_success');
      },
      error: error => {
        console.error('There was an error while publishing the category!', error);
        this.saving = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_CATEGORIES._publish_error', {
          details: error?.error?.error || error?.error?.message || error?.message
        });
      },
    });
  }

  statusBadgeVariant(status: string): BadgeStatus {
    return lifecycleStatusBadgeVariant(status);
  }

  statusLabel(status: string): string {
    return lifecycleStatusLabel(status);
  }
}
