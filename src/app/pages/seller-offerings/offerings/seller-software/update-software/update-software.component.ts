import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormControl, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { belongsToParty } from 'src/app/shared/session-ownership.util';
import { noWhitespaceValidator } from 'src/app/validators/validators';

import type { ResourceSpecification } from 'src/app/models/tmf/resource-catalog';
import type { Characteristic, ResourceStatusType, SoftwareResource, SoftwareSupportPackageSpecification } from 'src/app/models/tmf/software-catalog';
import { FormField, SelectOption, TableFormField } from '../../../../../models/formFields/form-field.model';
import { RESOURCE_STATUS_TYPES } from '../../../../../models/software.model';
import { NotificationService } from '../../../../../services/notification.service';
import { ResourceSpecServiceService } from '../../../../../services/resource-spec-service.service';
import { StepChangedEvent, StepperComponent } from '../../../../../shared/stepper/stepper.component';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel } from '../../../../../shared/badge/badge.component';
import { ButtonComponent } from '../../../../../shared/button/button.component';
import { NotFoundStateComponent } from '../../../../../shared/not-found-state/not-found-state.component';
import { StepperStepDirective } from '../../../../../shared/stepper/stepper-step.directive';
import { DynamicFormComponent } from '../../../../../shared/forms/dynamic-form/dynamic-form.component';
import { SoftwareCharacteristicsComponent } from '../software-characteristics/software-characteristics.component';

type SoftwareSupportPackage = SoftwareResource;
type CharacteristicValueSpecification = Characteristic;

const statusOptions: SelectOption[] = RESOURCE_STATUS_TYPES.map(value => ({
  value,
  label: value.charAt(0).toUpperCase() + value.slice(1),
}));

@Component({
    selector: 'update-software',
    templateUrl: './update-software.component.html',
    providers: [DatePipe],
    imports: [ButtonComponent, NotFoundStateComponent, StepperComponent, StepperStepDirective, DynamicFormComponent, FormsModule, ReactiveFormsModule, SoftwareCharacteristicsComponent, TranslatePipe]
})
export class UpdateSoftwareComponent implements OnInit, OnDestroy {
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private resSpecService = inject(ResourceSpecServiceService);
  private notificationService = inject(NotificationService);
  private datePipe = inject(DatePipe);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private translate = inject(TranslateService);


  software!: SoftwareSupportPackage;

  partyId = '';
  softwareToUpdate: Partial<SoftwareSupportPackage> | undefined;
  currentStepId = 'general';
  loading = false;

  get notFound(): boolean {
    return !this.loading && !this.software;
  }

  generalFormFields: FormField[] = [
    { type: 'string', name: 'name', label: 'CREATE_RES_SPEC._name', required: true, maxLength: 100, readonly: true },
    { type: 'select', name: 'resourceStatus', label: 'Status', required: true, options: statusOptions },
    { type: 'markdownTextarea', name: 'description', label: 'CREATE_RES_SPEC._description' },
  ];

  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    resourceStatus: new FormControl('available', [Validators.required]),
    description: new FormControl('', Validators.maxLength(100000)),
  });

  softwareSpecFields: TableFormField[] = [
    {
      name: 'softwareSpec',
      label: 'Software specification',
      type: 'table',
      required: true,
      readonly: true,
      multiple: false,
      items: [],
      columns: [
        { header: 'Name', getValue: (item: ResourceSpecification) => item.name ?? '-' },
        { header: 'Version', getValue: (item: ResourceSpecification) => item.version ?? '-', width: 'w-24' },
        { header: 'Status', getValue: (item: ResourceSpecification) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-28', type: 'status-badge', getStatus: (item: ResourceSpecification) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? '') },
        { header: 'Last update', getValue: (item: ResourceSpecification) => this.datePipe.transform(item.lastUpdate, 'dd/MM/yy, HH:mm') ?? '-', width: 'w-36' },
      ],
    },
  ];
  softwareSpecForm = new FormGroup({
    softwareSpec: new FormControl<SoftwareSupportPackageSpecification | null>(null, [Validators.required]),
  });

  resourceCharacteristics: CharacteristicValueSpecification[] = [];

  private destroy$ = new Subject<void>();

  constructor() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          if (!belongsToParty(this.software, this.partyId)) {
            this.notificationService.showInfo(this.translate.instant('UPDATE_SOFTWARE._wrong_org_notice'));
            this.goBack();
          }
        }
      });
  }

  ngOnInit() {
    this.loading = true;
    this.initPartyInfo();

    const id = this.route.snapshot.paramMap.get('id')!;
    this.resSpecService.getSoftwareSupportPackage(id).subscribe({
      next: software => {
        this.software = software;
        this.populateForms();
        this.loadSoftwareSpec();
      },
      error: error => {
        console.error('Error getting the software resource', error);
        this.loading = false;
      },
    });
  }

  private loadSoftwareSpec() {
    const specId = this.software.resourceSpecification?.id;
    if (!specId) {
      this.loading = false;
      return;
    }

    this.resSpecService.getSoftwarePackageSpec(specId, this.partyId).subscribe({
      next: spec => {
        this.loading = false;
        const field = this.softwareSpecFields[0];
        if (field) {
          field.items = [spec];
          this.softwareSpecForm.patchValue({ softwareSpec: spec });
        }
      },
      error: error => {
        console.error('Error getting Software Package Specs', error);
        this.loading = false;
      },
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get canAdvance(): boolean {
    switch (this.currentStepId) {
      case 'general': return this.generalForm?.valid ?? false;
      default: return true;
    }
  }

  onStepChanged(event: StepChangedEvent): void {
    this.currentStepId = event.stepId!;
    if (event.isLastStep) {
      this.setSoftwareData();
    }
  }

  private populateForms() {
    this.generalForm.patchValue({
      name: this.software.name ?? '',
      resourceStatus: this.software.resourceStatus ?? 'available',
      description: this.software.description ?? '',
    });
    this.resourceCharacteristics = this.software.resourceCharacteristic
      ? [...this.software.resourceCharacteristic]
      : [];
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

  goBack() {
    this.router.navigate([SellerOfferingsPaths.softwares.list()]);
  }

  setSoftwareData() {
    this.softwareToUpdate = {
      name: this.generalForm.value.name ?? undefined,
      description: this.generalForm.value.description ?? '',
      resourceStatus: this.generalForm.value.resourceStatus as ResourceStatusType | null | undefined ?? undefined,
      resourceCharacteristic: this.resourceCharacteristics
    };
  }

  updateSoftware() {
    if (this.softwareToUpdate == null) {
      this.setSoftwareData();
    }
    this.resSpecService.updateSoftwareSupportPackage(this.software.id!, this.softwareToUpdate!).subscribe({
      next: () => {
        this.notificationService.showSuccess('UPDATE_SOFTWARE._update_success');
        this.goBack();
      },
      error: (error) => {
        console.error('Unable to update the software package resource', error);
        this.notificationService.showError('UPDATE_SOFTWARE._update_error', { details: error?.error?.error || error?.error?.message || error?.message });
      }
    });
  }
}
