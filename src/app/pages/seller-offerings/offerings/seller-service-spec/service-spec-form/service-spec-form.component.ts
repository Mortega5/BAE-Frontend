import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, lastValueFrom, map, Observable, of, Subject, switchMap } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AssetType } from 'src/app/models/asset-type.model';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';
import { AssetTypeDetailsComponent } from 'src/app/shared/forms/asset-type-details/asset-type-details.component';
import { AssetTypeDetails, SERVICE_ASSET_KIND } from 'src/app/shared/forms/asset-type-details/asset-type-details.model';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { Dataset, DATASET_FORMAT_FIELD, DATASET_SOURCE_FIELD, DatasetService, DatasetSource, DatasetVisibility, isDatasetServiceSpec } from 'src/app/services/dataset.service';
import { buildApiCharacteristics, isApiSpec, readApiDefinition } from 'src/app/services/api.service';
import { ApiSourceComponent } from '../../seller-apis/api-source/api-source.component';
import { ApiSourceModel } from '../../seller-apis/api-source/api-source.model';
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
import { CharacteristicItem, CharacteristicsEditorComponent } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { noWhitespaceValidator } from 'src/app/validators/validators';
import { StepperComponent, StepChangedEvent } from '../../../../../shared/stepper/stepper.component';
import { StepperStepDirective } from '../../../../../shared/stepper/stepper-step.directive';

import { errorDetail } from '../../seller-product-spec/spec-error';
import type { CharacteristicSpecification, CharacteristicValueSpecification, ServiceSpecification, ServiceSpecification_Create, ServiceSpecification_Update } from 'src/app/models/tmf/service-catalog';
import { environment } from 'src/environments/environment';
import { lifecycleTabParams } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';

type ServiceSpecificationCharacteristic = CharacteristicSpecification;

/** Not a TMF @type: it only switches the form to dataset mode (a dataset served by the seller is a service specification with the address of the data). */
export const DATASET_TEMPLATE = 'dataset';
/** Not a TMF @type either: it switches the form to API mode (an API is a service specification with its address and operations). */
export const API_TEMPLATE = 'api';
const SERVICE_TEMPLATE = '';

/** The options of the plugins are told apart from the local ones by this prefix, followed by the id of the plugin. */
const PLUGIN_PREFIX = 'plugin:';

const TEMPLATE_NONE = { value: SERVICE_TEMPLATE, label: 'CREATE_SERV_SPEC._template_none' };
const TEMPLATE_DATASET = { value: DATASET_TEMPLATE, label: 'Dataset' };
const TEMPLATE_API = { value: API_TEMPLATE, label: 'API' };

const GENERAL_FORM_FIELDS_CREATE: FormField[] = [
  { type: 'string', name: 'name', label: 'CREATE_SERV_SPEC._name', required: true, maxLength: 100, dataCy: 'servSpecName', placeholder: 'CREATE_SERV_SPEC._name_placeholder' },
  { type: 'select', name: 'baseTemplate', label: 'CREATE_SERV_SPEC._service_type', options: [], dataCy: 'servSpecTemplate' },
  { type: 'markdownTextarea', name: 'description', label: 'CREATE_SERV_SPEC._description', placeholder: 'CREATE_SERV_SPEC._description_placeholder' },
];

const GENERAL_FORM_FIELDS_UPDATE: FormField[] = [
  { type: 'string', name: 'name', label: 'UPDATE_SERV_SPEC._name', required: true, maxLength: 100, dataCy: 'servSpecName', placeholder: 'CREATE_SERV_SPEC._name_placeholder' },
  { type: 'select', name: 'baseTemplate', label: 'CREATE_SERV_SPEC._service_type', options: [], readonly: true, dataCy: 'servSpecTemplate' },
  { type: 'markdownTextarea', name: 'description', label: 'UPDATE_SERV_SPEC._description', placeholder: 'CREATE_SERV_SPEC._description_placeholder' },
];

/** Who can read a dataset served by the seller: the proxy does not serve it, so it cannot be public. */
const URL_VISIBILITY_FIELDS: FormField[] = [DATASET_SOLD_VISIBILITY_FIELD];
/** Who can read a dataset that is a file: a public one is read by anyone. */
const FILE_VISIBILITY_FIELDS: FormField[] = [DATASET_VISIBILITY_FIELD];

