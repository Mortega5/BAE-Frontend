import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { lastValueFrom, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { Dataset, DATASET_FORMAT_FIELD, DATASET_RESERVED_CHARACTERISTICS, DATASET_SOURCE_FIELD, DatasetService, DatasetSource, DatasetVisibility, isDatasetServiceSpec } from 'src/app/services/dataset.service';
import { ApiOperation } from 'src/app/models/api-access.model';
import { buildApiCharacteristics, isApiSpec, readApiDefinition } from 'src/app/services/api.service';
import { ApiDefinitionFieldsComponent } from '../../seller-apis/api-definition-fields/api-definition-fields.component';
import { apiConnectionForm } from '../../seller-apis/api-fields';
import { hasErrors, operationErrors } from '../../seller-apis/api-validation';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { DATASET_FILE_FIELD, DatasetFileFormatComponent, DATASET_REPLACE_FIELDS, DATASET_URL_FIELD, DatasetFilePanelComponent, datasetReplacement, showStoredDataset } from '../../seller-datasets/dataset-file-panel/dataset-file-panel.component';
import { DatasetUploadProgressComponent } from '../../seller-datasets/dataset-upload-progress/dataset-upload-progress.component';
import { DatasetUploadTracker } from '../../seller-datasets/dataset-upload-tracker';
import { DATASET_SOLD_VISIBILITY_FIELD, DATASET_VISIBILITY_FIELD, datasetVisibilityHint } from '../../seller-datasets/dataset-visibility';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { belongsToParty } from 'src/app/shared/session-ownership.util';
import { BadgeComponent, BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { NotFoundStateComponent } from 'src/app/shared/not-found-state/not-found-state.component';
import { CharValueType } from 'src/app/shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { metadataChanged, metadataOf } from 'src/app/shared/forms/spec-metadata/spec-metadata';
import { SpecMetadataComponent } from 'src/app/shared/forms/spec-metadata/spec-metadata.component';
import { CharacteristicItem, CharacteristicsEditorComponent } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { noWhitespaceValidator } from 'src/app/validators/validators';
import { StepperComponent, StepChangedEvent } from '../../../../../shared/stepper/stepper.component';
import { StepperStepDirective } from '../../../../../shared/stepper/stepper-step.directive';

import { components } from 'src/app/models/service-catalog';
import { environment } from 'src/environments/environment';
import { lifecycleTabParams } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';

type ServiceSpecification_Create = components['schemas']['ServiceSpecification_Create'];
type ServiceSpecification_Update = components['schemas']['ServiceSpecification_Update'];
type CharacteristicValueSpecification = components['schemas']['CharacteristicValueSpecification'];
type ServiceSpecificationCharacteristic = components['schemas']['CharacteristicSpecification'];

/** Not a TMF @type: it only switches the form to dataset mode (a dataset served by the seller is a service specification with the address of the data). */
export const DATASET_TEMPLATE = 'dataset';
/** Not a TMF @type either: it switches the form to API mode (an API is a service specification with its address and operations). */
export const API_TEMPLATE = 'api';
const SERVICE_TEMPLATE = '';

const TEMPLATE_NONE = { value: SERVICE_TEMPLATE, label: 'CREATE_SERV_SPEC._template_none' };
const TEMPLATE_DATASET = { value: DATASET_TEMPLATE, label: 'Dataset' };
const TEMPLATE_API = { value: API_TEMPLATE, label: 'API' };

const GENERAL_FORM_FIELDS_CREATE: FormField[] = [
  { type: 'string', name: 'name', label: 'CREATE_SERV_SPEC._name', required: true, maxLength: 100, dataCy: 'servSpecName', placeholder: 'CREATE_SERV_SPEC._name_placeholder' },
  { type: 'select', name: 'baseTemplate', label: 'CREATE_SERV_SPEC._base_template', options: [], dataCy: 'servSpecTemplate' },
  { type: 'markdownTextarea', name: 'description', label: 'CREATE_SERV_SPEC._description', placeholder: 'CREATE_SERV_SPEC._description_placeholder' },
];

const GENERAL_FORM_FIELDS_UPDATE: FormField[] = [
  { type: 'string', name: 'name', label: 'UPDATE_SERV_SPEC._name', required: true, maxLength: 100, dataCy: 'servSpecName', placeholder: 'CREATE_SERV_SPEC._name_placeholder' },
  { type: 'select', name: 'baseTemplate', label: 'CREATE_SERV_SPEC._base_template', options: [], readonly: true, dataCy: 'servSpecTemplate' },
  { type: 'markdownTextarea', name: 'description', label: 'UPDATE_SERV_SPEC._description', placeholder: 'CREATE_SERV_SPEC._description_placeholder' },
];

/** Who can read a dataset served by the seller: the proxy does not serve it, so it cannot be public. */
const URL_VISIBILITY_FIELDS: FormField[] = [DATASET_SOLD_VISIBILITY_FIELD];
/** Who can read a dataset that is a file: a public one is read by anyone. */
const FILE_VISIBILITY_FIELDS: FormField[] = [DATASET_VISIBILITY_FIELD];

@Component({
  selector: 'app-service-spec-form',
  standalone: true,
  imports: [
    TranslateModule,
    ButtonComponent,
    BadgeComponent,
    NotFoundStateComponent,
    StepperComponent,
    StepperStepDirective,
    DynamicFormComponent,
    CharacteristicsEditorComponent,
    SpecMetadataComponent,
    DatasetFilePanelComponent,
    DatasetFileFormatComponent,
    DatasetUploadProgressComponent,
    ApiDefinitionFieldsComponent,
    ConfirmModalComponent,
    UnsavedChangesModalComponent,
  ],
  templateUrl: './service-spec-form.component.html',
})
export class ServiceSpecFormComponent implements OnInit, OnDestroy, LeaveConfirmable {
  /** True when embedded inside another flow (e.g. the product spec form's service picker)
   * instead of routed to as its own page — swaps navigating away for emitting `created`. */
  @Input() embedded = false;
  @Output() created = new EventEmitter<any>();
  /** Only emitted in embedded mode, when the seller backs out instead of creating one. */
  @Output() cancelled = new EventEmitter<void>();

  mode: 'create' | 'update' = 'create';
  serv?: any;

  get isUpdate(): boolean { return this.mode === 'update'; }
  get i18nPrefix(): string { return this.isUpdate ? 'UPDATE_SERV_SPEC' : 'CREATE_SERV_SPEC'; }
  get notFound(): boolean { return this.isUpdate && !this.loading && !this.serv; }
  get isDraft(): boolean { return this.serv?.lifecycleStatus === 'Active'; }

  /** A dataset the seller serves from an address is made here, whether or not their organization has a contract management. */
  private get datasetTemplateAvailable(): boolean {
    return environment.DATASETS_ENABLED || this.datasetMode;
  }

  private get apiTemplateAvailable(): boolean {
    return environment.API_ACCESS_ENABLED || this.apiMode;
  }

  /** The templates are not offered when embedded: a product that is not a dataset or API one must not sell them. */
  private get templateAvailable(): boolean {
    return this.datasetTemplateAvailable || this.apiTemplateAvailable;
  }

  get generalFormFields(): FormField[] {
    const fields = this.isUpdate ? GENERAL_FORM_FIELDS_UPDATE : GENERAL_FORM_FIELDS_CREATE;
    const available = !this.embedded && this.templateAvailable;
    const key = `${this.isUpdate}|${available}|${this.datasetTemplateAvailable}|${this.apiTemplateAvailable}`;
    if (this.generalFieldsKey !== key) {
      this.generalFieldsKey = key;
      const options = [TEMPLATE_NONE, ...(this.datasetTemplateAvailable ? [TEMPLATE_DATASET] : []), ...(this.apiTemplateAvailable ? [TEMPLATE_API] : [])];
      this.generalFieldsCache = (available ? fields : fields.filter(field => field.name !== 'baseTemplate'))
        .map((field): FormField => field.name === 'baseTemplate' ? ({ ...field, options } as FormField) : field);
    }
    return this.generalFieldsCache;
  }

  private generalFieldsKey = '';
  private generalFieldsCache: FormField[] = [];

  /** A dataset served by the seller: chosen as the template on create, and fixed once it exists, so on update it is what the
   * service specification is. */
  get datasetMode(): boolean {
    if (this.isUpdate) return isDatasetServiceSpec(this.serv);
    return environment.DATASETS_ENABLED && this.generalForm.value.baseTemplate === DATASET_TEMPLATE;
  }

  /** An API: chosen as the template on create, and fixed once it exists, so on update it is what the service specification is. */
  get apiMode(): boolean {
    if (this.isUpdate) return isApiSpec(this.serv);
    return environment.API_ACCESS_ENABLED && !this.embedded && this.generalForm.value.baseTemplate === API_TEMPLATE;
  }

  //API mode: where the API is served from and its operations (the name and description are the general step's).
  readonly apiForm: FormGroup = apiConnectionForm();
  apiOperations: ApiOperation[] = [];
  private loadedApiSnapshot = '';

  get apiValid(): boolean {
    return this.apiForm.valid && this.apiOperations.length > 0 && !hasErrors(operationErrors(this.apiOperations));
  }

  onApiOperationsChange(operations: ApiOperation[]): void {
    this.apiOperations = operations;
    this.apiForm.markAsDirty();
  }

  private get apiSnapshot(): string {
    return JSON.stringify([(this.apiForm.value.url ?? '').trim(), this.apiOperations]);
  }

  //DATASET mode:
  /** A dataset is made from a file the marketplace keeps (when it has a file service) or from the address where the seller serves it. */
  readonly datasetSourceFields: FormField[] = [DATASET_SOURCE_FIELD];
  readonly datasetSourceForm: FormGroup = buildFormGroup(this.datasetSourceFields);
  readonly urlVisibilityFields = URL_VISIBILITY_FIELDS;
  readonly fileVisibilityFields = FILE_VISIBILITY_FIELDS;
  /** Its visibility, the one control both kinds share. */
  readonly datasetForm: FormGroup = buildFormGroup(FILE_VISIBILITY_FIELDS);
  /** The address and its format are two fields of one form: the format is shown beside the visibility, the address under them. */
  readonly datasetUrlFields: FormField[] = [DATASET_URL_FIELD];
  readonly datasetUrlFormatFields: FormField[] = [DATASET_FORMAT_FIELD];
  readonly datasetUrlForm: FormGroup = buildFormGroup([...this.datasetUrlFields, ...this.datasetUrlFormatFields]);
  readonly datasetFileFields: FormField[] = [DATASET_FILE_FIELD];
  readonly datasetFileForm: FormGroup = buildFormGroup(this.datasetFileFields);
  /** The file or the address of the dataset being updated, to replace it. */
  readonly replaceForm: FormGroup = buildFormGroup(DATASET_REPLACE_FIELDS);
  /** The dataset as the dataset API sees it (address or file, visibility), when updating one. */
  dataset?: Dataset;
  readonly upload: DatasetUploadTracker;

  get filesEnabled(): boolean {
    return !!environment.DATASET_FILES_ENABLED;
  }
  get datasetSource(): DatasetSource {
    return this.filesEnabled ? this.datasetSourceForm.value.source : 'url';
  }
  get urlSource(): boolean {
    return this.datasetSource === 'url';
  }
  get datasetVisibilityHint(): string {
    return datasetVisibilityHint(this.datasetForm.value.visibility as DatasetVisibility);
  }
  /** The newly typed address or the newly picked file (the stored one is just shown). */
  private get replacement() {
    return datasetReplacement(this.replaceForm, this.dataset);
  }
  /** What a new dataset needs: its visibility and the address or the file, in a step of their own. */
  private get datasetValid(): boolean {
    return this.datasetForm.valid && (this.urlSource ? this.datasetUrlForm.valid : this.datasetFileForm.valid);
  }
  partyId: any = '';
  serviceData: ServiceSpecification_Create | ServiceSpecification_Update | undefined;
  currentStepId = 'general';
  loading = false;

  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    lifecycleStatus: new FormControl('Active'),
    baseTemplate: new FormControl(SERVICE_TEMPLATE),
    description: new FormControl('', Validators.maxLength(100000)),
  });

  /** What describes a dataset or an API, optional: the characteristics of its specification that the kind itself does not keep. */
  metadata: any[] = [];
  private loadedMetadata: any[] = [];

  prodChars: ServiceSpecificationCharacteristic[] = [];
  characteristicItems: CharacteristicItem[] = [];
  allowedChars: CharValueType[] = ['string', 'number', 'range', 'object'];

  showPublishDraftModal = false;
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;
  /** Set once the spec is saved, so the navigation back to the list isn't asked about. */
  private leaveAllowed = false;
  /** Characteristics as loaded, to tell an edit apart from an untouched spec. */
  private loadedCharsSnapshot = '[]';
  showDeleteConfirm = false;
  showPublishConfirm = false;

  private destroy$ = new Subject<void>();

  constructor(
    private localStorage: LocalStorageService,
    private eventMessage: EventMessageService,
    private servSpecService: ServiceSpecServiceService,
    private datasetService: DatasetService,
    private route: ActivatedRoute,
    private router: Router,
    private notificationService: NotificationService,
    private translate: TranslateService,
  ) {
    this.upload = new DatasetUploadTracker(notificationService);
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          if (!belongsToParty(this.serv, this.partyId)) {
            this.notificationService.showInfo(this.translate.instant('UPDATE_SERV_SPEC._wrong_org_notice'));
            this.leaveAllowed = true;
            this.goBack();
          }
        }
      });
  }

  async ngOnInit(): Promise<void> {
    this.mode = this.route.snapshot.data['mode'] ?? 'create';
    this.initPartyInfo();
    if (this.isUpdate) {
      this.loading = true;
      const id = this.route.snapshot.paramMap.get('id')!;
      try {
        this.serv = await this.servSpecService.getServSpecById(id);
        this.populateServInfo();
        if (this.datasetMode) await this.loadDataset(id);
      } catch (error) {
        console.error('Error loading service spec', error);
      } finally {
        this.loading = false;
      }
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get canAdvance(): boolean {
    if (this.currentStepId === 'general') return this.generalForm?.valid ?? false;
    if (this.currentStepId === 'dataset' && !this.isUpdate) return this.datasetValid;
    if (this.currentStepId === 'api') return this.apiValid;
    return true;
  }

  /** What is needed to save: on create a dataset asks for its visibility and where its data is, which are in a step of their own. */
  get submittable(): boolean {
    return this.generalForm.valid && (!this.datasetMode || this.isUpdate || this.datasetValid) && (!this.apiMode || this.apiValid);
  }

  private initPartyInfo(): void {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as === aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: any }) => element.id === aux.logged_as);
        if (!loggedOrg) return;
        this.partyId = loggedOrg.partyId;
      }
    }
  }

  private populateServInfo(): void {
    this.generalForm.patchValue({
      name: this.serv.name,
      lifecycleStatus: this.serv.lifecycleStatus,
      description: this.serv.description,
    });
    this.generalForm.patchValue({ baseTemplate: this.datasetMode ? DATASET_TEMPLATE : this.apiMode ? API_TEMPLATE : SERVICE_TEMPLATE });
    if (this.apiMode) {
      const definition = readApiDefinition(this.serv);
      this.apiForm.patchValue({ url: definition.url ?? '' }, { emitEvent: false });
      this.apiOperations = definition.operations;
      this.loadedApiSnapshot = this.apiSnapshot;
      this.metadata = definition.metadata ?? [];
    } else if (this.datasetMode) {
      this.metadata = metadataOf(this.serv.specCharacteristic, DATASET_RESERVED_CHARACTERISTICS);
    }
    this.loadedMetadata = this.metadata;
    this.prodChars = this.serv.specCharacteristic;
    this.characteristicItems = this.buildCharacteristicItems();
    this.loadedCharsSnapshot = JSON.stringify(this.prodChars ?? []);
  }

  /** The dataset API knows its address and visibility; the address is shown in the form to change it. */
  private async loadDataset(id: string): Promise<void> {
    try {
      this.dataset = await lastValueFrom(this.datasetService.get(id));
      showStoredDataset(this.replaceForm, this.dataset);
    } catch (error) {
      const { key, message } = DatasetService.toError(error);
      this.notificationService.showError(key, { details: message });
    }
  }

  get leaveNeedsConfirmation(): boolean {
    return !(this.embedded || this.leaveAllowed || !this.hasUnsavedChanges());
  }

  confirmLeave(): boolean | Promise<boolean> {
    if (!this.leaveNeedsConfirmation) return true;
    return this.unsavedChangesModal?.confirm(() => {
      if (this.isUpdate) {
        this.save();
      } else {
        this.setServiceData();
        this.saveDraft();
      }
    }) ?? true;
  }

  hasUnsavedChanges(): boolean {
    if (this.apiMode) {
      return this.generalForm.dirty || this.metadataEdited || (this.isUpdate ? this.apiSnapshot !== this.loadedApiSnapshot : this.apiForm.dirty);
    }
    if (this.datasetMode) {
      return this.generalForm.dirty || this.metadataEdited || this.upload.uploading || (this.isUpdate ? !!this.replacement : this.datasetForm.dirty || this.datasetUrlForm.dirty || !!this.datasetFileForm.value.file);
    }
    if (this.isUpdate) {
      return this.generalForm.dirty || JSON.stringify(this.prodChars ?? []) !== this.loadedCharsSnapshot;
    }
    return this.generalForm.dirty || this.prodChars.length > 0;
  }

  get canSaveDraft(): boolean {
    return !this.loading && this.generalForm.valid;
  }

  /** Back to the list, on the tab of the status of what was made, when it is known. */
  goBack(status?: string): void {
    if (this.embedded) {
      this.cancelled.emit();
      return;
    }
    this.router.navigate([SellerOfferingsPaths.serviceSpecs.list()], { queryParams: lifecycleTabParams(status) });
  }

  private buildCharacteristicItems(): CharacteristicItem[] {
    return this.prodChars.map(c => ({
      id: c.id,
      name: c.name ?? '',
      description: c.description ?? '',
      configurable: c.configurable ?? false,
      valueType: c.valueType as CharValueType,
      values: (c.characteristicValueSpecification ?? []) as CharacteristicValueSpecification[],
    }));
  }

  onCharacteristicsChange(items: CharacteristicItem[]): void {
    this.characteristicItems = items;
    this.prodChars = items.map(item => ({
      id: item.id,
      name: item.name,
      description: item.description,
      configurable: item.configurable,
      valueType: item.valueType,
      characteristicValueSpecification: item.values as CharacteristicValueSpecification[],
    }));
  }

  /** The dataset or the API has other metadata than the one it was loaded (or created) with. */
  get metadataEdited(): boolean {
    return metadataChanged(this.metadata, this.loadedMetadata);
  }

  onMetadataChange(metadata: any[]): void {
    this.metadata = metadata;
  }

  private setServiceData(): void {
    if (!this.generalForm.value.name) return;
    this.serviceData = {
      name: this.generalForm.value.name,
      description: this.generalForm.value.description ?? '',
      lifecycleStatus: this.generalForm.value.lifecycleStatus ?? 'Active',
      // An API keeps its address and operations in the characteristics of its specification, and has a version to start with
      specCharacteristic: this.apiMode ? buildApiCharacteristics({ name: '', version: '', url: (this.apiForm.value.url ?? '').trim(), operations: this.apiOperations, metadata: this.metadata }) : this.prodChars,
      ...(this.apiMode && !this.isUpdate && { version: '1.0' }),
      ...(!this.isUpdate && {
        relatedParty: [{ id: this.partyId, role: environment.SELLER_ROLE, '@referredType': '' }],
      }),
    };
  }

  onStepChanged(event: StepChangedEvent): void {
    this.currentStepId = event.stepId!;
    if (event.isLastStep) this.setServiceData();
  }

  save(): void {
    if (this.datasetMode) {
      this.isUpdate ? this.updateDataset() : this.createDataset();
      return;
    }
    this.setServiceData();
    if (this.isUpdate) {
      this.loading = true;
      this.servSpecService.updateServSpec(this.serviceData as ServiceSpecification_Update, this.serv.id).subscribe({
        next: () => {
          this.loading = false;
          this.notificationService.showSuccess('CREATE_SERV_SPEC._update_success');
          this.leaveAllowed = true;
          this.goBack(this.serv?.lifecycleStatus);
        },
        error: e => this.handleError(e),
      });
    } else {
      this.showPublishDraftModal = true;
    }
  }

  /** A dataset is made through the dataset API, which writes the service specification (and keeps the file, when it has one):
   * always Launched, with no draft to choose. */
  private createDataset(): void {
    if (!this.submittable || this.loading || this.upload.uploading) return;
    const { visibility } = this.datasetForm.value;
    const file: File | undefined = this.urlSource ? undefined : this.datasetFileForm.value.file.file;
    const data = {
      name: (this.generalForm.value.name ?? '').trim(),
      description: this.generalForm.value.description ?? '',
      visibility,
      metadata: this.metadata,
      ...(this.urlSource ? { url: (this.datasetUrlForm.value.url ?? '').trim(), format: this.datasetUrlForm.value.format } : {}),
    };
    this.upload.start(this.datasetService.create(data, file), dataset => {
      this.notificationService.showSuccess('CREATE_SERV_SPEC._create_success');
      if (this.embedded) {
        this.created.emit(dataset);
      } else {
        this.leaveAllowed = true;
        this.goBack('Launched');
      }
    });
  }

  /** The new file or address goes first, through the dataset API that checks it: if it is refused nothing else is saved. Then the
   * name and description, the only things the service specification is patched with (its characteristics are the dataset's). */
  private updateDataset(): void {
    if (this.loading || this.upload.uploading) return;
    const replacement = this.replacement;
    if (!replacement) {
      this.patchDataset();
      return;
    }
    this.upload.start(this.datasetService.replace(this.serv.id, replacement), () => {
      if (replacement.file) this.notificationService.showSuccess('DATASETS._replace_success');
      this.patchDataset();
    });
  }

  /** The metadata goes through the dataset API, which keeps what the dataset is and reads it again after the file was replaced. */
  private async saveDatasetMetadata(): Promise<void> {
    if (this.metadataEdited) {
      await lastValueFrom(this.datasetService.updateMetadata(this.serv.id, this.metadata));
      this.loadedMetadata = this.metadata;
    }
  }

  private patchDataset(): void {
    this.loading = true;
    const body = { name: (this.generalForm.value.name ?? '').trim(), description: this.generalForm.value.description ?? '' };
    this.servSpecService.updateServSpec(body as ServiceSpecification_Update, this.serv.id).subscribe({
      next: async () => {
        try {
          await this.saveDatasetMetadata();
        } catch (error) {
          this.handleDatasetError(error);
          return;
        }
        this.loading = false;
        this.notificationService.showSuccess('CREATE_SERV_SPEC._update_success');
        this.leaveAllowed = true;
        this.goBack(this.serv?.lifecycleStatus);
      },
      error: e => this.handleDatasetError(e),
    });
  }

  private handleDatasetError(error: any): void {
    console.error('There was an error while saving the dataset!', error);
    const { key, message } = DatasetService.toError(error);
    this.notificationService.showError(key, { details: message });
    this.loading = false;
  }

  saveDraft(): void {
    this.createService('Active');
  }

  publish(): void {
    this.createService('Launched');
  }

  private createService(lifecycleStatus: 'Active' | 'Launched'): void {
    if (!this.serviceData) return;
    (this.serviceData as any).lifecycleStatus = lifecycleStatus;
    this.loading = true;
    this.servSpecService.postServSpec(this.serviceData as ServiceSpecification_Create).subscribe({
      next: created => {
        this.loading = false;
        this.showPublishDraftModal = false;
        this.notificationService.showSuccess('CREATE_SERV_SPEC._create_success');
        if (this.embedded) {
          this.created.emit(created);
        } else {
          this.leaveAllowed = true;
          this.goBack(lifecycleStatus);
        }
      },
      error: e => this.handleError(e),
    });
  }

  private handleError(error: any): void {
    console.error(`There was an error while ${this.isUpdate ? 'updating' : 'creating'} the service specification!`, error);
    const key = this.isUpdate ? 'CREATE_SERV_SPEC._update_error' : 'CREATE_SERV_SPEC._create_error';
    this.notificationService.showError(key, { details: error?.error?.error || error?.error?.message || error?.message });
    this.loading = false;
    this.showPublishDraftModal = false;
  }

  statusBadgeVariant(status: string): BadgeStatus {
    return lifecycleStatusBadgeVariant(status);
  }

  statusLabel(status: string): string {
    return lifecycleStatusLabel(status);
  }

  onDeleteResolved(confirmed: boolean): void {
    this.showDeleteConfirm = false;
    if (confirmed) {
      this.deleteService();
    }
  }

  onPublishResolved(confirmed: boolean): void {
    this.showPublishConfirm = false;
    if (confirmed) {
      this.publishService();
    }
  }

  private deleteService(): void {
    this.loading = true;
    // A dataset is deleted through the dataset API, which refuses it while a product still sells it
    (this.datasetMode ? this.datasetService.remove(this.serv.id) : this.servSpecService.deleteServSpec(this.serv.id)).subscribe({
      next: () => {
        this.loading = false;
        this.notificationService.showSuccess('UPDATE_SERV_SPEC._delete_success');
        this.leaveAllowed = true;
        this.goBack(this.serv?.lifecycleStatus);
      },
      error: (error: any) => {
        console.error('There was an error while deleting the service specification!', error);
        this.loading = false;
        this.notificationService.showError('UPDATE_SERV_SPEC._delete_error', { details: error?.error?.error || error?.error?.message || error?.message });
      },
    });
  }

  private publishService(): void {
    this.loading = true;
    this.servSpecService.updateServSpec({ lifecycleStatus: 'Launched' }, this.serv.id).subscribe({
      next: () => {
        this.loading = false;
        this.serv.lifecycleStatus = 'Launched';
        this.generalForm.patchValue({ lifecycleStatus: 'Launched' });
        this.notificationService.showSuccess('UPDATE_SERV_SPEC._publish_success');
      },
      error: (error: any) => {
        console.error('There was an error while publishing the service specification!', error);
        this.loading = false;
        this.notificationService.showError('UPDATE_SERV_SPEC._publish_error', { details: error?.error?.error || error?.error?.message || error?.message });
      },
    });
  }

}
