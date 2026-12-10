import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { initFlowbite } from 'flowbite';
import { catchError, map, Observable, of, Subject, switchMap } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AssetType } from 'src/app/models/asset-type.model';
import { FormField, SelectableFormField } from 'src/app/models/formFields/form-field.model';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';
import { AssetTypeDetailsComponent } from 'src/app/shared/forms/asset-type-details/asset-type-details.component';
import { AssetTypeDetails, RESOURCE_ASSET_KIND } from 'src/app/shared/forms/asset-type-details/asset-type-details.model';
import { components } from 'src/app/models/resource-catalog';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { belongsToParty } from 'src/app/shared/session-ownership.util';
import { ResourceSpecServiceService, ResourceSpecType } from 'src/app/services/resource-spec-service.service';
import { BadgeComponent, BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { NotFoundStateComponent } from 'src/app/shared/not-found-state/not-found-state.component';
import { CharacteristicItem, CharacteristicsEditorComponent } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { SoftwarePackageConfigComponent } from 'src/app/shared/forms/software-package-config/software-package-config.component';
import { artifactTypeOf, deploymentCharacteristics, softwareResourceExtras } from 'src/app/shared/forms/software-package-config/software-resource-payload';
import { StepperComponent, StepChangedEvent } from 'src/app/shared/stepper/stepper.component';
import { StepperStepDirective } from 'src/app/shared/stepper/stepper-step.directive';
import { noWhitespaceValidator } from 'src/app/validators/validators';
import { environment } from 'src/environments/environment';
import { SOFTWARE_CONFIG_FIELDS } from '../../../../../models/formFields/software-resource-fields';
import { SoftwareCharacteristic, SoftwareDeploymentDefinition, SoftwareSpecification } from '../../../../../models/software.model';
import { CharValueType } from '../../../../../shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { lifecycleTabParams } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';

import { AlertComponent } from 'src/app/shared/alert/alert.component';
type ResourceSpecification_Create = components['schemas']['ResourceSpecification_Create'];
type ResourceSpecification_Update = components['schemas']['ResourceSpecification_Update'];
type CharacteristicValueSpecification = components['schemas']['ResourceSpecificationCharacteristicValue'];
type ResourceSpecificationCharacteristic = components['schemas']['ResourceSpecificationCharacteristic'];

const BASE_TEMPLATE_OPTIONS = [
  { value: '', label: 'None' },
  { value: 'SoftwareSpecification', label: 'Software Specification' },
  // Software Support Packages are now authored inline via the "Package Deployment" step
  // when creating a SoftwareSpecification, not as their own resource spec type.
  // { value: 'SoftwareSupportPackageSpecification', label: 'Software Support Package Specification' },
];


const GENERAL_FORM_FIELDS_CREATE: FormField[] = [
  { type: 'string', name: 'name', label: 'CREATE_RES_SPEC._name', required: true, maxLength: 100, dataCy: 'resSpecName', placeholder: 'CREATE_RES_SPEC._name_placeholder' },
  { type: 'select', name: 'baseTemplate', label: 'CREATE_RES_SPEC._base_template', options: BASE_TEMPLATE_OPTIONS },
  { type: 'markdownTextarea', name: 'description', label: 'CREATE_RES_SPEC._description', placeholder: 'CREATE_RES_SPEC._description_placeholder' },
];

/** The type of asset (plugin) the resource is of, when the platform has any: it is made with the options that are installed. */
const RESOURCE_TYPE_FIELD: SelectableFormField = { type: 'select', name: 'resourceType', label: 'CREATE_RES_SPEC._resource_type', options: [], dataCy: 'resSpecType' };

const GENERAL_FORM_FIELDS_UPDATE: FormField[] = [
  { type: 'string', name: 'name', label: 'UPDATE_RES_SPEC._name', required: true, maxLength: 100, dataCy: 'resSpecName', placeholder: 'CREATE_RES_SPEC._name_placeholder' },
  { type: 'select', name: 'baseTemplate', label: 'CREATE_RES_SPEC._base_template', readonly: true, options: BASE_TEMPLATE_OPTIONS },
  { type: 'markdownTextarea', name: 'description', label: 'UPDATE_RES_SPEC._description', placeholder: 'CREATE_RES_SPEC._description_placeholder' },
];

@Component({
  selector: 'app-resource-spec-form',
  standalone: true,
  imports: [
    AlertComponent,
    TranslateModule,
    ButtonComponent,
    BadgeComponent,
    NotFoundStateComponent,
    StepperComponent,
    StepperStepDirective,
    DynamicFormComponent,
    AssetTypeDetailsComponent,
    CharacteristicsEditorComponent,
    SoftwarePackageConfigComponent,
    ConfirmModalComponent,
    UnsavedChangesModalComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './resource-spec-form.component.html',

})
export class ResourceSpecFormComponent implements OnInit, OnDestroy, LeaveConfirmable {
  /** True when embedded inside another flow (e.g. the product spec form's resource picker)
   * instead of routed to as its own page — swaps navigating away for emitting `created`. */
  @Input() embedded = false;
  @Output() created = new EventEmitter<any>();
  /** Only emitted in embedded mode, when the seller backs out instead of creating one. */
  @Output() cancelled = new EventEmitter<void>();

  mode: 'create' | 'update' = 'create';
  res?: any;

  get isUpdate(): boolean { return this.mode === 'update'; }
  get i18nPrefix(): string { return this.isUpdate ? 'UPDATE_RES_SPEC' : 'CREATE_RES_SPEC'; }
  /** Updating: the spec is still being fetched, so nothing is rendered yet (a create-shaped form would flash). */
  loadingRes = false;
  get notFound(): boolean { return this.isUpdate && !this.loadingRes && !this.res; }
  get isDraft(): boolean { return this.res?.lifecycleStatus === 'Active'; }

  partyId: any = '';

  resourceData: ResourceSpecification_Create | ResourceSpecification_Update | undefined;

  currentStep = 0;
  currentStepId = 'general'
  get generalFormFields(): FormField[] {
    const fields = this.isUpdate ? GENERAL_FORM_FIELDS_UPDATE : GENERAL_FORM_FIELDS_CREATE;
    const options = this.templateOptions;
    const typeAvailable = this.typeSelectAvailable;
    const key = `${this.isUpdate}|${options.length}|${typeAvailable}|${this.assetTypesVersion}`;
    if (this.generalFieldsKey !== key) {
      this.generalFieldsKey = key;
      const base = fields.map(field => field.name === 'baseTemplate' ? { ...field, options } as FormField : field);
      // The type goes before the description, which is the last of the fields
      const typeField: SelectableFormField = {
        ...RESOURCE_TYPE_FIELD,
        readonly: this.isUpdate,
        options: [{ value: '', label: 'CREATE_RES_SPEC._resource_type_none' }, ...this.assetTypes.filter(type => !!type.categoryId).map(type => ({ value: type.id, label: type.name }))],
      };
      this.generalFieldsCache = typeAvailable
        ? [...base.filter(field => field.name !== 'description'), typeField, ...base.filter(field => field.name === 'description')]
        : base;
    }
    return this.generalFieldsCache;
  }

  /** The type of asset is chosen for a plain resource: a software has its own package to deploy. */
  private get typeSelectAvailable(): boolean {
    return this.assetTypes.some(type => !!type.categoryId) && !this.requiresPackageDeployment;
  }

  /** What the plugin the resource is of asks for (a file, fields), once a type is chosen. */
  readonly assetDetails = new AssetTypeDetails(RESOURCE_ASSET_KIND);
  /** The types of asset that a resource can be of. A new array each time they are loaded, so the field of the type is made again. */
  assetTypes: AssetType[] = [];
  private assetTypesVersion = 0;

  /** The resource is of a type of asset: it has a step for what the plugin needs. */
  get pluginMode(): boolean {
    return !!this.assetDetails.type && !this.requiresPackageDeployment;
  }

  private generalFieldsKey = '';
  private generalFieldsCache: FormField[] = [];

  private get templateOptions() {
    return BASE_TEMPLATE_OPTIONS;
  }
  get generalValid(): boolean {
    return this.generalForm.valid;
  }

  /** The optional configuration of a software, shown inside the package deployment step. It is kept here so that it survives leaving the step. */
  templateConfigForm: FormGroup = buildFormGroup(SOFTWARE_CONFIG_FIELDS);

  deploymentForm: FormGroup | null = null;
  deploymentInitialValue?: SoftwareDeploymentDefinition;
  private originalDeploymentChar: SoftwareCharacteristic | null = null;

  get requiresPackageDeployment(): boolean {
    const type = this.isUpdate ? this.res?.['@type'] : this.generalForm.value.baseTemplate;
    return type === 'SoftwareSpecification';
  }

  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    baseTemplate: new FormControl(''),
    resourceType: new FormControl(''),
    lifecycleStatus: new FormControl('Active'),
    description: new FormControl('', Validators.maxLength(100000)),
  });

  prodChars: ResourceSpecificationCharacteristic[] = [];
  characteristicItems: CharacteristicItem[] = [];

  showPublishDraftModal = false;
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;
  /** Set once the spec is saved, so the navigation back to the list isn't asked about. */
  private leaveAllowed = false;
  /** Characteristics as loaded, to tell an edit apart from an untouched spec. */
  private loadedCharsSnapshot = '[]';
  showDeleteConfirm = false;
  showPublishConfirm = false;
  loading = false;

  allowedChars: CharValueType[] = ['string', 'number', 'range', 'object'];

  private destroy$ = new Subject<void>();

  constructor(
    private localStorage: LocalStorageService,
    private eventMessage: EventMessageService,
    private resSpecService: ResourceSpecServiceService,
    private route: ActivatedRoute,
    private router: Router,
    private notificationService: NotificationService,
    private translate: TranslateService,
    private attachmentService: AttachmentServiceService,
  ) {
    // Known before the first render, so an update never shows the create form while loading
    this.mode = this.route.snapshot.data?.['mode'] ?? 'create';
    this.loadingRes = this.isUpdate;
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          if (!belongsToParty(this.res, this.partyId)) {
            this.notificationService.showInfo(this.translate.instant('UPDATE_RES_SPEC._wrong_org_notice'));
            this.leaveAllowed = true;
            this.goBack();
          }
        }
      });
  }

  async ngOnInit(): Promise<void> {
    this.initPartyInfo();
    this.mode = this.route.snapshot.data['mode'] ?? 'create';
    this.generalForm.controls.resourceType.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(id => this.onResourceTypeChange(id));
    this.loadAssetTypes();
    if (this.isUpdate) {
      const id = this.route.snapshot.paramMap.get('id')!;
      try {
        this.res = await this.fetchResSpecById(id);
        this.generalForm.get('baseTemplate')!.disable();
        this.populateResInfo();
        initFlowbite();
      } catch (error) {
        console.error('Error loading resource spec', error);
      } finally {
        this.loadingRes = false;
      }
    }

  }

  /** The types of asset that the platform has; with none, or when they cannot be read, the resource is a plain one. */
  private loadAssetTypes(): void {
    this.resSpecService.getAssetTypes().pipe(takeUntil(this.destroy$)).subscribe({
      next: types => {
        this.assetTypes = [...types];
        this.assetTypesVersion++;
        this.restoreAssetType();
      },
      error: () => this.notificationService.showError('CREATE_RES_SPEC._resource_types_error'),
    });
  }

  /** What the specification already has (on update), once both it and the types are known: the type, its file and its fields. */
  private restoreAssetType(): void {
    const saved: any[] = this.res?.resourceSpecCharacteristic ?? [];
    if (!this.isUpdate || saved.length === 0 || this.assetDetails.type) return;
    const category = saved.find(item => item.name?.toLowerCase() === RESOURCE_ASSET_KIND.typeCharacteristic.toLowerCase())?.resourceSpecCharacteristicValue?.[0]?.value;
    const type = this.assetTypes.find(item => !!item.categoryId && item.categoryId === category);
    if (!type) return;
    this.generalForm.controls.resourceType.setValue(type.id, { emitEvent: false });
    this.assetDetails.select(type, saved);
    this.prodChars = this.withoutManaged(saved);
    this.characteristicItems = this.buildCharacteristicItems();
    this.loadedCharsSnapshot = JSON.stringify(this.prodChars);
  }

  /** The type is chosen: what the plugin asks for starts again, and the characteristics that it manages leave the editor. */
  private onResourceTypeChange(id: string | null): void {
    this.assetDetails.select(this.assetTypes.find(type => type.id === id));
    this.prodChars = this.withoutManaged(this.prodChars);
    this.characteristicItems = this.buildCharacteristicItems();
  }

  private withoutManaged(chars: ResourceSpecificationCharacteristic[]): ResourceSpecificationCharacteristic[] {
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
        this.notificationService.showError(error?.status === 413 ? 'CREATE_RES_SPEC._asset_file_size_error' : 'CREATE_RES_SPEC._asset_upload_error', { details: error?.error?.error || error?.error?.message || error?.message });
        this.loading = false;
        return of(false);
      }),
    );
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private async fetchResSpecById(id: string): Promise<any> {
    const primaryType: ResourceSpecType = id.startsWith('urn:ngsi-ld:software-') ? 'SoftwareSpecification' : 'ResourceSpecification';
    const fallbackType: ResourceSpecType = primaryType === 'ResourceSpecification' ? 'SoftwareSpecification' : 'ResourceSpecification';
    try {
      return await this.resSpecService.getResSpecById(id, primaryType);
    } catch {
      return await this.resSpecService.getResSpecById(id, fallbackType);
    }
  }

  private initPartyInfo(): void {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: any }) => element.id == aux.logged_as);
        if (!loggedOrg) return;
        this.partyId = loggedOrg.partyId;
      }
    }
  }

  private populateResInfo(): void {
    const type = (this.res['@baseType'] ? this.res['@type'] : '') as ResourceSpecType;
    this.generalForm.controls['name'].setValue(this.res.name);
    this.generalForm.controls['description'].setValue(this.res.description);
    this.generalForm.controls['baseTemplate'].setValue(this.res['@baseType'] ? this.res['@type'] : '');
    this.generalForm.controls['lifecycleStatus'].setValue(this.res.lifecycleStatus);
    this.prodChars = this.res.resourceSpecCharacteristic ?? [];
    this.characteristicItems = this.buildCharacteristicItems();
    this.loadedCharsSnapshot = JSON.stringify(this.prodChars ?? []);
    this.restoreAssetType();

    if (type === 'SoftwareSpecification') this.templateConfigForm.patchValue(this.res);

    if (type === 'SoftwareSpecification') {
      const packageId = (this.res as SoftwareSpecification).softwareSupportPackage?.id;
      if (packageId) {
        this.resSpecService.getSoftwareSupportPackage(packageId)
          .subscribe(pkg => {
            const pkgChars = (pkg.resourceCharacteristic ?? []) as SoftwareCharacteristic[];
            const found = pkgChars.find(c => c.valueType?.toLowerCase() === 'deployment');
            // The broker may round-trip the value as a one-element array.
            const raw = (found as any)?.value;
            const value = Array.isArray(raw) ? raw[0] : raw;
            this.originalDeploymentChar = found ? { ...found, value } as SoftwareCharacteristic : null;
            this.deploymentInitialValue = value as SoftwareDeploymentDefinition | undefined;
          });
      }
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
        this.prepareData();
        this.saveDraft();
      }
    }) ?? true;
  }

  hasUnsavedChanges(): boolean {
    const detailsChanged = this.pluginMode && (this.assetDetails.fileForm.dirty || this.assetDetails.metadataForm.dirty);
    if (this.isUpdate) {
      return this.generalForm.dirty || this.templateConfigForm.dirty || !!this.deploymentForm?.dirty || detailsChanged
      || JSON.stringify(this.prodChars ?? []) !== this.loadedCharsSnapshot;
    }
    return this.generalForm.dirty || this.templateConfigForm.dirty || !!this.deploymentForm?.dirty || detailsChanged
      || this.prodChars.length > 0;
  }

  get canSaveDraft(): boolean {
    return !this.loading && this.generalValid
      && (!this.requiresPackageDeployment || !!this.deploymentForm?.valid)
      && (!this.pluginMode || this.assetDetails.valid);
  }

  /** Back to the list, on the tab of the status of what was made or changed, when it is known. */
  goBack(status?: string): void {
    if (this.embedded) {
      this.cancelled.emit();
      return;
    }
    this.router.navigate([SellerOfferingsPaths.resourceSpecs.list()], { queryParams: lifecycleTabParams(status) });
  }

  private buildCharacteristicItems(): CharacteristicItem[] {
    return this.prodChars.map(c => ({
      id: c.id,
      name: c.name ?? '',
      description: c.description ?? '',
      configurable: c.configurable ?? false,
      valueType: c.valueType as CharValueType,
      values: (c.resourceSpecCharacteristicValue ?? []) as CharacteristicValueSpecification[],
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
      resourceSpecCharacteristicValue: item.values as CharacteristicValueSpecification[],
    }));
  }

  onDeploymentFormReady(form: FormGroup): void {
    this.deploymentForm = form;
    // The step is destroyed when the user moves away, so keep the latest value to re-seed the next instance.
    form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
      if (this.deploymentForm === form) this.deploymentInitialValue = structuredClone(form.getRawValue());
    });
    if (form.pristine && this.deploymentInitialValue && !this.isUpdate) form.markAsDirty();
  }

  /**
   * Drops the release identity from a stored deploymentDefinition. Packages published before the
   * identity moved to the InstalledSoftware still carry `releaseName` and `namespace` under
   * `properties`, and the API now rejects a deploymentDefinition that declares either. The original
   * characteristic is left untouched — only the copy sent to the API is migrated.
   */
  private stripReleaseIdentity(char: SoftwareCharacteristic): any {
    const definition = (char as any).value as SoftwareDeploymentDefinition | undefined;
    const properties = definition?.properties as Record<string, any> | undefined;
    if (!properties || !('releaseName' in properties || 'namespace' in properties)) return char;

    const { releaseName, namespace, ...rest } = properties;
    return {
      ...(char as any),
      value: { ...definition, properties: rest },
      // The stored pin still points at the gist revision that required releaseName; the migrated
      // value only validates against the current one.
      '@schemaLocation': environment.DEPLOYMENT_SCHEMA_LOCATION,
    };
  }

  /** "Package Deployment" step characteristics — deploymentDefinition + artifactType.
   * These go under `resourceCharacteristic` (the Resource-instance field), not the
   * spec's own `resourceSpecCharacteristic`: the proxy moves them onto the software
   * support package resource automatically, for both create and update. */
  private buildDeploymentCharacteristics(): any[] {
    if (!this.requiresPackageDeployment) return [];

    const chars: any[] = [];
    let deployValue: SoftwareDeploymentDefinition | undefined;

    if (this.deploymentForm) {
      // The package describes WHAT is deployed, never WHERE or under WHICH NAME: the release identity
      // (deploymentName, namespace) is chosen per deployment and lives on the InstalledSoftware.
      deployValue = this.deploymentForm.value;
      chars.push(deploymentCharacteristics(deployValue!)[0]);
    } else if (this.originalDeploymentChar) {
      // The deployment step renders lazily, so editing a spec without opening it leaves no form to
      // read. Resend what was stored — migrated, or the save fails on a field the user never saw.
      const migrated = this.stripReleaseIdentity(this.originalDeploymentChar);
      deployValue = migrated.value as SoftwareDeploymentDefinition;
      chars.push(migrated);
    }

    if (deployValue) {
      chars.push({
        name: 'artifactType',
        valueType: 'string',
        value: artifactTypeOf(deployValue),
      });
    }

    return chars;
  }

  private prepareData(): void {
    if (!this.generalForm.value.name) return;

    // Creating a software takes its package and configuration from the shared payload below; updating resends what is stored when it was not opened
    const deploymentChars = this.isUpdate ? this.buildDeploymentCharacteristics() : [];

    this.resourceData = Object.assign({}, {
      name: this.generalForm.value.name,
      description: this.generalForm.value.description ?? '',
      lifecycleStatus: this.generalForm.value.lifecycleStatus ?? 'Active',
      resourceSpecCharacteristic: this.pluginMode ? this.assetDetails.characteristics(this.prodChars, this.assetDetails.storedFileId) : this.prodChars,
      ...(deploymentChars.length > 0 && { resourceCharacteristic: deploymentChars }),
      ...(!this.isUpdate && {
        relatedParty: [{ id: this.partyId, role: environment.SELLER_ROLE, '@referredType': '' }],
      }),
    }, this.isUpdate && this.requiresPackageDeployment ? this.templateConfigForm.value : {});

    const type = this.isUpdate
      ? this.res?.['@type']
      : this.generalForm.value.baseTemplate;

    const baseType = this.isUpdate
      ? this.res?.['@baseType']
      : type ? 'ResourceSpecification' : undefined;

    if (type) (this.resourceData as any)['@type'] = type;
    if (baseType) (this.resourceData as any)['@baseType'] = baseType;

    // A new software: its package, its configuration and the installed software schema, as the offer form makes them
    if (type === 'SoftwareSpecification' && !this.isUpdate && this.deploymentForm) {
      Object.assign(this.resourceData as object, softwareResourceExtras(this.deploymentForm.value, this.templateConfigForm.value));
    }
  }

  save(): void {
    this.prepareData();
    if (this.isUpdate) {
      this.loading = true;
      this.prepareAssetFile().pipe(
        switchMap(ready => {
          if (!ready) return of(undefined);
          // The id of the file is known now, so the characteristics are made again
          this.prepareData();
          return this.resSpecService.updateResSpec(this.resourceData as ResourceSpecification_Update, this.res.id, this.res?.['@type'] as ResourceSpecType).pipe(map(() => true));
        }),
      ).subscribe({
          next: done => {
            if (!done) return;
            this.loading = false;
            this.notificationService.showSuccess('CREATE_RES_SPEC._update_success');
            this.leaveAllowed = true;
            this.goBack(this.res?.lifecycleStatus);
          },
          error: e => this.handleError(e),
        });
    } else {
      this.showPublishDraftModal = true;
    }
  }

  saveDraft(): void {
    this.createResource('Active');
  }

  publish(): void {
    this.createResource('Launched');
  }

  private createResource(lifecycleStatus: 'Active' | 'Launched'): void {
    if (!this.resourceData) return;
    this.loading = true;
    this.prepareAssetFile().pipe(
      switchMap(ready => {
        if (!ready) return of(undefined);
        // The id of the file is known now, so the characteristics are made again
        this.prepareData();
        (this.resourceData as any).lifecycleStatus = lifecycleStatus;
        return this.resSpecService.postResSpec(this.resourceData as ResourceSpecification_Create, (this.resourceData as any)?.['@type'] as ResourceSpecType);
      }),
    ).subscribe({
        next: created => {
          if (!created) return;
          this.loading = false;
          this.showPublishDraftModal = false;
          this.notificationService.showSuccess('CREATE_RES_SPEC._create_success');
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
    console.error(`There was an error while ${this.isUpdate ? 'updating' : 'creating'} the resource specification!`, error);
    const key = this.isUpdate ? 'CREATE_RES_SPEC._update_error' : 'CREATE_RES_SPEC._create_error';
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
      this.deleteResource();
    }
  }

  onPublishResolved(confirmed: boolean): void {
    this.showPublishConfirm = false;
    if (confirmed) {
      this.publishResource();
    }
  }

  private deleteResource(): void {
    this.loading = true;
    this.resSpecService.deleteResSpec(this.res.id, this.res?.['@type'] as ResourceSpecType).subscribe({
      next: () => {
        this.loading = false;
        this.notificationService.showSuccess('UPDATE_RES_SPEC._delete_success');
        this.leaveAllowed = true;
        this.goBack(this.res?.lifecycleStatus);
      },
      error: (error: any) => {
        console.error('There was an error while deleting the resource specification!', error);
        this.loading = false;
        this.notificationService.showError('UPDATE_RES_SPEC._delete_error', { details: error?.error?.error || error?.error?.message || error?.message });
      },
    });
  }

  private publishResource(): void {
    this.loading = true;
    this.resSpecService.updateResSpec({ lifecycleStatus: 'Launched' }, this.res.id, this.res?.['@type'] as ResourceSpecType).subscribe({
      next: () => {
        this.loading = false;
        this.res.lifecycleStatus = 'Launched';
        this.generalForm.patchValue({ lifecycleStatus: 'Launched' });
        this.notificationService.showSuccess('UPDATE_RES_SPEC._publish_success');
      },
      error: (error: any) => {
        console.error('There was an error while publishing the resource specification!', error);
        this.loading = false;
        this.notificationService.showError('UPDATE_RES_SPEC._publish_error', { details: error?.error?.error || error?.error?.message || error?.message });
      },
    });
  }

  get canAdvance(): boolean {
    if (this.currentStepId === 'general') return this.generalValid;
    if (this.currentStepId === 'plugin') return this.assetDetails.valid;
    if (this.currentStepId === 'packageDeployment') {
      return !this.requiresPackageDeployment || (this.deploymentForm?.valid ?? false);
    }
    return true;
  }

  onStepChanged(event: StepChangedEvent): void {
    this.currentStep = event.step;
    this.currentStepId = event.stepId ?? 'general';
    if (this.currentStepId === 'characteristics' && this.isUpdate) setTimeout(() => initFlowbite(), 100);
    if (event.isLastStep) this.prepareData();
  }
}