@Component({
    selector: 'app-service-spec-form',
    imports: [
        TranslatePipe,
        ButtonComponent,
        BadgeComponent,
        NotFoundStateComponent,
        StepperComponent,
        StepperStepDirective,
        DynamicFormComponent,
        AssetTypeDetailsComponent,
        CharacteristicsEditorComponent,
        DatasetFilePanelComponent,
        DatasetFileFormatComponent,
        DatasetUploadProgressComponent,
        ApiSourceComponent,
        ConfirmModalComponent,
        UnsavedChangesModalComponent,
    ],
    templateUrl: './service-spec-form.component.html'
})
export class ServiceSpecFormComponent implements OnInit, OnDestroy, LeaveConfirmable {
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private servSpecService = inject(ServiceSpecServiceService);
  private datasetService = inject(DatasetService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private notificationService = inject(NotificationService);
  private translate = inject(TranslateService);
  private attachmentService = inject(AttachmentServiceService);
  private cdr = inject(ChangeDetectorRef);

  /** True when embedded inside another flow (e.g. the product spec form's service picker)
   * instead of routed to as its own page — swaps navigating away for emitting `created`. */
  @Input() embedded = false;
  @Output() created = new EventEmitter<Dataset | ServiceSpecification>();
  /** Only emitted in embedded mode, when the seller backs out instead of creating one. */
  @Output() cancelled = new EventEmitter<void>();

  mode: 'create' | 'update' = 'create';
  serv?: ServiceSpecification;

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
    const plugins = this.assetTypes.filter(type => !!type.categoryId);
    const available = (!this.embedded && this.templateAvailable) || plugins.length > 0;
    const key = `${this.isUpdate}|${this.embedded}|${this.datasetTemplateAvailable}|${this.apiTemplateAvailable}|${this.assetTypesVersion}`;
    if (this.generalFieldsKey !== key) {
      this.generalFieldsKey = key;
      // One list of types: the local ones (a dataset, an API) and the ones that a plugin brings
      const local = this.embedded ? [] : [...(this.datasetTemplateAvailable ? [TEMPLATE_DATASET] : []), ...(this.apiTemplateAvailable ? [TEMPLATE_API] : [])];
      const options = [TEMPLATE_NONE, ...local, ...plugins.map(type => ({ value: PLUGIN_PREFIX + type.id, label: type.name }))];
      this.generalFieldsCache = (available ? fields : fields.filter(field => field.name !== 'baseTemplate'))
        .map((field): FormField => field.name === 'baseTemplate' ? ({ ...field, options } as FormField) : field);
    }
    return this.generalFieldsCache;
  }

  /** What the plugin the service is of asks for (a file, fields), once a type is chosen. */
  readonly assetDetails = new AssetTypeDetails(SERVICE_ASSET_KIND);
  /** The types of asset that a service can be of. A new array each time they are loaded, so the field of the type is made again. */
  assetTypes: AssetType[] = [];
  private assetTypesVersion = 0;

  /** The service is of a type of asset: it has a step for what the plugin needs. */
  get pluginMode(): boolean {
    return !!this.assetDetails.type && !this.datasetMode && !this.apiMode;
  }

  /** The general fields that come before the description, which is the last of them: the ones of an API go between. */
  get generalFieldsBeforeDescription(): FormField[] {
    return this.splitGeneralFields().before;
  }

  get descriptionFields(): FormField[] {
    return this.splitGeneralFields().description;
  }

  private splitSource: FormField[] | null = null;
  private splitCache = { before: [] as FormField[], description: [] as FormField[] };

