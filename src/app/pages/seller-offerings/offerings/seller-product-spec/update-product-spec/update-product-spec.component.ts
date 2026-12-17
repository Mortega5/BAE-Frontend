import { DSP_ACCESS_FIELDS, DSP_DATA_FIELDS, DSP_PROVISIONING_FIELDS, dspFieldsNamed, withDspContext } from '../dsp-field-context';
import { RevealComponent } from 'src/app/shared/animations/reveal.component';
import { DatePipe, NgClass } from '@angular/common';
import { ChangeDetectorRef, Component, DoCheck, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormControl, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { forkJoin, lastValueFrom, of, Subject } from 'rxjs';
import { HttpEventType, HttpResponse } from '@angular/common/http';
import { catchError, filter, map, takeUntil, tap } from 'rxjs/operators';
import { IconCategory, POPULAR_ICON_CATEGORIES } from 'src/app/config/popular-icons';
import { certifications } from 'src/app/models/certification-standards.const';
import { FormField, SelectOption } from 'src/app/models/formFields/form-field.model';
import { HELM_DEPLOYMENT_CHARACTERISTICS, isHelmDeploymentCharacteristic } from 'src/app/models/helm-deployment-characteristics.const';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import type { AttachmentRefOrValue, BundledProductSpecification, CharacteristicValueSpecification, ProductSpecification, ProductSpecificationCharacteristic, ProductSpecification_Update } from 'src/app/models/tmf/product-catalog';
import type { ResourceSpecification, ResourceSpecificationCharacteristic } from 'src/app/models/tmf/resource-catalog';
import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import type { SoftwareSpecification } from 'src/app/models/tmf/software-catalog';
import { errorDetail } from '../spec-error';
import type { UploadedAttachment } from 'src/app/shared/forms/attachment-upload/attachment-upload.component';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { isSoldKindCharacteristic, productSpecKindOf } from '../product-spec-type';
import { productSpecPathsOf } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { Dataset, datasetReferenceIds, DatasetReplacement, DatasetService, datasetPolicyUid, isExternalDataset } from 'src/app/services/dataset.service';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from "src/app/services/local-storage.service";
import { NotificationService } from 'src/app/services/notification.service';
import { PaginationService } from 'src/app/services/pagination.service';
import { ApiService, buildApiProductCharacteristics, credentialsConfigurationOf, readApiDefinition, withCredentialsConfiguration } from 'src/app/services/api.service';
import { ApiDefinition } from 'src/app/models/api-access.model';
import { CredentialsConfigModel } from 'src/app/shared/forms/credentials-config/credentials-config.model';
import { ApiSourceModel } from '../../seller-apis/api-source/api-source.model';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { extractComplianceLevelFromVcToken } from 'src/app/shared/compliance-credential.utils';
import { BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { CharacteristicItem } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { CharacteristicRole } from 'src/app/shared/forms/spec-characteristics/spec-characteristics';
import { CharacteristicsStepComponent } from '../characteristics-step/characteristics-step.component';
import { characteristicRoleOfStep, characteristicsToItems, dataspaceCharacteristics, editableCharacteristics, replaceCharacteristics } from '../product-spec-characteristics';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';
import { belongsToParty } from 'src/app/shared/session-ownership.util';
import { jsonValidator, noWhitespaceValidator } from 'src/app/validators/validators';
import { environment } from 'src/environments/environment';
import { StepChangedEvent, StepperComponent } from '../../../../../shared/stepper/stepper.component';
import { BlueprintProductFormValue, BlueprintProductFormComponent, OrchestrationStepEmit } from '../blueprint-product-form/blueprint-product-form.component';
import { checkDatasetPolicy, withDatasetPolicy } from '../../seller-datasets/dataset-policy';
import { datasetVisibility } from '../../seller-datasets/dataset-table';
import { DATASET_REPLACE_FIELDS, datasetReplacement, showStoredDataset, DatasetFilePanelComponent } from '../../seller-datasets/dataset-file-panel/dataset-file-panel.component';
import { buildBundleProductColumns } from '../bundle-product-columns';
import { PendingFiles } from '../pending-files';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';
import { buildSpecContentItemColumns, SpecContentItem, SpecContentItemType } from '../spec-content-item-columns';


type ProductSpecFormStep = 'general' | 'productDetails' | 'bundle' | 'compliance' | 'characteristics' | 'resource' | 'service' | 'relationships' | 'faqs' | 'orchestrationPlan' | 'dsp_config' | 'datasets' | 'apis' | 'metadata';

/** What the portal and the proxy also keep in a product specification, which the schema does not declare: the data space asset (externalId) and the blueprint plan. */
type StoredProductSpec = ProductSpecification & { externalId?: string; orchestrationPlan?: { steps: OrchestrationStepEmit[] } };
type ProductSpecUpdateBody = ProductSpecification_Update & { orchestrationPlan?: { steps: OrchestrationStepEmit[] } };

/** A relationship of the product to another one, as listed in the relationships step. */
interface ProdRelationship {
  id?: string;
  href?: string;
  relationshipType?: string;
  name?: string;
  productSpec?: ProductSpecification;
}

interface EndpointUrl { url: string; description: string; name: string; id?: string }

/** One of the compliance standards the seller can attach a document to. */
interface Certification { id?: number; name: string; mandatory?: boolean; domesupported?: boolean }

const DSP_CHARS: string[] = ['endpointUrl', 'upstreamAddress', 'targetSpecification', 'serviceConfiguration', 'credentialsConfig', 'authorizationPolicy', 'transferPath', 'transferType'];

const BASE_TEMPLATE_OPTIONS = [
  { value: '', label: 'None' },
  { value: 'BlueprintProductSpecification', label: 'Blueprint Product Specification' },
];

import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { resourceSpecTypeLabel } from '../../seller-resource-spec/resource-spec-type';
import { lifecycleTabParams } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { ButtonComponent } from '../../../../../shared/button/button.component';
import { BadgeComponent } from '../../../../../shared/badge/badge.component';
import { NotFoundStateComponent } from '../../../../../shared/not-found-state/not-found-state.component';
import { StepperStepDirective } from '../../../../../shared/stepper/stepper-step.directive';
import { DynamicFormComponent } from '../../../../../shared/forms/dynamic-form/dynamic-form.component';
import { AttachmentUploadComponent } from '../../../../../shared/forms/attachment-upload/attachment-upload.component';
import { MarkdownTextareaComponent } from '../../../../../shared/forms/markdown-textarea/markdown-textarea.component';
import { TableInputComponent } from '../../../../../shared/forms/table-input/table-input.component';
import { CredentialsConfigSectionComponent } from '../../../../../shared/forms/credentials-config/credentials-config-section.component';
import { DatasetUploadProgressComponent } from '../../seller-datasets/dataset-upload-progress/dataset-upload-progress.component';
import { ApiSourceComponent } from '../../seller-apis/api-source/api-source.component';
import { PaginatedTableComponent as PaginatedTableComponent_1 } from '../../../../../shared/forms/paginated-table/paginated-table.component';
import { ServiceSpecsPickerComponent } from '../../../../../shared/forms/service-specs-picker/service-specs-picker.component';
import { AlertComponent } from '../../../../../shared/alert/alert.component';
import { LoadingSpinnerComponent } from '../../../../../shared/loading-spinner/loading-spinner.component';
import { ModalComponent } from '../../../../../shared/modal/modal.component';
import { ResourceSpecFormComponent } from '../../seller-resource-spec/resource-spec-form/resource-spec-form.component';
import { UnsavedChangesModalComponent as UnsavedChangesModalComponent_1 } from '../../../../../shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { ConfirmModalComponent } from '../../../../../shared/confirm-modal/confirm-modal.component';
import { ComplianceEvidence, RequestValidationModalComponent } from './request-validation-modal/request-validation-modal.component';
import { IconComponent } from 'src/app/shared/icon/icon.component';
@Component({
    selector: 'update-product-spec',
    templateUrl: './update-product-spec.component.html',
    styleUrl: './update-product-spec.component.css',
    providers: [DatePipe],
    imports: [IconComponent, ButtonComponent, BadgeComponent, NotFoundStateComponent, StepperComponent, StepperStepDirective, DynamicFormComponent, FormsModule, ReactiveFormsModule, AttachmentUploadComponent, MarkdownTextareaComponent, TableInputComponent, DatasetFilePanelComponent, CredentialsConfigSectionComponent, DatasetUploadProgressComponent, ApiSourceComponent, PaginatedTableComponent_1, CharacteristicsStepComponent, ServiceSpecsPickerComponent, AlertComponent, LoadingSpinnerComponent, BlueprintProductFormComponent, NgClass, ModalComponent, ResourceSpecFormComponent, UnsavedChangesModalComponent_1, ConfirmModalComponent, RequestValidationModalComponent, TranslatePipe, RevealComponent]
})
export class UpdateProductSpecComponent implements OnInit, OnDestroy, DoCheck, LeaveConfirmable {
  private api = inject(ApiServiceService);
  private prodSpecService = inject(ProductSpecServiceService);
  private cdr = inject(ChangeDetectorRef);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private resSpecService = inject(ResourceSpecServiceService);
  private paginationService = inject(PaginationService);
  private datePipe = inject(DatePipe);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private translate = inject(TranslateService);
  private notificationService = inject(NotificationService);
  private datasetService = inject(DatasetService);
  private apiAccess = inject(ApiService);


  prod: StoredProductSpec | undefined;

  //PAGE SIZES:
  PROD_SPEC_LIMIT: number = environment.PROD_SPEC_LIMIT;
  DOME_TRUST_LINK: string = environment.DOME_TRUST_LINK;
  BUNDLE_ENABLED: boolean = environment.BUNDLE_ENABLED;
  DATA_SPACE_ENABLED: boolean = environment.DATA_SPACE_ENABLED;
  MAX_FILE_SIZE: number = environment.MAX_FILE_SIZE;

  currentStepId: ProductSpecFormStep = 'general';
  showDspConfigStep = false;
  partyId = '';

  //PRODUCT GENERAL INFO:
  generalForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    brand: new FormControl(''),
    version: new FormControl('0.1', [Validators.required, Validators.pattern('^-?[0-9]\\d*(\\.\\d*(\\.\\d*)?)?$'), noWhitespaceValidator]),
    number: new FormControl(''),
    lifecycleStatus: new FormControl('Active'),
    baseTemplate: new FormControl(''),
    dspCompatible: new FormControl(false),
    description: new FormControl('', Validators.maxLength(100000)),
  });

  //PRODUCT DETAILS INFO (structured description, serialized into a hidden
  // <!--dome:details:start-->...<!--dome:details:end--> fragment appended to description):
  private readonly DETAILS_START = '<!--dome:details:start-->';
  private readonly DETAILS_END = '<!--dome:details:end-->';
  howItWorks = '';
  keyFeatures: SpecContentItem[] = [];
  businessBenefits: { name: string, description: string }[] = [];
  useCases: SpecContentItem[] = [];
  iconCategories: IconCategory[] = POPULAR_ICON_CATEGORIES;
  itemModal: {
    type: 'feature' | 'benefit' | 'usecase' | null,
    name: string,
    description: string,
    icon: string | null,
    editIdx: number | null
  } = { type: null, name: '', description: '', icon: null, editIdx: null };

  readonly featureColumns = this.buildItemColumns('feature');
  readonly benefitColumns = this.buildItemColumns('benefit');
  readonly useCaseColumns = this.buildItemColumns('usecase');

  readonly relationshipColumns: TableColumn<ProdRelationship>[] = [
    { header: 'UPDATE_PROD_SPEC._relationship_type', getValue: (rel: ProdRelationship) => rel.relationshipType },
    {
      header: 'UPDATE_PROD_SPEC._product_name', getValue: (rel: ProdRelationship) => rel.name,
      cellClass: (rel: ProdRelationship) => this.hasLongWord(rel.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'UPDATE_PROD_SPEC._actions', type: 'actions', width: 'w-24',
      actions: [{
        icon: 'trash', tooltip: 'CREATE_PROD_SPEC._delete', dataCy: 'productSpecDeleteRelationship',
        variant: 'danger', onClick: (rel: ProdRelationship) => this.deleteRel(rel),
      }],
    },
  ];

  readonly endpointUrlColumns: TableColumn<EndpointUrl>[] = [
    { header: 'CREATE_PROD_SPEC._dsp_endpoint_url', getValue: (item: EndpointUrl) => item.url, width: 'w-96', cellClass: () => 'break-all' },
    { header: 'CREATE_PROD_SPEC._dsp_endpoint_description', getValue: (item: EndpointUrl) => item.description, cellClass: () => 'break-words' },
    {
      header: 'CREATE_PROD_SPEC._actions', type: 'actions', width: 'w-24',
      actions: [{
        icon: 'trash', tooltip: '_delete', dataCy: 'removeEndpointUrl',
        variant: 'danger',
        onClick: (item: EndpointUrl) => this.removeEndpointUrl(this.endpointUrls.indexOf(item)),
      }],
    },
  ];

  //FAQS INFO:
  faqs: { question: string, answer: string, expanded: boolean }[] = [];
  draggingFaqIdx: number | null = null;
  faqDeleteIdx: number | null = null;

  //DSP CONFIG INFO:
  newEndpointFormFields: FormField[] = [
    { type: 'string', name: 'name', label: 'CREATE_PROD_SPEC._dsp_endpoint_name', placeholder: 'CREATE_PROD_SPEC._dsp_endpoint_name_placeholder', colSpan: 1, dataCy: 'dspEndpointName' },
    { type: 'string', name: 'url', label: 'CREATE_PROD_SPEC._dsp_endpoint_url', required: true, placeholder: 'CREATE_PROD_SPEC._dsp_endpoint_url_placeholder', colSpan: 1, dataCy: 'dspEndpointUrl' },
    { type: 'textarea', name: 'description', label: 'CREATE_PROD_SPEC._dsp_endpoint_description', required: true, placeholder: 'CREATE_PROD_SPEC._dsp_endpoint_description_placeholder', rows: 3, maxLength: 100000, colSpan: 2, dataCy: 'dspEndpointDescription' },
  ];
  newEndpointForm = buildFormGroup(this.newEndpointFormFields);
  endpointUrls: EndpointUrl[] = [];
  readonly transferTypes: SelectOption[] = [
    { value: 'HttpData-PULL', label: 'HttpData-PULL' },
    { value: 'HttpData-PUSH', label: 'HttpData-PUSH' }
  ];
  dspConfigForm = new FormGroup({
    upstreamAddress: new FormControl('', [Validators.required]),
    transferPath: new FormControl(''),
    transferType: new FormControl('HttpData-PULL', [Validators.required]),
    targetSpecification: new FormControl('', [Validators.required, jsonValidator]),
    serviceConfiguration: new FormControl('', [Validators.required, jsonValidator]),
    credentialsConfig: new FormControl('', [Validators.required, jsonValidator]),
    policyConfig: new FormControl('', [Validators.required, jsonValidator]),
  });

  //CHARS INFO
  prodChars: ProductSpecificationCharacteristic[] = [];
  characteristicItems: CharacteristicItem[] = [];
  /** The names of the characteristics the current step does not edit: a name is one for the whole product specification. */
  otherCharacteristicNames: string[] = [];
  /** The characteristics of the data space configuration, in their own table of the configuration options step, and the names the rest has. */
  dataspaceItems: CharacteristicItem[] = [];
  dataspaceOtherNames: string[] = [];
  finishChars: ProductSpecificationCharacteristic[] = [];

  //BUNDLE INFO:
  bundleChecked = false;
  //final selected products inside bundle
  prodSpecsBundle: BundledProductSpecification[] = [];
  readonly bundleColumns = buildBundleProductColumns();
  fetchBundleProdSpecs = (params: PageRequest): Promise<PageResult<ProductSpecification>> =>
    this.prodSpecService.getProdSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId, undefined);

  //COMPLIANCE PROFILE INFO:
  availableISOS: Certification[] = [];
  selectedISOS: ComplianceEvidence[] = [];
  additionalISOS: ComplianceEvidence[] = [];
  private readonly attachmentService = inject(AttachmentServiceService);
  /** The compliance files that were picked and are uploaded when the product is saved. */
  private readonly pendingCompliance = new PendingFiles();
  verifiedISO: string[] = [];
  complianceLevel = 'NL';
  complianceVC: unknown = null;
  complianceVCId = '';
  showRequestValidationModal = false;
  selfAtt: ProductSpecificationCharacteristic | null | undefined;
  checkExistingSelfAtt = false;
  initialComplianceEvidenceSignature = '';

  //SERVICE INFO:
  selectedServiceSpecs: ServiceSpecification[] = [];
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;
  /** Set once the spec is saved or deleted, so the navigation back to the list isn't asked about. */
  private leaveAllowed = false;
  /** Everything editable outside generalForm, as loaded, to tell an edit apart from an untouched spec. */
  private initialEditSignature = '';

  /** The API the product sells, shown and not edited. */
  apiColumns: TableColumn<{ id?: string; name?: string }>[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: item => item.name ?? item.id ?? '-' },
  ];

  //RESOURCE INFO:
  defaultResSort: TableSort = { key: 'lastUpdate', direction: 'desc' };
  selectedResourceSpecs: ResourceSpecification[] = [];
  showCreateResourceSpecModal = false;
  @ViewChild('resourceSpecsTable') private resourceSpecsTable?: PaginatedTableComponent;
  resColumns: TableColumn<ResourceSpecification>[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: (item: ResourceSpecification) => item.name ?? '-', sortKey: 'name' },
    { header: 'CREATE_PROD_SPEC._type', getValue: (item: ResourceSpecification) => resourceSpecTypeLabel(item), hideOnMobile: true, type: 'badge' },
    { header: 'CREATE_PROD_SPEC._status', getValue: (item: ResourceSpecification) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-[140px]', type: 'status-badge', getStatus: (item: ResourceSpecification) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''), sortKey: 'lifecycleStatus' },
    { header: 'CREATE_PROD_SPEC._last_update', getValue: (item: ResourceSpecification) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-[200px]', sortKey: 'lastUpdate' },
  ];

  //RELATIONSHIPS INFO:
  showCreateRel = false;
  prodSpecRelPage = 0;
  prodSpecRelPageCheck = false;
  loadingprodSpecRel = false;
  loadingprodSpecRel_more = false;
  prodSpecRels: ProductSpecification[] = [];
  nextProdSpecRels: ProductSpecification[] = [];
  //Final relationships
  prodRelationships: ProdRelationship[] = [];

  relFormFields: FormField[] = [
    {
      type: 'select',
      name: 'relType',
      label: 'UPDATE_PROD_SPEC._relationship_type',
      required: true,
      defaultValue: 'migration',
      options: [
        { value: 'migration', label: 'Migration' },
        { value: 'dependency', label: 'Dependency' },
        { value: 'exclusivity', label: 'Exclusivity' },
        { value: 'substitution', label: 'Substitution' },
      ],
    } as FormField,
    {
      type: 'table',
      name: 'prodSpec',
      label: 'UPDATE_PROD_SPEC._product_name',
      required: true,
      multiple: false,
      items: [],
      columns: [
        { header: 'CREATE_PROD_SPEC._name', getValue: (item: ProductSpecification) => item.name ?? '-' },
        { header: 'CREATE_PROD_SPEC._type', getValue: (item: ProductSpecification) => item.isBundle ? 'CREATE_PROD_SPEC._bundle' : 'CREATE_PROD_SPEC._simple', width: 'w-28' },
        { header: 'CREATE_PROD_SPEC._last_update', getValue: (item: ProductSpecification) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-52' },
      ],
    } as FormField,
  ];
  relForm = buildFormGroup(this.relFormFields);

  //ATTACHMENT INFO
  prodAttachments: AttachmentRefOrValue[] = [];
  /** Optional product image, stored as the 'Profile Picture' attachment the rest of the app reads. */
  prodImage: AttachmentRefOrValue | null = null;

  //FINAL PRODUCT USING API CALL STRUCTURE
  productSpecToUpdate: ProductSpecUpdateBody | undefined;

  showDeleteConfirm = false;
  showPublishConfirm = false;
  loading = false;

  get notFound(): boolean {
    return !this.loading && !this.prod;
  }

  get isDraft(): boolean {
    return this.prod?.lifecycleStatus === 'Active';
  }

  blueprintConfig: BlueprintProductFormValue;

  private destroy$ = new Subject<void>();
  /** The compliance step's two uploads, as app-dynamic-form attachment fields. Filled from the
   * self-attestation/additional-certificate state when the step opens; edits flow back through
   * onSelfAttestationChange/onComplianceAttachmentsChange. */
  readonly complianceFields: FormField[] = [
    {
      type: 'attachment', name: 'selfAttestation', label: 'CREATE_PROD_SPEC._upload_self_attestation',
      accept: '.pdf,.doc,.docx', deferUpload: true, hint: 'CREATE_PROD_SPEC._compliance_panel_desc', dataCy: 'productSpecSelfAttestation'
    },
    {
      type: 'attachment', name: 'additionalAttachments', label: 'CREATE_PROD_SPEC._additional_attachments',
      accept: '.pdf,.doc,.docx', multiple: true, deferUpload: true, dataCy: 'productSpecComplianceAttachments'
    },
  ];
  readonly complianceForm = buildFormGroup(this.complianceFields);
  /** Rendered as two forms so the existing certifications list sits between them. */
  readonly selfAttestationFields = [this.complianceFields[0]];
  readonly additionalAttachmentFields = [this.complianceFields[1]];

  /** The TMF template (@type) of the spec; "dataset" is only a label for dataset products, which have none. */
  get templateName(): string {
    const value = this.generalForm.get('baseTemplate')?.value || '';
    return value === 'dataset' ? '' : value;
  }

  /** A product selling an API: marked by a characteristic of value type `api`. Like a dataset one, what it sells is not edited here. */
  get apiMode(): boolean {
    return (this.prod?.productSpecCharacteristic ?? []).some((char: ProductSpecificationCharacteristic) => char.valueType === 'api');
  }

  //API mode: the API the product sells is edited here: where it is served from, its operations and the credentials its buyers present.
  readonly apiSource = new ApiSourceModel(undefined, environment.DATA_SPACE_ENABLED);
  /** The API as it was loaded: what an edit is compared with, and the id of its service specification. */
  private storedApi?: { id: string; definition: ApiDefinition };
  private loadedApiSnapshot = '';
  /** The credentials configuration of the product asks for the data space configuration, like in the forms that make the API. */
  readonly credentialsEnabled = environment.DATA_SPACE_ENABLED;

  private get apiSnapshot(): string {
    return JSON.stringify([this.apiSource.connection(), this.apiSource.operations, this.apiSource.credentialsText]);
  }

  /** What the seller changed in the API itself: its address or its operations. */
  private get apiDefinitionChanged(): boolean {
    if (!this.storedApi) return false;
    const { definition } = this.storedApi;
    const norm = (operations: ApiDefinition['operations']) => JSON.stringify(operations.map(o => ({ ...o, description: o.description ?? '' })));
    return this.apiSource.connection().url !== (definition.url ?? '')
      || (this.apiSource.connection().openApiUrl ?? '') !== (definition.openApiUrl ?? '')
      || norm(this.apiSource.operations) !== norm(definition.operations);
  }

  /** The API the product sells and its credentials configuration, read into the form. */
  private async loadApi(): Promise<void> {
    const id = this.prod?.serviceSpecification?.[0]?.id;
    if (!id) return;
    try {
      const definition = readApiDefinition(await this.apiAccess.get(id));
      this.storedApi = { id, definition };
      this.apiSource.patchConnection(definition);
      this.apiSource.operations = definition.operations;
      this.apiSource.setCredentials(credentialsConfigurationOf(this.prod));
      this.loadedApiSnapshot = this.apiSnapshot;
    } catch (error) {
      this.notificationService.showError('API_ACCESS._load_error', { details: errorDetail(error) });
    }
  }

  /** The characteristics of the product of a dataset with the credentials configuration the seller left in the dataset step. */
  private withDatasetCredentials(characteristics: ProductSpecificationCharacteristic[]): ProductSpecificationCharacteristic[] {
    return this.datasetMode && this.credentialsEnabled && this.isDraft ? withCredentialsConfiguration(characteristics, this.datasetCredentials.text) : characteristics;
  }

  /** The characteristics of the product of an API: its mark and the policy, which the portal rewrites from the API as it is now, and the
   * credentials configuration the seller left, followed by the other characteristics as they are. */
  private withApiCharacteristics(characteristics: ProductSpecificationCharacteristic[]): ProductSpecificationCharacteristic[] {
    // A published API keeps its policies and credentials as they are
    if (!this.apiMode || !this.storedApi || !this.isDraft) return characteristics;
    const edited: ApiDefinition = { ...this.storedApi.definition, ...this.apiSource.connection(), operations: this.apiSource.operations };
    const others = characteristics.filter(c => !isSoldKindCharacteristic(c));
    const withCredentials = this.credentialsEnabled ? withCredentialsConfiguration(others, this.apiSource.credentialsText) : others;
    return [...buildApiProductCharacteristics(this.storedApi.id, edited), ...withCredentials];
  }

  /** The text of the title and the button: what is edited, a dataset spec, an API spec or a blueprint spec, or a plain product spec. */
  get specTitleKey(): string {
    const kind = productSpecKindOf(this.prod) ?? this.route.snapshot.data?.['kind'];
    return kind ? `UPDATE_PROD_SPEC._update_spec_${kind}` : 'UPDATE_PROD_SPEC._update_spec';
  }

  /** A blueprint product: its orchestration plan and the products it depends on replace the resources and services. */
  get blueprintMode(): boolean {
    return this.templateName === 'BlueprintProductSpecification';
  }

  /** A product of a kind (dataset, API or blueprint): what it sells is shown, and its characteristics are the metadata the seller adds. */
  get kindMode(): boolean {
    return this.datasetMode || this.apiMode || this.blueprintMode;
  }

  //DATASETS (a product selling datasets):
  /** The proxy refuses changes to what a dataset product sells, so those editors are replaced by a read-only list. */
  get datasetMode(): boolean {
    return (this.prod?.productSpecCharacteristic ?? []).some((char: ProductSpecificationCharacteristic) => char.valueType === 'dataset');
  }
  selectedDatasets: Dataset[] = [];
  /** The credentials configuration of the product of the dataset, which the seller can change here: optional, and mandatory when the dataset is
   * served from an endpoint (a file is the marketplace's own). */
  readonly datasetCredentials = new CredentialsConfigModel(() => this.credentialsEnabled && !!this.selectedDatasets[0] && isExternalDataset(this.selectedDatasets[0]));
  /** The file of the dataset the product sells, and the form to replace it: the new file is sent when the product is saved. */
  readonly replaceForm: FormGroup = buildFormGroup(DATASET_REPLACE_FIELDS);
  /** Upload progress of the new file while saving, or null when nothing is being uploaded */
  uploadProgress: number | null = null;

  /** What the seller changed in the stored dataset: a newly picked file, or another address. */
  get replacement(): DatasetReplacement | null {
    return datasetReplacement(this.replaceForm, this.selectedDatasets[0]);
  }
  get canReplace(): boolean {
    return !!this.replacement;
  }

  private showStoredFile(dataset?: Dataset): void {
    showStoredDataset(this.replaceForm, dataset);
  }

  /** The id and the buyers' access stay, the content is the new one. Resolves false, after telling the seller, when it fails. */
  private async replaceDatasetFile(): Promise<boolean> {
    const stored = this.selectedDatasets[0];
    try {
      const dataset = await lastValueFrom(this.datasetService.replace(stored.id, this.replacement!).pipe(
        tap(event => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.uploadProgress = Math.round((100 * event.loaded) / event.total);
            this.cdr.markForCheck();
          }
        }),
        filter((event): event is HttpResponse<Dataset> => event.type === HttpEventType.Response),
        map(event => event.body as Dataset),
      ));
      this.uploadProgress = null;
      this.selectedDatasets = [dataset, ...this.selectedDatasets.slice(1)];
      this.showStoredFile(dataset);
      this.notificationService.showSuccess('DATASETS._replace_success');
      return true;
    } catch (error) {
      this.loading = false;
      this.uploadProgress = null;
      const { key, message } = DatasetService.toError(error);
      this.notificationService.showError(key, { details: message });
      return false;
    } finally {
      this.cdr.markForCheck();
    }
  }
  /** The policy of a custom dataset as stored (the proxy has added the path of the file); it can be changed while the product is a draft. */
  readonly datasetPolicyForm = new FormGroup({ policy: new FormControl('') });
  readonly datasetPolicyFields: FormField[] = [{
    type: 'odrlPolicy', name: 'policy', label: 'DATASETS._policy_title', help: 'DATASETS._policy_hint', required: true, rows: 12, predefined: true, dataCy: 'datasetPolicy',
    local: () => !!this.selectedDatasets[0]?.fileId,
    externalError: () => this.datasetPolicyError,
  }];
  showDatasetPolicy = false;
  private loadedDatasetPolicy = '';
  /** First problem with the policy the seller is editing; none while it is as it was loaded. */
  get datasetPolicyError(): string | undefined {
    const text = this.datasetPolicyForm.value.policy;
    return this.showDatasetPolicy && text !== this.loadedDatasetPolicy ? checkDatasetPolicy(text).error : undefined;
  }
  /** The characteristics with the policy of the dataset as the seller left it, when it was changed. */
  private withDatasetPolicyEdited(characteristics: ProductSpecificationCharacteristic[]): ProductSpecificationCharacteristic[] {
    const dataset = this.selectedDatasets[0];
    const text = this.datasetPolicyForm.value.policy;
    if (!this.datasetMode || !this.isDraft || !this.showDatasetPolicy || !dataset || text === this.loadedDatasetPolicy) return characteristics;
    const policy = checkDatasetPolicy(text).policy;
    return policy ? withDatasetPolicy(characteristics, dataset, policy) : characteristics;
  }

  /** The datasets are the product's referenced resource specs. It may reference others next to them (the answer is a 404
   * for those, and they are left out); a dataset that cannot be read for any other reason is shown by its id. */
  private async loadDatasets(): Promise<void> {
    // A file is referenced as a resource, an address as a service; the ones that are not datasets answer 404 and are left out
    const ids: string[] = datasetReferenceIds(this.prod);
    const found: (Dataset | null)[] = await lastValueFrom(forkJoin(ids.map(id =>
      this.datasetService.get(id).pipe(catchError(error => of(error?.status === 404 ? null : { id, name: id } as Dataset)))
    )).pipe(catchError(() => of([] as (Dataset | null)[]))), { defaultValue: [] });
    this.selectedDatasets = found.filter(dataset => dataset !== null) as Dataset[];
    this.showStoredFile(this.selectedDatasets[0]);
    this.loadDatasetPolicy();
  }

  /** Only a custom dataset has a policy of the seller; it is told apart from the product's other policies by its uid. */
  private loadDatasetPolicy(): void {
    const custom = this.selectedDatasets.find(dataset => datasetVisibility(dataset) === 'custom');
    const policies: Record<string, unknown>[] = (this.prod?.productSpecCharacteristic ?? [])
      .filter(char => char.valueType === 'authorizationPolicy')
      .flatMap(char => (char.productSpecCharacteristicValue ?? []).flatMap((value: CharacteristicValueSpecification) => (value.value ?? []) as Record<string, unknown>[]));
    const own = custom ? policies.filter(policy => String(policy?.['odrl:uid'] ?? '').startsWith(datasetPolicyUid(custom.id))) : [];

    this.showDatasetPolicy = own.length > 0;
    // A published product keeps its policy
    this.datasetPolicyFields[0].readonly = !this.isDraft;
    this.loadedDatasetPolicy = own.length ? JSON.stringify(own.length === 1 ? own[0] : own, null, 2) : '';
    this.datasetPolicyForm.setValue({ policy: this.loadedDatasetPolicy });
  }

  constructor() {
    for (const item of certifications) {
      this.availableISOS.push(item)
    }
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          if (!belongsToParty(this.prod, this.partyId)) {
            this.notificationService.showInfo(this.translate.instant('UPDATE_PROD_SPEC._wrong_org_notice'));
            this.leaveAllowed = true;
            this.goBack();
          }
          this.cdr.markForCheck();
        }
      })
  }

  async ngOnInit() {
    this.complianceForm.get('selfAttestation')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(file => { this.onSelfAttestationChange(file); this.cdr.markForCheck(); });
    this.complianceForm.get('additionalAttachments')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(files => { this.onComplianceAttachmentsChange(files); this.cdr.markForCheck(); });
    this.initPartyInfo();
    this.loading = true;
    this.cdr.markForCheck();
    const id = this.route.snapshot.paramMap.get('id')!;
    try {
      this.prod = await this.prodSpecService.getResSpecById(id);
      this.populateProductInfo();
      if (this.apiMode) await this.loadApi();
      if (this.datasetMode) {
        this.generalForm.patchValue({ baseTemplate: 'dataset' });
        await this.loadDatasets();
        this.datasetCredentials.set(credentialsConfigurationOf(this.prod));
      }
      this.initialEditSignature = this.editSignature();
    } catch (error) {
      console.error('Error loading product spec', error);
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    document.body.style.overflow = '';
  }

  ngDoCheck(): void {
    const open = !!(this.itemModal.type || this.faqDeleteIdx !== null);
    document.body.style.overflow = open ? 'hidden' : '';
  }

  /** Serializes howItWorks/keyFeatures/businessBenefits/useCases/faqs into a hidden HTML
   * fragment appended to the plain-text description, so it round-trips through the
   * ProductSpecification.description string field without needing a schema change. */
  private composeDescription(): string {
    const overview = (this.generalForm.value.description ?? '').toString();
    const sections = this.serializeProductDetails();
    if (!sections) return overview;
    return `${overview}\n${this.DETAILS_START}\n${sections}\n${this.DETAILS_END}`;
  }

  private serializeProductDetails(): string {
    const parts: string[] = [];
    if (this.howItWorks?.trim()) {
      parts.push(`<section data-dome-section="how-it-works" data-text="${this.attr(this.howItWorks)}"><h3>${this.esc(this.translate.instant('CREATE_PROD_SPEC._how_it_works'))}</h3><p>${this.esc(this.howItWorks)}</p></section>`);
    }
    parts.push(this.serializeItemSection('key-features', this.translate.instant('CREATE_PROD_SPEC._key_features'), this.keyFeatures, true));
    parts.push(this.serializeItemSection('business-benefits', this.translate.instant('CREATE_PROD_SPEC._business_benefits'), this.businessBenefits, false));
    parts.push(this.serializeItemSection('use-cases', this.translate.instant('CREATE_PROD_SPEC._use_cases'), this.useCases, true));
    parts.push(this.serializeFaqs());
    return parts.filter(Boolean).join('\n');
  }

  private serializeItemSection(key: string, title: string, items: SpecContentItem[], withIcon: boolean): string {
    if (!items || items.length === 0) return '';
    const lis = items.map(it => {
      const icon = withIcon && it.icon ? ` data-icon="${this.attr(it.icon)}"` : '';
      const desc = it.description ? `: ${this.esc(it.description)}` : '';
      return `<li data-name="${this.attr(it.name)}" data-desc="${this.attr(it.description || '')}"${icon}><strong>${this.esc(it.name)}</strong>${desc}</li>`;
    }).join('');
    return `<section data-dome-section="${key}"><h3>${this.esc(title)}</h3><ul>${lis}</ul></section>`;
  }

  private serializeFaqs(): string {
    if (!this.faqs || this.faqs.length === 0) return '';
    const lis = this.faqs.map(f =>
      `<li data-q="${this.attr(f.question)}" data-a="${this.attr(f.answer)}"><strong>${this.esc(f.question)}</strong><p>${this.esc(f.answer)}</p></li>`
    ).join('');
    return `<section data-dome-section="faqs"><h3>${this.esc(this.translate.instant('CREATE_PROD_SPEC._faqs'))}</h3><ul>${lis}</ul></section>`;
  }

  private esc(s: string): string {
    return (s ?? '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  private attr(s: string): string {
    return this.esc(s).replace(/"/g, '&quot;');
  }

  /** Reverse of composeDescription() — populates howItWorks/keyFeatures/businessBenefits/
   * useCases/faqs from an existing description when entering edit mode, and returns just
   * the plain-text overview (without the hidden fragment) for the description form control. */
  private parseDescription(raw: string | undefined): string {
    this.howItWorks = '';
    this.keyFeatures = [];
    this.businessBenefits = [];
    this.useCases = [];
    this.faqs = [];
    const text = (raw ?? '').toString();
    const startIdx = text.indexOf(this.DETAILS_START);
    if (startIdx === -1) return text;
    const overview = text.slice(0, startIdx).replace(/\n+$/, '');
    const endIdx = text.indexOf(this.DETAILS_END);
    const inner = text.slice(startIdx + this.DETAILS_START.length, endIdx > -1 ? endIdx : undefined);
    try {
      const doc = new DOMParser().parseFromString(`<div>${inner}</div>`, 'text/html');
      const how = doc.querySelector('[data-dome-section="how-it-works"]');
      if (how) this.howItWorks = how.getAttribute('data-text') || how.querySelector('p')?.textContent || '';
      this.keyFeatures = this.parseItemSection(doc, 'key-features', true);
      this.businessBenefits = this.parseItemSection(doc, 'business-benefits', false);
      this.useCases = this.parseItemSection(doc, 'use-cases', true);
      const faqSection = doc.querySelector('[data-dome-section="faqs"]');
      if (faqSection) {
        this.faqs = Array.from(faqSection.querySelectorAll<HTMLLIElement>('li')).map(li => ({
          question: li.getAttribute('data-q') || '',
          answer: li.getAttribute('data-a') || '',
          expanded: false
        }));
      }
    } catch {
      // Malformed description: return what was parsed before the failure
    }
    return overview;
  }

  private parseItemSection(doc: Document, key: string, withIcon: boolean): SpecContentItem[] {
    const section = doc.querySelector(`[data-dome-section="${key}"]`);
    if (!section) return [];
    return Array.from(section.querySelectorAll<HTMLLIElement>('li')).map(li => {
      const name = li.getAttribute('data-name') || li.querySelector('strong')?.textContent || '';
      const description = li.getAttribute('data-desc') || '';
      return withIcon ? { name, description, icon: li.getAttribute('data-icon') || null } : { name, description };
    });
  }

  itemListFor(type: 'feature' | 'benefit' | 'usecase') {
    return type === 'feature' ? this.keyFeatures : type === 'benefit' ? this.businessBenefits : this.useCases;
  }

  itemDescriptionLimit(type: 'feature' | 'benefit' | 'usecase' | null): number {
    return type === 'usecase' ? 400 : 200;
  }

  openItemModal(type: 'feature' | 'benefit' | 'usecase', editIdx: number | null = null): void {
    if (editIdx !== null) {
      const existing: SpecContentItem | undefined = this.itemListFor(type)[editIdx];
      this.itemModal = { type, name: existing?.name || '', description: existing?.description || '', icon: existing?.icon ?? null, editIdx };
    } else {
      this.itemModal = { type, name: '', description: '', icon: null, editIdx: null };
    }
  }

  closeItemModal(): void {
    this.itemModal = { type: null, name: '', description: '', icon: null, editIdx: null };
  }

  selectModalIcon(name: string): void {
    this.itemModal.icon = this.itemModal.icon === name ? null : name;
  }

  saveItemModal(): void {
    const name = (this.itemModal.name || '').trim();
    if (!name || !this.itemModal.type) return;
    const description = (this.itemModal.description || '').trim();
    if (this.itemModal.type === 'benefit') {
      const entry = { name, description };
      if (this.itemModal.editIdx !== null) {
        this.businessBenefits = this.businessBenefits.map((item, i) => i === this.itemModal.editIdx ? entry : item);
      } else {
        this.businessBenefits = [...this.businessBenefits, entry];
      }
    } else {
      const list = this.itemModal.type === 'feature' ? this.keyFeatures : this.useCases;
      const entry = { name, description, icon: this.itemModal.icon };
      const updated = this.itemModal.editIdx !== null
        ? list.map((item, i) => i === this.itemModal.editIdx ? entry : item)
        : [...list, entry];
      if (this.itemModal.type === 'feature') this.keyFeatures = updated; else this.useCases = updated;
    }
    this.closeItemModal();
  }

  removeItem(type: 'feature' | 'benefit' | 'usecase', idx: number): void {
    const remaining = (this.itemListFor(type) as SpecContentItem[]).filter((_, i) => i !== idx);
    if (type === 'feature') this.keyFeatures = remaining;
    else if (type === 'benefit') this.businessBenefits = remaining as typeof this.businessBenefits;
    else this.useCases = remaining;
  }

  private buildItemColumns(type: SpecContentItemType) {
    const indexOf = (item: SpecContentItem) => (this.itemListFor(type) as SpecContentItem[]).indexOf(item);
    return buildSpecContentItemColumns(
      type,
      item => this.openItemModal(type, indexOf(item)),
      item => this.removeItem(type, indexOf(item)),
    );
  }

  addFaq(): void {
    this.faqs.forEach(f => f.expanded = false);
    this.faqs.push({ question: '', answer: '', expanded: true });
  }

  removeFaq(idx: number): void {
    this.faqDeleteIdx = idx;
  }

  cancelDeleteFaq(): void {
    this.faqDeleteIdx = null;
  }

  confirmDeleteFaq(): void {
    if (this.faqDeleteIdx !== null) {
      this.faqs.splice(this.faqDeleteIdx, 1);
    }
    this.faqDeleteIdx = null;
  }

  toggleFaq(idx: number): void {
    const wasExpanded = this.faqs[idx]?.expanded;
    this.faqs.forEach((f, i) => f.expanded = (i === idx ? !wasExpanded : false));
  }

  onFaqDragStart(event: DragEvent, idx: number): void {
    this.draggingFaqIdx = idx;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(idx));
    }
  }

  onFaqDragOver(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) { event.dataTransfer.dropEffect = 'move'; }
  }

  onFaqDrop(event: DragEvent, targetIdx: number): void {
    event.preventDefault();
    const sourceIdx = this.draggingFaqIdx;
    this.draggingFaqIdx = null;
    if (sourceIdx === null || sourceIdx === targetIdx) return;
    const item = this.faqs.splice(sourceIdx, 1)[0];
    this.faqs.splice(targetIdx, 0, item);
  }

  onFaqDragEnd(): void {
    this.draggingFaqIdx = null;
  }

  generalFormFields: FormField[] = [
    { type: 'string', name: 'name', label: 'UPDATE_PROD_SPEC._product_name', required: true, maxLength: 100, colSpan: 1, placeholder: 'CREATE_PROD_SPEC._name_placeholder' },
    { type: 'string', name: 'brand', label: 'UPDATE_PROD_SPEC._product_brand', colSpan: 1 },
    { type: 'string', name: 'version', label: 'UPDATE_PROD_SPEC._product_version', required: true, colSpan: 1 },
    { type: 'string', name: 'number', label: 'UPDATE_PROD_SPEC._id_number', colSpan: 1 },
    { type: 'select', name: 'baseTemplate', label: 'CREATE_PROD_SPEC._base_template', options: [...BASE_TEMPLATE_OPTIONS, { value: 'dataset', label: 'Dataset' }], readonly: true },

    { type: 'markdownTextarea', name: 'description', label: 'UPDATE_PROD_SPEC._product_description', placeholder: 'CREATE_PROD_SPEC._product_description_placeholder' },
  ];

  dspFormFields: FormField[] = withDspContext([
    { type: 'string', name: 'upstreamAddress', label: 'CREATE_PROD_SPEC._dsp_upstream_address', required: true, colSpan: 1 },
    { type: 'string', name: 'transferPath', label: 'CREATE_PROD_SPEC._dsp_transfer_path', required: false, colSpan: 1 },
    { type: 'select', name: 'transferType', label: 'CREATE_PROD_SPEC._dsp_transfer_type', options: this.transferTypes, colSpan: 1 },
    { type: 'code', name: 'targetSpecification', label: 'CREATE_PROD_SPEC._dsp_targetSpecification', language: 'json', required: true, lineNumbers: false, placeholder: '{"key": "value"}' },
    { type: 'code', name: 'serviceConfiguration', label: 'CREATE_PROD_SPEC._dsp_serviceConfiguration', language: 'json', required: true, lineNumbers: false, placeholder: '{"key": "value"}' },
    { type: 'code', name: 'credentialsConfig', label: 'CREATE_PROD_SPEC._dsp_credentialsConfig', language: 'json', required: true, lineNumbers: false, placeholder: '{"key": "value"}' },
    { type: 'odrlPolicy', name: 'policyConfig', label: 'CREATE_PROD_SPEC._dsp_policyConfig', required: true }
  ]);
  /** The step is drawn in blocks (where the data is, who can reach it, how the access is provisioned): each one has its own fields, kept as they are. */
  dspDataFields = dspFieldsNamed(this.dspFormFields, DSP_DATA_FIELDS);
  dspAccessFields = dspFieldsNamed(this.dspFormFields, DSP_ACCESS_FIELDS);
  dspProvisioningFields = dspFieldsNamed(this.dspFormFields, DSP_PROVISIONING_FIELDS);

  /** What is needed to save: the API of an API product, when it was read, has to be right whatever step the seller is on, since all of them are open. */
  get submittable(): boolean {
    if (!this.isDraft) return true;
    return (!this.apiMode || !this.storedApi || (this.apiSource.form.valid && this.apiSource.newValid)) && (!this.datasetMode || (this.datasetCredentials.valid && !this.datasetPolicyError));
  }

  get canAdvance(): boolean {
    if (this.currentStepId === 'general') return (this.generalForm?.valid ?? false) && (!this.apiMode || this.apiSource.form.valid);
    if (this.currentStepId === 'apis') return !this.apiMode || this.apiSource.newValid;
    if (this.currentStepId === 'bundle') {
      return !(this.bundleChecked && this.prodSpecsBundle.length < 2);
    }
    if (this.currentStepId === 'compliance') {
      return !this.checkValidISOS();
    }
    return true;
  }

  onStepChanged(event: StepChangedEvent): void {
    this.currentStepId = event.stepId as ProductSpecFormStep;
    if (this.currentStepId === 'characteristics' || this.currentStepId === 'metadata') { this.characteristicItems = this.buildCharacteristicItems(); }
    if (this.currentStepId === 'relationships') { void this.getProdSpecsRel(false); }
    if (this.currentStepId === 'compliance') { this.syncComplianceForm(); }
    if (event.isLastStep) { this.showFinish(); }
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: string }) => element.id == aux.logged_as)
        if (!loggedOrg) return;
        this.partyId = loggedOrg.partyId
      }
    }
  }

  populateProductInfo() {
    const prod = this.prod!;
    //GENERAL INFORMATION
    this.generalForm.controls['name'].setValue(prod.name ?? null);
    this.generalForm.controls['description'].setValue(this.parseDescription(prod.description));
    this.generalForm.controls['brand'].setValue(prod.brand ? prod.brand : '');
    this.generalForm.controls['version'].setValue(prod.version ? prod.version : '');
    this.generalForm.controls['number'].setValue(prod.productNumber ? prod.productNumber : '');
    this.generalForm.patchValue({ lifecycleStatus: prod.lifecycleStatus });
    if (prod['@baseType']) {
      this.generalForm.controls['baseTemplate'].setValue(prod['@type'] ?? null)
    }
    //BUNDLE
    if (prod.isBundle == true) {
      //this.bundleChecked=true;
      this.toggleBundleCheck();
      //Ver como añadir los productos al bundle
      this.prodSpecsBundle = prod.bundledProductSpecification ?? [];
      //prod.bundledProductSpecification

      console.log('is bundle')
    }

    //COMPLIANCE PROFILE
    if (prod.productSpecCharacteristic) {
      console.log(certifications)
      console.log('--')
      console.log(prod.productSpecCharacteristic)
      for (const entry of prod.productSpecCharacteristic) {
        // Check if this is a VC
        if (entry.name == 'Compliance:VC') {
          this.complianceVCId = entry.id || '';
          this.complianceVC = entry.productSpecCharacteristicValue?.[0]?.value ?? null;
          // Decode the token
          try {
            this.applyComplianceDataFromVcToken(this.complianceVC);
          } catch (e) {
            console.log(e)
          }

          // Add verified certifcates

          //let cert = certifications.find(item => `${item.name}:VC` === entry.name)
          //if (cert) {
          //  const val = entry.productSpecCharacteristicValue[0].value
          //this.verifiedISO[cert.name] = val
          //}
          continue
        }


        //const index = this.availableISOS.findIndex(item => item.name === entry.name);
        const entryName = entry.name ?? '';
        const cleanedName = entryName
          .replace('Compliance:', '')
          .trim();

        const index = this.availableISOS.findIndex(
          item => item.name === cleanedName
        );

        if (index !== -1) {
          console.log('adding sel iso')
          this.selectedISOS.push({
            id: entry.id,
            name: entryName,
            url: entry.productSpecCharacteristicValue?.[0]?.value as string,
            mandatory: this.availableISOS[index].mandatory,
            domesupported: this.availableISOS[index].domesupported
          });
          this.availableISOS.splice(index, 1);
        } else if (entryName == 'Compliance:SelfAtt') {
          this.selfAtt = JSON.parse(JSON.stringify(entry));
          this.checkExistingSelfAtt = true;
        } else if (entryName.startsWith('Compliance:')) {
          console.log('--- additional isos')
          console.log(entry)
          this.additionalISOS.push({
            id: entry.id,
            name: entryName,
            url: entry.productSpecCharacteristicValue?.[0]?.value as string
          })
        }
      }
      console.log('selected isos')
      console.log(this.selectedISOS)
      console.log('available')
      console.log(this.availableISOS)
      console.log('API PROD ISOS')
      console.log(prod.productSpecCharacteristic)
    }
    // Baseline must reflect the loaded form representation to avoid false positives.
    this.initialComplianceEvidenceSignature = this.getCurrentComplianceEvidenceSignature();

    //CHARS
    if (prod.productSpecCharacteristic) {
      let chars = prod.productSpecCharacteristic;
      if (prod.externalId) {
        chars = chars.filter(char => !DSP_CHARS.includes(char.valueType ?? ''));
      }
      chars.forEach(char => {
        const index = this.selectedISOS.findIndex(item => item.name === char.name);
        if (index == -1) {
          this.prodChars.push({
            id: char.id ? char.id : 'urn:ngsi-ld:characteristic:' + crypto.randomUUID(),
            name: char.name,
            description: char.description ? char.description : '',
            configurable: char.configurable,
            valueType: char.valueType,
            '@schemaLocation': char['@schemaLocation'],
            productSpecCharacteristicValue: char.productSpecCharacteristicValue
          });
        }
      });
    }

    //RESOURCE
    if (prod.resourceSpecification) {
      this.selectedResourceSpecs = prod.resourceSpecification
    }

    //SERVICE
    if (prod.serviceSpecification) {
      this.selectedServiceSpecs = prod.serviceSpecification;
    }

    //ATTACHMENTS
    if (prod.attachment) {
      const picture = prod.attachment.find(a => a?.name === 'Profile Picture');
      this.prodImage = picture ?? null;
      this.prodAttachments = prod.attachment.filter(a => a !== picture);
    }

    //RELATIONSHIPS
    console.log('----- RELACIONES')
    console.log(prod.productSpecificationRelationship)
    if (prod.productSpecificationRelationship) {
      for (const entry of prod.productSpecificationRelationship) {
        this.prodSpecService.getResSpecById(entry.id!).then(data => {

          this.prodRelationships = [...this.prodRelationships, {
            id: entry.id,
            href: entry.id,
            //Que tipo de relacion le pongo? no viene en el prodspec
            relationshipType: entry.relationshipType ?? 'migration',
            name: entry.name,
            productSpec: data
          }];
          this.cdr.markForCheck();
        })
      }
    }
    // Orchestration Plan
    if (prod.orchestrationPlan) {
      this.blueprintConfig = {
        selectedItems: [],
        orchestrationSteps: prod.orchestrationPlan.steps,
        valid: true
      }
    }

    this.generalForm.controls['dspCompatible'].setValue(!!prod.externalId);
    if (prod.externalId) {
      this.addDspConfigStep();
    }
  }

  get leaveNeedsConfirmation(): boolean {
    return !this.leaveAllowed && !!this.prod && this.hasUnsavedChanges();
  }

  confirmLeave(): boolean | Promise<boolean> {
    if (!this.leaveNeedsConfirmation) return true;
    return this.unsavedChangesModal?.confirm(() => this.updateProduct()) ?? true;
  }

  hasUnsavedChanges(): boolean {
    return this.generalForm.dirty || this.dspConfigForm.dirty || this.canReplace || this.editSignature() !== this.initialEditSignature
      || (this.apiMode && !!this.storedApi && this.apiSnapshot !== this.loadedApiSnapshot);
  }

  private editSignature(): string {
    const ids = (list: { id?: string }[] | undefined) => (list ?? []).map(item => item?.id);
    return JSON.stringify({
      details: this.serializeProductDetails(),
      chars: this.prodChars,
      datasetCredentials: this.datasetCredentials.text,
      endpoints: this.endpointUrls,
      services: ids(this.selectedServiceSpecs),
      resources: ids(this.selectedResourceSpecs),
      relationships: ids(this.prodRelationships),
      bundle: ids(this.prodSpecsBundle),
      attachments: this.buildAttachments(),
      compliance: this.getCurrentComplianceEvidenceSignature(),
    });
  }

  /** Back to the list, on the tab of the status of what was changed, when it is known. */
  goBack(status?: string) {
    this.router.navigate([productSpecPathsOf(this.route.snapshot.data?.['kind']).list()], { queryParams: lifecycleTabParams(status) });
  }

  toggleBundleCheck() {
    this.bundleChecked = !this.bundleChecked;
    if (!this.bundleChecked) {
      this.prodSpecsBundle = [];
    }
  }


  removeISO(iso: ComplianceEvidence) {
    const cleanedName = iso.name
      .replace('Compliance:', '')
      .trim();
    const index = this.selectedISOS.findIndex(item => item.name === iso.name);
    if (index !== -1) {
      console.log('seleccionar')
      this.selectedISOS = this.selectedISOS.filter((_, i) => i !== index);
      this.availableISOS = [...this.availableISOS, { name: cleanedName, mandatory: iso.mandatory, domesupported: iso.domesupported }];

      //if (iso.name in this.verifiedISO) {
      //  delete this.verifiedISO[iso.name]
      //}
    }
    this.cdr.markForCheck();
    console.log(this.prodSpecsBundle)
  }

  checkValidISOS(): boolean {
    const invalid = this.selectedISOS.find((p => {
      return p.url === ''
    }));
    if (invalid) {
      return true;
    } else {
      return false;
    }
  }

  private applyComplianceDataFromVcToken(vcToken: unknown) {
    this.complianceLevel = extractComplianceLevelFromVcToken(vcToken);
  }

  openRequestValidationModal() {
    this.showRequestValidationModal = true;
  }

  closeRequestValidationModal() {
    this.showRequestValidationModal = false;
  }

  hasSelfAttestation(): boolean {
    const selfAttestationValue = this.selfAtt?.productSpecCharacteristicValue?.[0]?.value;
    if (typeof selfAttestationValue === 'string') {
      return selfAttestationValue.trim() !== '';
    }
    return !!selfAttestationValue;
  }

  hasUnsavedComplianceProfileChanges(): boolean {
    return this.getCurrentComplianceEvidenceSignature() !== this.initialComplianceEvidenceSignature;
  }

  isVerified(sel: ComplianceEvidence) {
    return this.verifiedISO.indexOf(sel.name) > -1
  }

  /** Backing value for the self-attestation app-attachment-upload field. */
  get selfAttFile(): UploadedAttachment | null {
    const url = this.selfAtt?.productSpecCharacteristicValue?.[0]?.value as string | undefined;
    return url ? { name: this.filenameFromComplianceUrl(url), url, attachmentType: '' } : null;
  }

  onSelfAttestationChange(file: UploadedAttachment | null): void {
    this.pendingCompliance.remember(file);
    this.selfAtt = file ? {
      id: this.selfAtt?.id || ('urn:ngsi-ld:characteristic:' + crypto.randomUUID()),
      name: 'Compliance:SelfAtt',
      productSpecCharacteristicValue: [{ isDefault: true, value: file.url }]
    } : null;
  }

  /** Backing value for the additional-attachments app-attachment-upload field. */
  get additionalAttestationFiles(): UploadedAttachment[] {
    return this.additionalISOS.map(c => ({ name: this.normalizeName(c.name), url: c.url, attachmentType: '' }));
  }

  onComplianceAttachmentsChange(files: UploadedAttachment[] | null): void {
    this.pendingCompliance.remember(files);
    this.additionalISOS = (files || []).map(f => {
      const existing = this.additionalISOS.find(c => c.url === f.url);
      return { id: existing?.id, name: 'Compliance:' + f.name, url: f.url };
    });
  }

  private syncComplianceForm(): void {
    this.complianceForm.setValue({
      selfAttestation: this.selfAttFile,
      additionalAttachments: this.additionalAttestationFiles,
    }, { emitEvent: false });
  }

  downloadSelfAttestationTemplate(): void {
    const link = document.createElement('a');
    link.href = 'assets/documents/self-attestation-template.docx';
    link.download = 'self-attestation-template.docx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  private filenameFromComplianceUrl(url: string): string {
    const last = url.split('/').pop() || url;
    const match = last.match(/^[0-9a-f-]{36}_(.+)$/i);
    return match ? match[1] : last;
  }

  fetchResourceSpecs = (params: PageRequest): Promise<PageResult<ResourceSpecification>> => {
    return this.resSpecService.getResourceSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId);
  }


  async getProdSpecsRel(next: boolean) {
    if (next == false) {
      this.loadingprodSpecRel = true;
    }

    const options = {
      "filters": ['Active', 'Launched'],
      "partyId": this.partyId,
      //"sort": undefined,
      //"isBundle": false
    }

    this.paginationService.getItemsPaginated(this.prodSpecRelPage, this.PROD_SPEC_LIMIT, next, this.prodSpecRels, this.nextProdSpecRels, options,
      this.prodSpecService.getProdSpecByUser.bind(this.prodSpecService)).then(data => {
        this.prodSpecRelPageCheck = data.page_check;
        this.prodSpecRels = data.items;
        this.nextProdSpecRels = data.nextItems;
        this.prodSpecRelPage = data.page;
        this.relFormFields = this.relFormFields.map((field, i) => i === 1 ? { ...field, items: data.items } as FormField : field);
        this.loadingprodSpecRel = false;
        this.loadingprodSpecRel_more = false;
        this.cdr.markForCheck();
      })
  }

  async nextProdSpecsRel() {
    await this.getProdSpecsRel(true);
  }

  saveRel() {
    const { relType, prodSpec } = this.relForm.value;
    this.showCreateRel = false;
    this.prodRelationships = [...this.prodRelationships, {
      id: prodSpec.id,
      href: prodSpec.href,
      relationshipType: relType,
      name: prodSpec.name,
    }];
    this.relForm.reset({ relType: 'migration', prodSpec: null });
  }

  deleteRel(rel: ProdRelationship) {
    const index = this.prodRelationships.findIndex(item => item.id === rel.id);
    if (index !== -1) {
      this.prodRelationships = this.prodRelationships.filter((_, i) => i !== index);
    }
    this.cdr.markForCheck();
  }

  getFilteredCharacteristicsForCurrentStep(): ProductSpecificationCharacteristic[] {
    return editableCharacteristics(this.prodChars, this.currentCharacteristicRole, c => !isSoldKindCharacteristic(c) && (this.blueprintMode || !isHelmDeploymentCharacteristic(c)));
  }

  /** Which list the current step edits: the metadata of the product, or the options its buyer configures. */
  get currentCharacteristicRole(): CharacteristicRole | undefined {
    return characteristicRoleOfStep(this.currentStepId);
  }

  /** The characteristics of the data space configuration, which have their own table in the configuration options step. */
  getDataspaceCharacteristics(): ProductSpecificationCharacteristic[] {
    return dataspaceCharacteristics(this.prodChars);
  }

  private buildCharacteristicItems(): CharacteristicItem[] {
    const editable = this.getFilteredCharacteristicsForCurrentStep();
    const dataspace = this.getDataspaceCharacteristics();
    this.otherCharacteristicNames = this.prodChars.filter(c => !editable.includes(c)).map(c => c.name ?? '');
    this.dataspaceItems = characteristicsToItems(dataspace);
    this.dataspaceOtherNames = this.prodChars.filter(c => !dataspace.includes(c)).map(c => c.name ?? '');
    return characteristicsToItems(editable, this.currentCharacteristicRole);
  }

  onCharacteristicsChange(items: CharacteristicItem[]): void {
    this.prodChars = replaceCharacteristics(this.prodChars, this.getFilteredCharacteristicsForCurrentStep(), items);
    this.characteristicItems = items;
  }

  onDataspaceCharacteristicsChange(items: CharacteristicItem[]): void {
    this.prodChars = replaceCharacteristics(this.prodChars, this.getDataspaceCharacteristics(), items);
    this.dataspaceItems = items;
  }

  /** For every selected SoftwareSpecification, fetches its softwareSupportPackage and checks
   * whether its DeploymentDefinition characteristic is of type 'helm'. If any is, the Helm
   * default characteristic (helmValuesOverride) is added to this product spec. */
  async onResourceSpecsChange(specs: ResourceSpecification[]): Promise<void> {
    this.selectedResourceSpecs = specs;

    const softwareSpecs = specs.filter(spec => spec?.['@type'] === 'SoftwareSpecification');
    const deploymentTypes = await Promise.all(softwareSpecs.map(spec => this.getDeploymentType(spec)));
    const needsHelmDefaults = deploymentTypes.some(type => type === 'helm');

    this.syncHelmDeploymentCharacteristics(needsHelmDefaults);
    this.cdr.markForCheck();
  }

  closeCreateResourceSpecModal(): void {
    this.showCreateResourceSpecModal = false;
  }

  async onResourceSpecCreated(created: SoftwareSpecification): Promise<void> {
    this.showCreateResourceSpecModal = false;
    // The answer of the creation may not carry the support package of a software, which is what tells if it is deployed with helm
    const spec = created?.['@type'] === 'SoftwareSpecification' && !created?.softwareSupportPackage?.id && created?.id
      ? await this.resSpecService.getResSpecById(created.id, 'SoftwareSpecification').catch(() => created)
      : created;
    await this.onResourceSpecsChange([...this.selectedResourceSpecs, spec]);
    this.resourceSpecsTable?.refresh(true);
    this.cdr.markForCheck();
  }

  /** Resolves a SoftwareSpecification's deployment type ('helm'/'docker') via its
   * softwareSupportPackage's DeploymentDefinition characteristic (value may arrive as an array). */
  private async getDeploymentType(spec: SoftwareSpecification): Promise<string | undefined> {
    const packageId = spec?.softwareSupportPackage?.id;
    if (!packageId) return undefined;
    const pkg = await lastValueFrom(this.resSpecService.getSoftwareSupportPackage(packageId));
    const deploymentChar = (pkg.resourceCharacteristic ?? []).find((c: ResourceSpecificationCharacteristic) => c.valueType?.toLowerCase() === 'deployment');
    const rawValue = deploymentChar?.value;
    const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    return value?.type;
  }

  /** Adds the Helm default characteristics that are missing, without touching ones already
   * present (whatever their value — switching between helm SoftwareSpecs must not reset them).
   * When no longer needed, drops them regardless of whether the user changed their value. */
  private syncHelmDeploymentCharacteristics(needsHelmDefaults: boolean): void {
    const helmDefaultNames = new Set(HELM_DEPLOYMENT_CHARACTERISTICS.map(d => d.name));

    if (!needsHelmDefaults) {
      this.prodChars = this.prodChars.filter(c => !helmDefaultNames.has(c.name));
      this.characteristicItems = this.buildCharacteristicItems();
      return;
    }

    const existingNames = new Set(this.prodChars.map(c => c.name));
    const missing = HELM_DEPLOYMENT_CHARACTERISTICS
      .filter(d => !existingNames.has(d.name))
      .map(d => ({ ...d, id: 'urn:ngsi-ld:characteristic:' + crypto.randomUUID() }));

    this.prodChars = [...this.prodChars, ...missing];
    this.characteristicItems = this.buildCharacteristicItems();
  }

  checkInput(value: string): boolean {
    return value.trim().length === 0;
  }

  showFinish() {
    this.setProductData();
  }

  setProductData() {
    this.finishChars = [];
    console.log('--- set product data')
    console.log(this.prodChars)
    for (const entry of this.prodChars) {
      const index = this.finishChars.findIndex(item => item.name === entry.name);
      if (index == -1) {
        const cleanedName = entry?.name
          ?.replace('Compliance:', '')
          .trim();

        const checkIso = this.availableISOS.findIndex(
          item => item.name === cleanedName
        );
        if (checkIso == -1) {
          if (entry.name != 'Compliance:SelfAtt') {
            console.log('--- check if deleted additional cert')
            console.log(entry.name)
            const checkAdditional = this.additionalISOS.findIndex(
              item => item.name === cleanedName
            );
            if (checkAdditional != -1) {
              this.finishChars.push(entry)
            }
            if (!entry.name?.startsWith('Compliance:')) {
              this.finishChars.push(entry)
            }
          } else {
            this.finishChars.push(entry)
          }
        } else {
          this.finishChars.push(entry)
        }

      }
    }
    // Load compliance profile
    for (const entry of this.selectedISOS) {
      const index = this.finishChars.findIndex(item => item.name === entry.name);
      if (index == -1) {
        this.finishChars.push({
          id: entry.id ? entry.id : 'urn:ngsi-ld:characteristic:' + crypto.randomUUID(),
          name: entry.name,
          productSpecCharacteristicValue: [{
            isDefault: true,
            value: entry.url
          }]
        })
      }
    }

    for (const entry of this.additionalISOS) {
      console.log('- finish chars antes')
      console.log(this.finishChars)
      console.log('añadiendo additional a finish chars')
      console.log(this.additionalISOS)
      const index = this.finishChars.findIndex(item => item.name === entry.name);
      if (index == -1) {
        this.finishChars.push({
          id: entry.id ? entry.id : 'urn:ngsi-ld:characteristic:' + crypto.randomUUID(),
          name: entry.name,
          productSpecCharacteristicValue: [{
            isDefault: true,
            value: entry.url
          }]
        })
      }
      console.log(this.finishChars)
    }

    // Always merge latest self attestation from compliance step state.
    if (this.hasSelfAttestation()) {
      const selfAttName = 'Compliance:SelfAtt';
      const selfAttValue = this.selfAtt?.productSpecCharacteristicValue?.[0]?.value;
      const selfAttIndex = this.finishChars.findIndex(item => item.name === selfAttName);
      const selfAttId = this.selfAtt?.id
        ? this.selfAtt.id
        : (selfAttIndex !== -1 && this.finishChars[selfAttIndex]?.id
          ? this.finishChars[selfAttIndex].id
          : `urn:ngsi-ld:characteristic:${crypto.randomUUID()}`);

      const selfAttestationCharacteristic = {
        id: selfAttId,
        name: selfAttName,
        productSpecCharacteristicValue: [{
          isDefault: true,
          value: selfAttValue
        }]
      } as ProductSpecificationCharacteristic;

      if (selfAttIndex === -1) {
        this.finishChars.push(selfAttestationCharacteristic);
      } else {
        this.finishChars[selfAttIndex] = selfAttestationCharacteristic;
      }
    }

    // Load compliance VCs
    if (this.complianceVC != null) {
      this.finishChars.push({
        id: this.complianceVCId ? this.complianceVCId : `urn:ngsi-ld:characteristic:${crypto.randomUUID()}`,
        name: `Compliance:VC`,
        productSpecCharacteristicValue: [{
          isDefault: true,
          value: this.complianceVC
        }]
      })
    }

    if (this.prod!.externalId) {
      this.endpointUrls.forEach(endpoint => {
        this.finishChars.push({
          id: endpoint.id,
          description: endpoint.description,
          valueType: 'endpointUrl',
          name: endpoint.name,
          productSpecCharacteristicValue: [
            { value: endpoint.url, isDefault: true }
          ]
        })
      })
      const dspConfigValue = this.dspConfigForm.value
      this.finishChars.push(
        {
          id: "upstreamAddress",
          name: "Address of the upstream serving the data",
          valueType: "upstreamAddress",
          productSpecCharacteristicValue: [
            { value: dspConfigValue.upstreamAddress, isDefault: true }
          ]
        },
        {
          id: "targetSpecification",
          name: "Detailed specification of the ODRL target. Allows to over services via OID4VC",
          valueType: "targetSpecification",
          productSpecCharacteristicValue: [
            { value: JSON.parse(dspConfigValue.targetSpecification!), isDefault: true }
          ]
        },
        {
          id: "serviceConfiguration",
          name: "Service config to be used in the credentials config service when provisioning transfers through OID4VC",
          valueType: "serviceConfiguration",
          productSpecCharacteristicValue: [
            { value: JSON.parse(dspConfigValue.serviceConfiguration!), isDefault: true }
          ]
        },
        {
          id: "credentialsConfig",
          name: "Credentials Config",
          valueType: "credentialsConfig",
          "@schemaLocation": "https://raw.githubusercontent.com/FIWARE/contract-management/refs/heads/main/schemas/credentials/credentialConfigCharacteristic.json",
          productSpecCharacteristicValue: [
            { value: JSON.parse(dspConfigValue.credentialsConfig!), isDefault: true }
          ]
        },
        {
          id: "policyConfig",
          name: "Policy for creation of K8S clusters.",
          valueType: "authorizationPolicy",
          "@schemaLocation": "https://raw.githubusercontent.com/FIWARE/contract-management/refs/heads/policy-support/schemas/odrl/policyCharacteristic.json",
          productSpecCharacteristicValue: [
            { value: JSON.parse(dspConfigValue.policyConfig!), isDefault: true }
          ]
        },
        {
          id: 'transferType',
          name: 'transferType',
          valueType: 'transferType',
          productSpecCharacteristicValue: [
            { value: dspConfigValue.transferType, isDefault: true }
          ]
        }
      )
      if (dspConfigValue.transferPath) {
        this.finishChars.push({
          id: 'transferPath',
          name: 'transferPath',
          valueType: 'transferPath',
          productSpecCharacteristicValue: [
            { value: dspConfigValue.transferPath, isDefault: true }
          ]
        })
      }
    }

    if (this.generalForm.value.name != null && this.generalForm.value.version != null && this.generalForm.value.brand != null) {
      const rels = [];
      for (const item of this.prodRelationships) {
        rels.push({
          id: item.id,
          href: item.href,
          name: item.name,
          relationshipType: item.relationshipType
        })
      }
      this.productSpecToUpdate = {
        name: this.generalForm.value.name,
        description: this.composeDescription(),
        version: this.generalForm.value.version,
        brand: this.generalForm.value.brand,
        productNumber: this.generalForm.value.number != null ? this.generalForm.value.number : '',
        lifecycleStatus: this.generalForm.value.lifecycleStatus ?? 'Active',
        //isBundle: this.bundleChecked,
        //bundledProductSpecification: this.prodSpecsBundle,
        productSpecCharacteristic: this.withDatasetPolicyEdited(this.withDatasetCredentials(this.withApiCharacteristics(this.finishChars))),
        productSpecificationRelationship: rels,
        attachment: this.buildAttachments(),
        resourceSpecification: this.selectedResourceSpecs.map(res => ({ id: res.id!, href: res.href })),
        serviceSpecification: this.selectedServiceSpecs.map(res => ({ id: res.id!, href: res.href }))
      }
    }
    if (this.kindMode && this.productSpecToUpdate) {
      // What the product sells is not edited here, so it is not sent again; its characteristics are, with the metadata
      const locked: Record<string, unknown> = this.productSpecToUpdate;
      ['resourceSpecification', 'bundledProductSpecification', 'isBundle', 'serviceSpecification',
        ...(this.blueprintMode ? [] : ['productSpecificationRelationship'])].forEach(field => delete locked[field]);
    }
    if (this.blueprintConfig) {
      this.productSpecToUpdate!['@schemaLocation'] = environment.BLUEPRINT_SCHEMA;
      this.productSpecToUpdate!.orchestrationPlan = {
        steps: this.blueprintConfig.orchestrationSteps,
      }
    }
  }

  /** What the seller picked (the image and documents of the product, the compliance files) is uploaded now, when the product is saved, and not when it
   * was dropped. Resolves false, after telling the seller, when an upload fails. */
  private async uploadPendingFiles(): Promise<boolean> {
    try {
      this.prodImage = await this.attachmentService.uploadPending(this.prodImage);
      this.prodAttachments = await this.attachmentService.uploadPending(this.prodAttachments);
      const selfAttValue = this.selfAtt?.productSpecCharacteristicValue?.[0];
      if (selfAttValue) selfAttValue.value = await this.pendingCompliance.resolve(selfAttValue.value as string, this.attachmentService);
      for (const certification of this.additionalISOS) {
        certification.url = await this.pendingCompliance.resolve(certification.url, this.attachmentService);
      }
      return true;
    } catch (error) {
      console.error('There was an error while uploading the files!', error);
      this.loading = false;
      this.notificationService.showError('FORMS.ATTACHMENT._upload_error', { details: errorDetail(error) });
      return false;
    }
  }

  async updateProduct() {
    if (!this.submittable) {
      // Saving can also come from leaving the page, which has no button to disable
      this.notificationService.showError('API_ACCESS._credentials_required');
      return;
    }
    this.loading = true;
    this.cdr.markForCheck();
    try {
      if (!(await this.uploadPendingFiles())) return;
      this.setProductData();
      if (this.datasetMode && this.canReplace && !(await this.replaceDatasetFile())) return;
      if (this.apiMode && this.storedApi && this.apiDefinitionChanged && !(await this.saveApi())) return;
    } finally {
      this.cdr.markForCheck();
    }
    this.prodSpecService.updateProdSpec(this.productSpecToUpdate!, this.prod!.id!).subscribe({
      next: () => {
        this.loading = false;
        this.notificationService.showSuccess('CREATE_PROD_SPEC._update_success');
        this.leaveAllowed = true;
        this.goBack(this.prod?.lifecycleStatus);
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('There was an error while updating!', error);
        this.loading = false;
        this.notificationService.showError('CREATE_PROD_SPEC._save_error', { details: error?.error?.error || error?.error?.message || error?.message });
        this.cdr.markForCheck();
      }
    });
  }

  /** The API is saved first and then the product with the policy that grants what the API has now. Resolves false, after telling the seller, when it fails. */
  private async saveApi(): Promise<boolean> {
    const { id, definition } = this.storedApi!;
    const edited: ApiDefinition = { ...definition, ...this.apiSource.connection(), operations: this.apiSource.operations };
    try {
      await lastValueFrom(this.apiAccess.update(id, edited));
      this.storedApi = { id, definition: edited };
      return true;
    } catch (error) {
      console.error('There was an error while saving the API!', error);
      this.loading = false;
      this.notificationService.showError('API_ACCESS._save_error', { details: errorDetail(error) });
      return false;
    }
  }

  onDeleteResolved(confirmed: boolean) {
    this.showDeleteConfirm = false;
    if (confirmed) {
      this.deleteProduct();
    }
  }

  onPublishResolved(confirmed: boolean) {
    this.showPublishConfirm = false;
    if (confirmed) {
      this.publishProduct();
    }
  }

  private deleteProduct() {
    this.loading = true;
    this.prodSpecService.deleteProdSpec(this.prod!.id!).subscribe({
      next: () => {
        this.loading = false;
        this.notificationService.showSuccess('UPDATE_PROD_SPEC._delete_success');
        this.leaveAllowed = true;
        this.goBack(this.prod?.lifecycleStatus);
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('There was an error while deleting the product specification!', error);
        this.loading = false;
        this.notificationService.showError('UPDATE_PROD_SPEC._delete_error', { details: error?.error?.error || error?.error?.message || error?.message });
        this.cdr.markForCheck();
      },
    });
  }

  private publishProduct() {
    this.loading = true;
    this.prodSpecService.updateProdSpec({ lifecycleStatus: 'Launched' }, this.prod!.id!).subscribe({
      next: () => {
        this.loading = false;
        this.prod!.lifecycleStatus = 'Launched';
        this.generalForm.patchValue({ lifecycleStatus: 'Launched' });
        this.notificationService.showSuccess('UPDATE_PROD_SPEC._publish_success');
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('There was an error while publishing the product specification!', error);
        this.loading = false;
        this.notificationService.showError('UPDATE_PROD_SPEC._publish_error', { details: error?.error?.error || error?.error?.message || error?.message });
        this.cdr.markForCheck();
      },
    });
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

  statusBadgeVariant(status: string): BadgeStatus {
    return lifecycleStatusBadgeVariant(status);
  }

  statusLabel(status: string): string {
    return lifecycleStatusLabel(status);
  }

  getValuePreview(value: unknown, maxLength = 80): string {
    if (value === null || value === undefined) {
      return '';
    }

    let rawValue: string;
    if (typeof value === 'string') {
      rawValue = value;
    } else {
      try {
        rawValue = JSON.stringify(value);
      } catch {
        rawValue = String(value);
      }
    }

    return rawValue.length > maxLength ? `${rawValue.slice(0, maxLength)}...` : rawValue;
  }

  normalizeName(name?: string): string {
    return name?.replace(/compliance:/i, '').trim() ?? '';
  }

  private getCurrentComplianceEvidenceSignature(): string {
    const entries: string[] = [];

    const selfAttValue = this.normalizeComplianceValue(this.selfAtt?.productSpecCharacteristicValue?.[0]?.value);
    if (selfAttValue) {
      entries.push(this.toComplianceEntrySignature('Compliance:SelfAtt', selfAttValue));
    }

    for (const certification of this.selectedISOS) {
      const name = this.normalizeComplianceName(certification?.name);
      if (!name) {
        continue;
      }
      const value = this.normalizeComplianceValue(certification?.url);
      entries.push(this.toComplianceEntrySignature(name, value));
    }

    for (const certification of this.additionalISOS) {
      const name = this.normalizeComplianceName(certification?.name);
      if (!name) {
        continue;
      }
      const value = this.normalizeComplianceValue(certification?.url);
      entries.push(this.toComplianceEntrySignature(name, value));
    }

    return entries.sort().join('|');
  }

  private normalizeComplianceName(name: unknown): string {
    const normalizedName = this.normalizeComplianceValue(name);
    if (!normalizedName) {
      return '';
    }
    if (normalizedName.toLowerCase().startsWith('compliance:')) {
      return normalizedName;
    }
    return `Compliance:${normalizedName}`;
  }

  private normalizeComplianceValue(value: unknown): string {
    if (value === null || value === undefined) {
      return '';
    }
    return String(value).trim();
  }

  private toComplianceEntrySignature(name: string, value: string): string {
    return `${name.toLowerCase()}::${value}`;
  }

  addEndpointUrl(): void {
    if (!this.newEndpointForm.valid) return;
    const { name, url, description } = this.newEndpointForm.value;
    this.endpointUrls = [...this.endpointUrls, { url: url.trim(), description: description.trim(), name: (name ?? '').trim(), id: crypto.randomUUID() }];
    this.newEndpointForm.reset();
  }

  removeEndpointUrl(idx: number): void {
    this.endpointUrls = this.endpointUrls.filter((_, i) => i !== idx);
  }

  private addDspConfigStep(): void {
    if (this.showDspConfigStep) return;
    this.showDspConfigStep = true;
    const patch: Record<string, string> = {}
    if (this.prod?.productSpecCharacteristic) {
      this.prod.productSpecCharacteristic.forEach(char => {
        const value = (char.productSpecCharacteristicValue?.[0]?.value ?? '') as string;
        switch (char.valueType) {
          case 'endpointUrl':
            this.endpointUrls.push({ name: char.name ?? '', url: value, description: char.description ?? '', id: char.id });
            break;
          case 'upstreamAddress':
          case 'transferPath':
          case 'transferType':
            patch[char.valueType] = value;
            break;
          case 'targetSpecification':
          case 'serviceConfiguration':
          case 'credentialsConfig':
            patch[char.valueType] = JSON.stringify(value);
            break;
          case 'authorizationPolicy':
            patch['policyConfig'] = JSON.stringify(value);
        }
      });
    }
    this.dspConfigForm.patchValue(patch);
  }

  onBlueprintConfigChange(value: BlueprintProductFormValue) {
    this.blueprintConfig = value;
    this.prodRelationships = value.selectedItems.map(item => ({
      id: item.id,
      href: item.href,
      relationshipType: 'dependency',
      name: item.name,
    }));
  }

  private buildAttachments(): AttachmentRefOrValue[] {
    const image = this.prodImage ? [{ ...this.prodImage, name: 'Profile Picture' }] : [];
    return [...image, ...this.prodAttachments];
  }
}
