import { Component, OnInit, ChangeDetectorRef, OnDestroy, ChangeDetectionStrategy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import {LocalStorageService} from "src/app/services/local-storage.service";
import {EventMessageService} from "src/app/services/event-message.service";
import { NotificationService } from 'src/app/services/notification.service';
import { initFlowbite } from 'flowbite';
import { FormGroup, FormControl, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { StepChangedEvent } from 'src/app/shared/stepper/stepper.component';
import { BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { noWhitespaceValidator } from 'src/app/validators/validators';

import type { Category_Create } from 'src/app/models/tmf/product-catalog';
import type { Category } from 'src/app/models/interfaces';
import { ButtonComponent } from '../../../../shared/button/button.component';
import { StepperComponent } from '../../../../shared/stepper/stepper.component';
import { StepperStepDirective } from '../../../../shared/stepper/stepper-step.directive';
import { DynamicFormComponent } from '../../../../shared/forms/dynamic-form/dynamic-form.component';
import { CategoriesRecursionComponent } from '../../../../shared/categories-recursion/categories-recursion.component';
import { BadgeComponent } from '../../../../shared/badge/badge.component';
import { MarkdownComponent } from 'ngx-markdown';
import { ConfirmModalComponent } from '../../../../shared/confirm-modal/confirm-modal.component';
import { TranslatePipe } from '@ngx-translate/core';
import { LocaleDatePipe } from '../../../../shared/pipes/locale-date.pipe';

@Component({
    selector: 'create-category',
    templateUrl: './create-category.component.html',
    styleUrl: './create-category.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ButtonComponent, StepperComponent, StepperStepDirective, DynamicFormComponent, FormsModule, ReactiveFormsModule, CategoriesRecursionComponent, BadgeComponent, MarkdownComponent, ConfirmModalComponent, TranslatePipe, LocaleDatePipe]
})
export class CreateCategoryComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private api = inject(ApiServiceService);
  private notificationService = inject(NotificationService);

  partyId = '';
  categoryToCreate:Category_Create | undefined;

  categories: Category[] = [];
  unformattedCategories: Category[] = [];

  currentStepId = 'general';

  //SERVICE GENERAL INFO:
  generalFormFields: FormField[] = [
    { type: 'string', name: 'name', label: 'CREATE_CATEGORIES._name', required: true, maxLength: 100, dataCy: 'adminCategoryNameInput' },
    { type: 'markdownTextarea', name: 'description', label: 'CREATE_CATEGORIES._description', dataCy: 'adminCategoryDescription' },
  ];

  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    description: new FormControl('', Validators.maxLength(100000)),
  });
  isParent=true;
  parentSelectionCheck=false;
  selectedCategory: Category | undefined = undefined;
  selected: Category[];
  loading = false;
  saving = false;
  showPublishDraftModal = false;

  private destroy$ = new Subject<void>();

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

  ngOnInit() {
    this.initPartyInfo();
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
    void this.getCategories();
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

    this.categories = categoryTrees.filter(Boolean);
    this.loading=false;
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

  onStepChanged(event: StepChangedEvent): void {
    this.currentStepId = event.stepId ?? 'general';
    if (event.isLastStep) {
      this.buildCategoryToCreate();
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

  private buildCategoryToCreate(){
    if(this.generalForm.value.name!=null){
      this.categoryToCreate={
        name: this.generalForm.value.name,
        description: this.generalForm.value.description != null ? this.generalForm.value.description : '',
        lifecycleStatus: "Active",
        isRoot: this.isParent
      }
      if(this.isParent==false){
        this.categoryToCreate.parentId=this.selectedCategory!.id;
      }
    }
  }

  statusBadgeVariant(status: string): BadgeStatus {
    return lifecycleStatusBadgeVariant(status);
  }

  statusLabel(status: string): string {
    return lifecycleStatusLabel(status);
  }

  createCategory() {
    this.showPublishDraftModal = true;
  }

  saveDraft() {
    this.createCategoryWithStatus('Active');
  }

  publish() {
    this.createCategoryWithStatus('Launched');
  }

  private createCategoryWithStatus(lifecycleStatus: 'Active' | 'Launched') {
    if (!this.categoryToCreate) return;
    this.categoryToCreate.lifecycleStatus = lifecycleStatus;
    this.saving = true;
    this.api.postCategory(this.categoryToCreate).subscribe({
      next: () => {
        this.saving = false;
        this.cdr.markForCheck();
        this.showPublishDraftModal = false;
        this.notificationService.showSuccess('CREATE_CATEGORIES._create_success');
        this.goBack();
      },
      error: error => {
        console.error('There was an error while creating the category!', error);
        this.saving = false;
        this.cdr.markForCheck();
        this.showPublishDraftModal = false;
        const details = error?.error?.error || error?.error?.message || error?.message;
        this.notificationService.showError('CREATE_CATEGORIES._create_error', details ? { details } : undefined);
      }
    })
  }
}