  /** Kept while the general fields are the same array, so the forms that show them are not handed new ones on every check. */
  private splitGeneralFields(): { before: FormField[]; description: FormField[] } {
    const source = this.generalFormFields;
    if (this.splitSource !== source) {
      this.splitSource = source;
      this.splitCache = {
        before: source.filter(field => field.name !== 'description'),
        description: source.filter(field => field.name === 'description'),
      };
    }
    return this.splitCache;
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
  readonly apiSource = new ApiSourceModel(undefined, environment.DATA_SPACE_ENABLED);
  /** The API asks for the credentials configuration of its buyers, which is part of the data space configuration. */
  readonly credentialsEnabled = environment.DATA_SPACE_ENABLED;
  private loadedApiSnapshot = '';

  private get apiSnapshot(): string {
    return JSON.stringify([this.apiSource.connection(), this.apiSource.operations, this.apiSource.credentialsText]);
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
  partyId = '';
  serviceData: ServiceSpecification_Create | ServiceSpecification_Update | undefined;
  currentStepId = 'general';
  loading = false;

  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    lifecycleStatus: new FormControl('Active'),
    baseTemplate: new FormControl(SERVICE_TEMPLATE),
    description: new FormControl('', Validators.maxLength(100000)),
  });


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

  constructor() {
    const notificationService = this.notificationService;

    this.upload = new DatasetUploadTracker(notificationService, () => this.cdr.markForCheck());
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          this.cdr.markForCheck();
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
    this.generalForm.controls.baseTemplate.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(value => this.onServiceTypeChange(this.pluginIdOf(value)));
    this.loadAssetTypes();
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
        this.cdr.markForCheck();
      }
    }
  }

  /** The types of asset that the platform has; with none, or when they cannot be read, the service is a plain one. */
  private loadAssetTypes(): void {
    this.servSpecService.getAssetTypes().pipe(takeUntil(this.destroy$)).subscribe({
      next: types => {
        this.assetTypes = [...types];
        this.assetTypesVersion++;
        this.restoreAssetType();
        this.cdr.markForCheck();
      },
      error: () => this.notificationService.showError('CREATE_SERV_SPEC._service_types_error'),
    });
  }

  /** What the specification already has (on update), once both it and the types are known: the type, its file and its fields. */
  private restoreAssetType(): void {
    const saved = this.serv?.specCharacteristic ?? [];
    if (!this.isUpdate || saved.length === 0 || this.assetDetails.type) return;
    const category = saved.find(item => item.name?.toLowerCase() === SERVICE_ASSET_KIND.typeCharacteristic.toLowerCase())?.characteristicValueSpecification?.[0]?.value;
    const type = this.assetTypes.find(item => !!item.categoryId && item.categoryId === category);
    if (!type) return;
    this.generalForm.controls.baseTemplate.setValue(PLUGIN_PREFIX + type.id, { emitEvent: false });
    this.assetDetails.select(type, saved);
    this.prodChars = this.withoutManaged(saved);
    this.characteristicItems = this.buildCharacteristicItems();
    this.loadedCharsSnapshot = JSON.stringify(this.prodChars);
  }

  /** The type is chosen: what the plugin asks for starts again, and the characteristics that it manages leave the editor. */
  private onServiceTypeChange(id: string | null): void {
    if ((this.assetDetails.type?.id ?? null) === id) return;
    this.assetDetails.select(this.assetTypes.find(type => type.id === id));
    this.prodChars = this.withoutManaged(this.prodChars);
    this.characteristicItems = this.buildCharacteristicItems();
  }

  /** The id of the plugin that an option of the type stands for, or nothing when it is a local one. */
  private pluginIdOf(value: string | null | undefined): string | null {
    return value?.startsWith(PLUGIN_PREFIX) ? value.slice(PLUGIN_PREFIX.length) : null;
  }

  private withoutManaged(chars: ServiceSpecificationCharacteristic[]): ServiceSpecificationCharacteristic[] {
    const managed = this.assetDetails.managedNames();
    return chars.filter(item => !managed.has((item.name ?? '').toLowerCase()));
  }

  /** The file of the plugin goes to the charging backend, which keeps it and gives back the id that the specification points at. It is sent
   * when the specification is saved, and not when it is picked. Resolves to false when it could not be sent, after saying so. */
  private prepareAssetFile(): Observable<boolean> {
    const file = this.pluginMode ? this.assetDetails.pendingFile : null;
    if (!file) return of(true);
    return this.attachmentService.uploadManagedFile(file, { contentType: file.type || 'application/octet-stream', isPublic: false }).pipe(
      map(uploaded => {
        if (typeof uploaded?.id !== 'string' || !uploaded.id.trim()) throw new Error('The charging backend did not return the id of the file');
        this.assetDetails.storedFileId = uploaded.id;
        // The file is kept now: a new try does not send it again
        this.assetDetails.fileForm.get('file')?.setValue('');
        return true;
      }),
      catchError(error => {
        this.notificationService.showError(error?.status === 413 ? 'CREATE_SERV_SPEC._asset_file_size_error' : 'CREATE_SERV_SPEC._asset_upload_error', { details: error?.error?.error || error?.error?.message || error?.message });
        this.loading = false;
        this.cdr.markForCheck();
        return of(false);
      }),
    );
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get canAdvance(): boolean {
    if (this.currentStepId === 'general') return (this.generalForm?.valid ?? false) && (!this.apiMode || this.apiSource.form.valid);
    if (this.currentStepId === 'plugin') return this.assetDetails.valid;
    if (this.currentStepId === 'dataset' && !this.isUpdate) return this.datasetValid;
    if (this.currentStepId === 'api') return this.apiSource.newValid;
    return true;
  }

  /** What is needed to save: on create a dataset asks for its visibility and where its data is, which are in a step of their own. */
  get submittable(): boolean {
    return this.generalForm.valid && (!this.pluginMode || this.assetDetails.valid) && (!this.apiMode || this.apiSource.form.valid) && (!this.datasetMode || this.isUpdate || this.datasetValid) && (!this.apiMode || this.apiSource.newValid);
  }

  private initPartyInfo(): void {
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

  private populateServInfo(): void {
    this.generalForm.patchValue({
      name: this.serv!.name,
      lifecycleStatus: this.serv!.lifecycleStatus,
      description: this.serv!.description,
    });
    this.generalForm.patchValue({ baseTemplate: this.datasetMode ? DATASET_TEMPLATE : this.apiMode ? API_TEMPLATE : SERVICE_TEMPLATE });
    if (this.apiMode) {
      const definition = readApiDefinition(this.serv);
      this.apiSource.patchConnection(definition);
      this.apiSource.operations = definition.operations;
      this.apiSource.setCredentials(definition.credentialsConfiguration ? JSON.stringify(definition.credentialsConfiguration, null, 2) : '');
      this.loadedApiSnapshot = this.apiSnapshot;
    }
    this.prodChars = this.serv!.specCharacteristic ?? [];
    this.characteristicItems = this.buildCharacteristicItems();
    this.loadedCharsSnapshot = JSON.stringify(this.prodChars ?? []);
    this.restoreAssetType();
  }

  /** The dataset API knows its address and visibility; the address is shown in the form to change it. */
  private async loadDataset(id: string): Promise<void> {
    try {
      this.dataset = await lastValueFrom(this.datasetService.get(id));
      showStoredDataset(this.replaceForm, this.dataset);
      this.cdr.markForCheck();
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
      return this.generalForm.dirty || (this.isUpdate ? this.apiSnapshot !== this.loadedApiSnapshot : this.apiSource.form.dirty);
    }
    if (this.datasetMode) {
      return this.generalForm.dirty || this.upload.uploading || (this.isUpdate ? !!this.replacement : this.datasetForm.dirty || this.datasetUrlForm.dirty || !!this.datasetFileForm.value.file);
    }
    const detailsChanged = this.pluginMode && (this.assetDetails.fileForm.dirty || this.assetDetails.metadataForm.dirty);
    if (this.isUpdate) {
      return this.generalForm.dirty || detailsChanged || JSON.stringify(this.prodChars ?? []) !== this.loadedCharsSnapshot;
    }
    return this.generalForm.dirty || detailsChanged || this.prodChars.length > 0;
  }

  get canSaveDraft(): boolean {
    return !this.loading && this.generalForm.valid && (!this.pluginMode || this.assetDetails.valid);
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

  private setServiceData(): void {
    if (!this.generalForm.value.name) return;
    this.serviceData = {
      name: this.generalForm.value.name,
      description: this.generalForm.value.description ?? '',
      lifecycleStatus: this.generalForm.value.lifecycleStatus ?? 'Active',
      // An API keeps its address and operations in the characteristics of its specification, and has a version to start with
      specCharacteristic: this.pluginMode ? this.assetDetails.characteristics(this.prodChars, this.assetDetails.storedFileId) : this.apiMode ? buildApiCharacteristics({ name: '', version: '', ...this.apiSource.connection(), operations: this.apiSource.operations, ...(this.credentialsEnabled && this.apiSource.credentialsObject && { credentialsConfiguration: this.apiSource.credentialsObject }) }) : this.prodChars,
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
      if (this.isUpdate) {
        this.updateDataset();
      } else {
        this.createDataset();
      }
      return;
    }
    this.setServiceData();
    if (this.isUpdate) {
      this.loading = true;
      this.prepareAssetFile().pipe(
        switchMap(ready => {
          if (!ready) return of(undefined);
          // The id of the file is known now, so the characteristics are made again
          this.setServiceData();
          return this.servSpecService.updateServSpec(this.serviceData as ServiceSpecification_Update, this.serv!.id!).pipe(map(() => true));
        }),
      ).subscribe({
        next: done => {
          if (!done) return;
          this.loading = false;
          this.cdr.markForCheck();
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
    this.upload.start(this.datasetService.replace(this.serv!.id!, replacement), () => {
      if (replacement.file) this.notificationService.showSuccess('DATASETS._replace_success');
      this.patchDataset();
    });
  }

  private patchDataset(): void {
    this.loading = true;
    const body = { name: (this.generalForm.value.name ?? '').trim(), description: this.generalForm.value.description ?? '' };
    this.servSpecService.updateServSpec(body as ServiceSpecification_Update, this.serv!.id!).subscribe({
      next: () => {
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('CREATE_SERV_SPEC._update_success');
        this.leaveAllowed = true;
        this.goBack(this.serv?.lifecycleStatus);
      },
      error: e => this.handleDatasetError(e),
    });
  }

  private handleDatasetError(error: unknown): void {
    console.error('There was an error while saving the dataset!', error);
    const { key, message } = DatasetService.toError(error);
    this.notificationService.showError(key, { details: message });
    this.loading = false;
    this.cdr.markForCheck();
  }

  saveDraft(): void {
    this.createService('Active');
  }

  publish(): void {
    this.createService('Launched');
  }

  private createService(lifecycleStatus: 'Active' | 'Launched'): void {
    if (!this.serviceData) return;
    this.loading = true;
    this.prepareAssetFile().pipe(
      switchMap(ready => {
        if (!ready) return of(undefined);
        // The id of the file is known now, so the characteristics are made again
        this.setServiceData();
        this.serviceData!.lifecycleStatus = lifecycleStatus;
        return this.servSpecService.postServSpec(this.serviceData as ServiceSpecification_Create);
      }),
    ).subscribe({
      next: created => {
        if (!created) return;
        this.loading = false;
        this.cdr.markForCheck();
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

  private handleError(error: unknown): void {
    console.error(`There was an error while ${this.isUpdate ? 'updating' : 'creating'} the service specification!`, error);
    const key = this.isUpdate ? 'CREATE_SERV_SPEC._update_error' : 'CREATE_SERV_SPEC._create_error';
    this.notificationService.showError(key, { details: errorDetail(error) });
    this.loading = false;
    this.showPublishDraftModal = false;
    this.cdr.markForCheck();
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
    (this.datasetMode ? this.datasetService.remove(this.serv!.id!) : this.servSpecService.deleteServSpec(this.serv!.id!)).subscribe({
      next: () => {
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('UPDATE_SERV_SPEC._delete_success');
        this.leaveAllowed = true;
        this.goBack(this.serv?.lifecycleStatus);
      },
      error: (error: unknown) => {
        console.error('There was an error while deleting the service specification!', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_SERV_SPEC._delete_error', { details: errorDetail(error) });
      },
    });
  }

  private publishService(): void {
    this.loading = true;
    this.servSpecService.updateServSpec({ lifecycleStatus: 'Launched' }, this.serv!.id!).subscribe({
      next: () => {
        this.loading = false;
        this.serv!.lifecycleStatus = 'Launched';
        this.generalForm.patchValue({ lifecycleStatus: 'Launched' });
        this.cdr.markForCheck();
        this.notificationService.showSuccess('UPDATE_SERV_SPEC._publish_success');
      },
      error: (error: unknown) => {
        console.error('There was an error while publishing the service specification!', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_SERV_SPEC._publish_error', { details: errorDetail(error) });
      },
    });
  }

}
