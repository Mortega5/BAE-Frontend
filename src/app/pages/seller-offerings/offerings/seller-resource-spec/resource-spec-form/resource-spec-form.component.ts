import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { initFlowbite } from 'flowbite';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { FormField } from 'src/app/models/formFields/form-field.model';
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
import { softwareResourceExtras } from 'src/app/shared/forms/software-package-config/software-resource-payload';
import { SoftwarePackageConfigComponent } from 'src/app/shared/forms/software-package-config/software-package-config.component';
import { PackageDeploymentComponent } from 'src/app/shared/forms/package-deployment/package-deployment';
import { createSchemaForm, SchemaFormGroup } from 'src/app/shared/json-schema/schema-form-group';
import { SchemaRegistryService } from 'src/app/shared/json-schema/schema-registry.service';
import { chooseSchema, documentValidates, SchemaChoice } from 'src/app/shared/json-schema/schema-version';
import { deploymentProfile } from 'src/app/models/deployment-profiles';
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

/** The model's value type for the deploymentDefinition characteristic. Older packages used 'deployment'. */
const DEPLOYMENT_DEFINITION_VALUE_TYPE = 'DeploymentDefinition';

function isDeploymentDefinitionChar(char: SoftwareCharacteristic): boolean {
  return char.name === 'deploymentDefinition'
    || ['deployment', 'deploymentdefinition'].includes(char.valueType?.toLowerCase() ?? '');
}

