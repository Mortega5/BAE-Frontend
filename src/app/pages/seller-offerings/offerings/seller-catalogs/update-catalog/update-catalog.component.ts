import { Component, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { FormControl, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { belongsToParty } from 'src/app/shared/session-ownership.util';
import { noWhitespaceValidator, reservedCatalogNameValidator } from 'src/app/validators/validators';

import type { Catalog, Catalog_Update } from 'src/app/models/tmf/product-catalog';
import { StepChangedEvent, StepperComponent } from '../../../../../shared/stepper/stepper.component';
import { BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { lifecycleTabParams } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { ButtonComponent } from '../../../../../shared/button/button.component';
import { BadgeComponent } from '../../../../../shared/badge/badge.component';
import { NotFoundStateComponent } from '../../../../../shared/not-found-state/not-found-state.component';
import { StepperStepDirective } from '../../../../../shared/stepper/stepper-step.directive';
import { DynamicFormComponent } from '../../../../../shared/forms/dynamic-form/dynamic-form.component';
import { UnsavedChangesModalComponent as UnsavedChangesModalComponent_1 } from '../../../../../shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { ConfirmModalComponent } from '../../../../../shared/confirm-modal/confirm-modal.component';


@Component({
    selector: 'update-catalog',
    templateUrl: './update-catalog.component.html',
    styleUrl: './update-catalog.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ButtonComponent, BadgeComponent, NotFoundStateComponent, StepperComponent, StepperStepDirective, DynamicFormComponent, FormsModule, ReactiveFormsModule, UnsavedChangesModalComponent_1, ConfirmModalComponent, TranslatePipe]
})
export class UpdateCatalogComponent implements OnInit, OnDestroy, LeaveConfirmable {
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private api = inject(ApiServiceService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private notificationService = inject(NotificationService);
  private translate = inject(TranslateService);

  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;
  /** Set once the catalogue is saved or deleted, so the navigation back to the list isn't asked about. */
  private leaveAllowed = false;

  cat?: Catalog;

  partyId = '';
  catalogToUpdate: Catalog_Update | undefined;
  currentStep = 0;
  loading = false;

  get notFound(): boolean {
    return !this.loading && !this.cat;
  }

  generalFormFields: FormField[] = [
    { type: 'string', name: 'name', label: 'UPDATE_CATALOG._name', placeholder: 'UPDATE_CATALOG._name_placeholder', required: true, maxLength: 100, errorMessages: { reservedName: 'UPDATE_CATALOG._reserved_name' }, dataCy: 'catalogName' },
    { type: 'markdownTextarea', name: 'description', label: 'UPDATE_CATALOG._description', dataCy: 'catalogDsc' },
  ];

  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator, reservedCatalogNameValidator]),
    lifecycleStatus: new FormControl('Active'),
    description: new FormControl('', Validators.maxLength(100000)),
  });

  showDeleteConfirm = false;
  showPublishConfirm = false;
  private destroy$ = new Subject<void>();

  get isDraft(): boolean {
    return this.cat?.lifecycleStatus === 'Active';
  }

  constructor() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          this.cdr.markForCheck();
          if (!belongsToParty(this.cat, this.partyId)) {
            this.notificationService.showInfo(this.translate.instant('UPDATE_CATALOG._wrong_org_notice'));
            this.leaveAllowed = true;
            this.goBack();
          }
        }
      });
  }

  async ngOnInit() {
    this.initPartyInfo();
    this.loading = true;
    const id = this.route.snapshot.paramMap.get('id')!;
    try {
      this.cat = await this.api.getCatalog(id);
      this.populateCatInfo();
    } catch (error) {
      console.error('Error loading catalog', error);
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get canAdvance(): boolean {
    return this.generalForm?.valid ?? false;
  }

  onStepChanged(event: StepChangedEvent): void {
    this.currentStep = event.step;
  }

  populateCatInfo() {
    this.generalForm.patchValue({
      name: this.cat!.name,
      lifecycleStatus: this.cat!.lifecycleStatus,
      description: this.cat!.description,
    });
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as === aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: string }) => element.id === aux.logged_as);
        if (!loggedOrg) return;
        this.partyId = loggedOrg.partyId;
      }
    }
  }

  get leaveNeedsConfirmation(): boolean {
    return !this.leaveAllowed && !!this.cat && this.generalForm.dirty;
  }

  confirmLeave(): boolean | Promise<boolean> {
    if (!this.leaveNeedsConfirmation) return true;
    return this.unsavedChangesModal?.confirm(() => this.updateCatalog()) ?? true;
  }

  /** Back to the list, on the tab of the status of what was changed, when it is known. */
  goBack(status?: string) {
    this.router.navigate([SellerOfferingsPaths.catalogues.list()], { queryParams: lifecycleTabParams(status) });
  }

  statusBadgeVariant(status: string): BadgeStatus {
    return lifecycleStatusBadgeVariant(status);
  }

  statusLabel(status: string): string {
    return lifecycleStatusLabel(status);
  }

  setCatalogData() {
    if (this.generalForm.value.name != null) {
      this.catalogToUpdate = {
        description: this.generalForm.value.description ?? '',
        lifecycleStatus: this.generalForm.value.lifecycleStatus ?? 'Active',
      };
      if (this.cat!.name !== this.generalForm.value.name) {
        this.catalogToUpdate.name = this.generalForm.value.name!;
      }
    }
  }

  updateCatalog() {
    this.setCatalogData();
    this.loading = true;
    this.api.updateCatalog(this.catalogToUpdate!, this.cat!.id!).subscribe({
      next: () => {
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('UPDATE_CATALOG._update_success');
        this.leaveAllowed = true;
        this.goBack(this.cat?.lifecycleStatus);
      },
      error: error => {
        console.error('There was an error while updating the catalog!', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_CATALOG._update_error', {
          details: error?.error?.error || error?.error?.message || error?.message
        });
      },
    });
  }

  onDeleteResolved(confirmed: boolean) {
    this.showDeleteConfirm = false;
    if (confirmed) {
      this.deleteCatalog();
    }
  }

  onPublishResolved(confirmed: boolean) {
    this.showPublishConfirm = false;
    if (confirmed) {
      this.publishCatalog();
    }
  }

  private deleteCatalog() {
    this.loading = true;
    this.api.deleteCatalog(this.cat!.id!).subscribe({
      next: () => {
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('UPDATE_CATALOG._delete_success');
        this.leaveAllowed = true;
        this.goBack(this.cat?.lifecycleStatus);
      },
      error: error => {
        console.error('There was an error while deleting the catalog!', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_CATALOG._delete_error', {
          details: error?.error?.error || error?.error?.message || error?.message
        });
      },
    });
  }

  private publishCatalog() {
    this.loading = true;
    this.api.updateCatalog({ lifecycleStatus: 'Launched' }, this.cat!.id!).subscribe({
      next: () => {
        this.loading = false;
        this.cdr.markForCheck();
        this.cat!.lifecycleStatus = 'Launched';
        this.generalForm.patchValue({ lifecycleStatus: 'Launched' });
        this.notificationService.showSuccess('UPDATE_CATALOG._publish_success');
      },
      error: error => {
        console.error('There was an error while publishing the catalog!', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_CATALOG._publish_error', {
          details: error?.error?.error || error?.error?.message || error?.message
        });
      },
    });
  }
}