const GENERAL_FORM_FIELDS_CREATE: FormField[] = [
  { type: 'string', name: 'name', label: 'CREATE_RES_SPEC._name', required: true, maxLength: 100, dataCy: 'resSpecName', placeholder: 'CREATE_RES_SPEC._name_placeholder' },
  { type: 'select', name: 'baseTemplate', label: 'CREATE_RES_SPEC._base_template', options: BASE_TEMPLATE_OPTIONS },
  { type: 'markdownTextarea', name: 'description', label: 'CREATE_RES_SPEC._description', placeholder: 'CREATE_RES_SPEC._description_placeholder' },
];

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
    const key = `${this.isUpdate}|${options.length}`;
    if (this.generalFieldsKey !== key) {
      this.generalFieldsKey = key;
      this.generalFieldsCache = fields.map(field => field.name === 'baseTemplate' ? { ...field, options } as FormField : field);
    }
    return this.generalFieldsCache;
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

  deploymentForm: SchemaFormGroup | null = null;
  deploymentInitialValue?: SoftwareDeploymentDefinition;
  private originalDeploymentChar: SoftwareCharacteristic | null = null;
  /** The `@schemaLocation` the deployment step opens with: the stored one, then the one it chose. */
  deploymentSchemaLocation?: string;
  /** Schema version for resending the stored definition when the step is not opened. */
  private storedDeploymentChoice?: SchemaChoice;
  /** The stored definition cannot be edited here (unknown schema) and is resent as it is. */
  deploymentReadOnly = false;

  get requiresPackageDeployment(): boolean {
    const type = this.isUpdate ? this.res?.['@type'] : this.generalForm.value.baseTemplate;
    return type === 'SoftwareSpecification';
  }

  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    baseTemplate: new FormControl(''),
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
    private schemaRegistry: SchemaRegistryService,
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

    if (type === 'SoftwareSpecification') this.templateConfigForm.patchValue(this.res);

    if (type === 'SoftwareSpecification') {
      const packageId = (this.res as SoftwareSpecification).softwareSupportPackage?.id;
      if (packageId) {
        this.resSpecService.getSoftwareSupportPackage(packageId)
          .subscribe(pkg => {
            const pkgChars = (pkg.resourceCharacteristic ?? []) as SoftwareCharacteristic[];
            const found = pkgChars.find(isDeploymentDefinitionChar);
            // The broker may round-trip the value as a one-element array.
            const raw = (found as any)?.value;
            const value = Array.isArray(raw) ? raw[0] : raw;
            this.originalDeploymentChar = found ? { ...found, value } as SoftwareCharacteristic : null;
            this.deploymentInitialValue = value as SoftwareDeploymentDefinition | undefined;
            this.deploymentSchemaLocation = (found as any)?.['@schemaLocation'];
            if (found && value) this.chooseStoredDeploymentSchema(value);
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
    if (this.isUpdate) {
      return this.generalForm.dirty || this.templateConfigForm.dirty || !!this.deploymentForm?.dirty
      || JSON.stringify(this.prodChars ?? []) !== this.loadedCharsSnapshot;
    }
    return this.generalForm.dirty || this.templateConfigForm.dirty || !!this.deploymentForm?.dirty
      || this.prodChars.length > 0;
  }

  get canSaveDraft(): boolean {
    return !this.loading && this.generalValid
      && (!this.requiresPackageDeployment || this.deploymentReadOnly || !!this.deploymentForm?.valid);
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

  /** Picks the version the stored definition is resent in if the deployment step is never opened. */
  private chooseStoredDeploymentSchema(value: Record<string, unknown>): void {
    chooseSchema(this.schemaRegistry, environment.DEPLOYMENT_SCHEMA_LOCATION, this.deploymentSchemaLocation,
      loaded => documentValidates(loaded, value))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: choice => {
          this.storedDeploymentChoice = choice;
          this.deploymentReadOnly = !!choice.readOnlyReason;
        },
        error: error => console.error('Could not load the deployment schema', error),
      });
  }

  onDeploymentReadOnly(): void {
    this.deploymentReadOnly = true;
  }

  onDeploymentFormReady(form: SchemaFormGroup): void {
    this.deploymentForm = form;
    this.deploymentReadOnly = false;
    // Reopening the step must not pick a version again: it keeps editing in this one.
    this.deploymentSchemaLocation = form.schemaUrl;
    // The step is destroyed when the user moves away, so keep the latest value to re-seed the next instance.
    form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
      if (this.deploymentForm === form) this.deploymentInitialValue = structuredClone(form.schemaValue()) as unknown as SoftwareDeploymentDefinition;
    });
    if (form.pristine && this.deploymentInitialValue && !this.isUpdate) form.markAsDirty();
  }

  /**
   * Prepares a stored deploymentDefinition for resending when the deployment step was not opened.
   *
   * - Read-only (its schema is not one this form can load): kept as stored. It is not sent at all
   *   (see buildDeploymentCharacteristics); this copy only feeds the declared spec characteristics.
   * - Otherwise it is read through the form of the version {@link chooseSchema} picked and stamped
   *   with that version. That is what the form would have saved: it unwraps the one-element arrays
   *   the broker returns (`values`), and drops what the schema does not describe, such as the release
   *   identity older packages carry, which the API now rejects.
   * - Before the version is known (the schema is still loading), the release identity is dropped and
   *   the arrays unwrapped by hand, and the current version is stamped.
   *
   * The original characteristic is left untouched — only the copy sent to the API is migrated.
   */
  private migrateStoredDefinition(char: SoftwareCharacteristic): any {
    const choice = this.storedDeploymentChoice;
    if (choice?.readOnlyReason) return { ...(char as any) };

    const definition = (char as any).value as SoftwareDeploymentDefinition | undefined;
    let value: SoftwareDeploymentDefinition | undefined;
    if (definition && choice?.loaded) {
      value = createSchemaForm(choice.loaded, structuredClone(definition) as any).schemaValue() as unknown as SoftwareDeploymentDefinition;
    } else if (definition) {
      const { releaseName, namespace, ...rest } = (definition.properties ?? {}) as Record<string, any>;
      for (const key of Object.keys(rest)) {
        if (Array.isArray(rest[key]) && rest[key].length === 1 && typeof rest[key][0] === 'string') rest[key] = rest[key][0];
      }
      value = { ...definition, properties: rest };
    }
    return {
      ...(char as any),
      valueType: DEPLOYMENT_DEFINITION_VALUE_TYPE,
      value,
      '@schemaLocation': choice?.url ?? environment.DEPLOYMENT_SCHEMA_LOCATION,
    };
  }

  /** The deploymentDefinition being saved: the form's when the step was opened, the stored one otherwise. */
  private currentDeploymentDefinition(): { char: any; value: SoftwareDeploymentDefinition } | undefined {
    if (this.deploymentForm) {
      const value = this.deploymentForm.schemaValue() as unknown as SoftwareDeploymentDefinition;
      return {
        value,
        char: {
          name: 'deploymentDefinition',
          valueType: DEPLOYMENT_DEFINITION_VALUE_TYPE,
          value,
          '@schemaLocation': this.deploymentForm.schemaUrl ?? environment.DEPLOYMENT_SCHEMA_LOCATION,
        },
      };
    }
    if (this.originalDeploymentChar) {
      // The deployment step renders lazily, so editing a spec without opening it leaves no form to
      // read. Resend what was stored — migrated, or the save fails on a field the user never saw.
      const char = this.migrateStoredDefinition(this.originalDeploymentChar);
      return { char, value: char.value as SoftwareDeploymentDefinition };
    }
    return undefined;
  }

  /** "Package Deployment" step characteristics — deploymentDefinition, artifactType and
   * requiredEnvironmentType. These go under `resourceCharacteristic` (the Resource-instance field),
   * not the spec's own `resourceSpecCharacteristic`: the proxy moves them onto the software support
   * package resource automatically, for both create and update. */
  private buildDeploymentCharacteristics(): any[] {
    if (!this.requiresPackageDeployment) return [];
    // A definition this form cannot edit is not sent at all: the proxy writes resourceCharacteristic
    // over the whole package, so resending only the definition would drop the package's other
    // characteristics, and the proxy cannot validate a schema it does not know either.
    if (this.deploymentReadOnly) return [];
    const current = this.currentDeploymentDefinition();
    if (!current) return [];

    const chars: any[] = [current.char];
    const profile = deploymentProfile(current.value);
    if (profile) {
      chars.push(
        { name: 'artifactType', valueType: 'string', value: profile.artifactType(current.value) },
        { name: 'requiredEnvironmentType', valueType: 'string', value: profile.requiredEnvironmentType },
      );
    }
    return chars;
  }

  /** The user's characteristics plus the deployment-time ones the deployment type requires
   * (deploymentName, namespace, ...). Existing ones are never replaced or removed. */
  private buildSpecCharacteristics(): ResourceSpecificationCharacteristic[] {
    const current = this.requiresPackageDeployment ? this.currentDeploymentDefinition() : undefined;
    const required = deploymentProfile(current?.value)?.specCharacteristics(current!.value) ?? [];
    const declared = new Set(this.prodChars.map(c => c.name));
    return [
      ...this.prodChars,
      ...required.filter(c => !declared.has(c.name)) as ResourceSpecificationCharacteristic[],
    ];
  }

  private prepareData(): void {
    if (!this.generalForm.value.name) return;

    // Creating a software takes its package and configuration from the shared payload below; updating resends what is stored when it was not opened
    const deploymentChars = this.isUpdate ? this.buildDeploymentCharacteristics() : [];

    this.resourceData = Object.assign({}, {
      name: this.generalForm.value.name,
      description: this.generalForm.value.description ?? '',
      lifecycleStatus: this.generalForm.value.lifecycleStatus ?? 'Active',
      resourceSpecCharacteristic: this.buildSpecCharacteristics(),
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
      Object.assign(this.resourceData as object, softwareResourceExtras(this.deploymentForm.schemaValue() as unknown as SoftwareDeploymentDefinition, this.templateConfigForm.value));
    }
  }

  save(): void {
    this.prepareData();
    if (this.isUpdate) {
      this.loading = true;
      this.resSpecService.updateResSpec(this.resourceData as ResourceSpecification_Update, this.res.id, this.res?.['@type'] as ResourceSpecType)
        .subscribe({
          next: () => {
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
    (this.resourceData as any).lifecycleStatus = lifecycleStatus;
    this.loading = true;
    this.resSpecService.postResSpec(this.resourceData as ResourceSpecification_Create, (this.resourceData as any)?.['@type'] as ResourceSpecType)
      .subscribe({
        next: created => {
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
    if (this.currentStepId === 'packageDeployment') {
      return !this.requiresPackageDeployment || this.deploymentReadOnly || (this.deploymentForm?.valid ?? false);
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
