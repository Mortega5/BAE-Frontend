import { CommonModule, DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, DoCheck, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild, inject } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { lastValueFrom, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { IconCategory, POPULAR_ICON_CATEGORIES } from 'src/app/config/popular-icons';
import { FormField, SelectOption } from 'src/app/models/formFields/form-field.model';
import { HELM_DEPLOYMENT_CHARACTERISTICS, isHelmDeploymentCharacteristic } from 'src/app/models/helm-deployment-characteristics.const';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import type { AttachmentRefOrValue, BundledProductSpecification, ProductSpecification, ProductSpecificationCharacteristic, ProductSpecification_Create } from 'src/app/models/tmf/product-catalog';
import type { ResourceSpecification } from 'src/app/models/tmf/resource-catalog';
import type { SoftwareSpecification } from 'src/app/models/tmf/software-catalog';
import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { productSpecPathsOf } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { ApiService, buildApiProductCharacteristics, readApiDefinition, StoredCharacteristic, StoredSpec, withCredentialsConfiguration } from 'src/app/services/api.service';
import { Dataset, datasetReference, DatasetService } from 'src/app/services/dataset.service';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from "src/app/services/local-storage.service";
import { NotificationService } from 'src/app/services/notification.service';
import { PaginationService } from 'src/app/services/pagination.service';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { AttachmentUploadComponent, UploadedAttachment } from 'src/app/shared/forms/attachment-upload/attachment-upload.component';
import { CharacteristicItem } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { CharacteristicRole } from 'src/app/shared/forms/spec-characteristics/spec-characteristics';
import { CharacteristicsStepComponent } from '../characteristics-step/characteristics-step.component';
import { characteristicRoleOfStep, characteristicsToItems, dataspaceCharacteristics, editableCharacteristics, replaceCharacteristics } from '../product-spec-characteristics';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { MarkdownTextareaComponent } from 'src/app/shared/forms/markdown-textarea/markdown-textarea.component';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { StepperStepDirective } from 'src/app/shared/stepper/stepper-step.directive';
import { StepperComponent } from 'src/app/shared/stepper/stepper.component';
import { credentialConfigValidator } from 'src/app/shared/forms/credential-config-fields/credential-config.codec';
import { CharacteristicValueSpecFormComponent } from 'src/app/shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { jsonValidator, noWhitespaceValidator } from 'src/app/validators/validators';
import { environment } from 'src/environments/environment';
import { StepChangedEvent } from '../../../../../shared/stepper/stepper.component';
import { buildDatasetColumns, datasetVisibility, pageOfDatasets } from '../../seller-datasets/dataset-table';
import { buildDatasetProductCharacteristics } from '../../seller-datasets/dataset-policy';
import { DatasetSourceComponent } from '../../seller-datasets/dataset-source/dataset-source.component';
import { DatasetSourceModel } from '../../seller-datasets/dataset-source/dataset-source.model';
import { DatasetUploadProgressComponent } from '../../seller-datasets/dataset-upload-progress/dataset-upload-progress.component';
import { ApiSourceComponent } from '../../seller-apis/api-source/api-source.component';
import { ApiSourceModel } from '../../seller-apis/api-source/api-source.model';
import { buildApiColumns } from '../../seller-apis/api-table';
import { ResourceSpecFormComponent } from '../../seller-resource-spec/resource-spec-form/resource-spec-form.component';
import { API_TEMPLATE } from '../../seller-service-spec/service-spec-form/service-spec-form.component';
import { ServiceSpecsPickerComponent } from 'src/app/shared/forms/service-specs-picker/service-specs-picker.component';
import { BlueprintProductFormComponent, BlueprintProductFormValue } from '../blueprint-product-form/blueprint-product-form.component';
import { buildBundleProductColumns } from '../bundle-product-columns';
import { PendingFiles, PickedFile } from '../pending-files';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';
import { DSP_ACCESS_FIELDS, DSP_DATA_FIELDS, DSP_PROVISIONING_FIELDS, dspFieldsNamed, withDspContext } from '../dsp-field-context';
import { buildSpecContentItemColumns, SpecContentItem, SpecContentItemType } from '../spec-content-item-columns';
import { resourceSpecTypeLabel } from '../../seller-resource-spec/resource-spec-type';
import { lifecycleTabParams } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';

import { AlertComponent } from 'src/app/shared/alert/alert.component';
/** A relationship of the product as the form keeps it: the related product spec is kept whole for the table. */
interface ProdRelationship {
  id?: string;
  href?: string;
  name?: string;
  relationshipType?: string;
  productSpec?: ProductSpecification;
}
interface EndpointUrl { url: string; description: string; name: string }

const isSoftwareSpec = (spec: ResourceSpecification | SoftwareSpecification): spec is SoftwareSpecification => spec?.['@type'] === 'SoftwareSpecification';

/** The detail of an HTTP error the way the proxy answers it. */
function errorDetails(error: unknown): string | undefined {
  const e = error as { error?: { error?: string; message?: string }; message?: string } | null | undefined;
  return e?.error?.error || e?.error?.message || e?.message;
}

type ProductSpecFormStep = 'general' | 'productDetails' | 'bundle' | 'compliance' | 'characteristics' | 'resource' | 'service' |
  'relationships' | 'faqs' | 'orchestrationPlan' | 'dsp_config' | 'datasets' | 'apis' | 'metadata';

const BASE_TEMPLATE_OPTIONS = [
  { value: '', label: 'None' },
  { value: 'BlueprintProductSpecification', label: 'Blueprint Product Specification' },
];
const BLUEPRINT_TEMPLATE = 'BlueprintProductSpecification';
/** Not a TMF @type: it only switches the wizard to dataset mode (a dataset ProductSpec has no custom @type). */
export const DATASET_TEMPLATE = 'dataset';
@Component({
    selector: 'create-product-spec',
    imports: [
        AlertComponent,
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        TranslatePipe,
        FaIconComponent,
        ButtonComponent,
        DynamicFormComponent,
        CharacteristicValueSpecFormComponent,
        AttachmentUploadComponent,
        MarkdownTextareaComponent,
        LoadingSpinnerComponent,
        PaginatedTableComponent,
        TableInputComponent,
        CharacteristicsStepComponent,
        StepperComponent,
        StepperStepDirective,
        ModalComponent,
        ConfirmModalComponent,
        UnsavedChangesModalComponent,
        BlueprintProductFormComponent,
        ResourceSpecFormComponent,
        ServiceSpecsPickerComponent,
        DatasetSourceComponent,
        ApiSourceComponent,
        DatasetUploadProgressComponent,
    ],
    templateUrl: './create-product-spec.component.html',
    styleUrl: './create-product-spec.component.css',
    providers: [DatePipe]
})
export class CreateProductSpecComponent implements OnInit, OnDestroy, DoCheck, LeaveConfirmable {
  private prodSpecService = inject(ProductSpecServiceService);
  private cdr = inject(ChangeDetectorRef);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private resSpecService = inject(ResourceSpecServiceService);
  private paginationService = inject(PaginationService);
  private datePipe = inject(DatePipe);
  private router = inject(Router);
  private translate = inject(TranslateService);
  private notificationService = inject(NotificationService);
  private datasetService = inject(DatasetService);
  private apiService = inject(ApiService);
  private route = inject(ActivatedRoute, { optional: true });

  /** True when embedded inside another flow (e.g. the offer form's product spec picker)
   * instead of routed to as its own page — swaps navigating away for emitting `created`. */
  @Input() embedded = false;
  @Output() created = new EventEmitter<ProductSpecification>();
  /** Only emitted in embedded mode, when the seller backs out instead of creating one. */
  @Output() cancelled = new EventEmitter<void>();

  //PAGE SIZES:
  PROD_SPEC_LIMIT: number = environment.PROD_SPEC_LIMIT;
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
    baseTemplate: new FormControl(''),
    description: new FormControl('', Validators.maxLength(100000)),
    dspCompatible: new FormControl(false),
  });

  //PRODUCT DETAILS INFO (structured description, serialized into a hidden
  // <!--dome:details:start-->...<!--dome:details:end--> fragment appended to description):
  private readonly DETAILS_START = '<!--dome:details:start-->';
  private readonly DETAILS_END = '<!--dome:details:end-->';
  howItWorks = '';
  keyFeatures: { name: string, description: string, icon: string | null }[] = [];
  businessBenefits: { name: string, description: string }[] = [];
  useCases: { name: string, description: string, icon: string | null }[] = [];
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
    { header: 'CREATE_PROD_SPEC._relationship_type', getValue: (rel: ProdRelationship) => rel.relationshipType },
    {
      header: 'CREATE_PROD_SPEC._product_name', getValue: (rel: ProdRelationship) => rel.productSpec?.name,
      cellClass: (rel: ProdRelationship) => this.hasLongWord(rel.productSpec?.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'CREATE_PROD_SPEC._type', hideOnMobile: true, width: 'w-28',
      getValue: (rel: ProdRelationship) => rel.productSpec?.isBundle ? 'CREATE_PROD_SPEC._bundle' : 'CREATE_PROD_SPEC._simple',
    },
    { header: 'CREATE_PROD_SPEC._last_update', type: 'date', hideOnMobile: true, getValue: (rel: ProdRelationship) => rel.productSpec?.lastUpdate },
    {
      header: 'CREATE_PROD_SPEC._actions', type: 'actions', width: 'w-24',
      actions: [{
        icon: faTrash, tooltip: 'CREATE_PROD_SPEC._delete', dataCy: 'productSpecDeleteRelationship',
        buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white', onClick: (rel: ProdRelationship) => this.deleteRel(rel),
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
  showEndpointModal = false;
  endpointUrls: EndpointUrl[] = [];
  endpointUrlColumns: TableColumn<EndpointUrl>[] = [
    { header: 'CREATE_PROD_SPEC._dsp_endpoint_name', getValue: (item: EndpointUrl) => item.name || '-' },
    { header: 'CREATE_PROD_SPEC._dsp_endpoint_url', getValue: (item: EndpointUrl) => item.url, width: 'w-96', cellClass: () => 'break-all' },
    { header: 'CREATE_PROD_SPEC._dsp_endpoint_description', getValue: (item: EndpointUrl) => item.description, cellClass: () => 'break-words' },
    {
      header: 'CREATE_PROD_SPEC._actions', type: 'actions', width: 'w-24',
      actions: [{
        icon: faTrash, tooltip: '_delete', dataCy: 'removeEndpointUrl',
        buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white',
        onClick: (item: EndpointUrl) => this.removeEndpointUrl(this.endpointUrls.indexOf(item)),
      }],
    },
  ];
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
    // The credentials configuration is edited by the same component as the characteristic of that type (fields or JSON, and the saved
    // configurations of the organisation), which works on a control called `value`
    credentialsConfig: new FormGroup({ value: new FormControl('', [Validators.required, credentialConfigValidator]) }),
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
  additionalISOS: { name: string; url: string }[] = [];
  private readonly attachmentService = inject(AttachmentServiceService);
  /** The compliance files that were picked and are uploaded when the product is saved. */
  private readonly pendingCompliance = new PendingFiles();
  selfAtt: ProductSpecificationCharacteristic | null | undefined;

  //SERVICE INFO:

  selectedServiceSpecs: ServiceSpecification[] = [];
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;
  /** Set once the spec is saved, so the navigation back to the list isn't asked about. */
  private leaveAllowed = false;

  //RESOURCE INFO:
  defaultResSort: TableSort = { key: 'lastUpdate', direction: 'desc' };
  selectedResourceSpecs: ResourceSpecification[] = [];
  showCreateResourceSpecModal = false;

  //DATASETS (dataset mode):
  /** A product sells exactly one dataset, and never a public one (anyone can read it, so there is nothing to sell). */
  selectedDataset: Dataset | null = null;
  /** How the dataset is had and what a new one is made from; its name comes from the product's, with a suffix. */
  readonly datasetSource = new DatasetSourceModel('DATASETS._source_existing_hint_dataset', environment.DATA_SPACE_ENABLED);
  /** The upload of the file of a new dataset, while it goes. */
  uploadProgress: number | null = null;
  /** The dataset and the API made so far, kept so that saving again after a later request fails does not make them twice. */
  private createdDataset: Dataset | null = null;
  private createdApi: ServiceSpecification | null = null;
  //APIS (API mode): a product sells exactly one API; its policy is the one its operations give.
  selectedApi: ServiceSpecification | null = null;
  /** A new API, made with the product, or one the seller already has: the last card. */
  readonly apiSource = new ApiSourceModel(undefined, environment.DATA_SPACE_ENABLED);
  readonly apiColumns: TableColumn[] = buildApiColumns();
  readonly datasetColumns = buildDatasetColumns();
  @ViewChild('resourceSpecsTable') private resourceSpecsTable?: PaginatedTableComponent;
  resColumns: TableColumn<ResourceSpecification>[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: (item: ResourceSpecification) => item.name ?? '-', sortKey: 'name' },
    { header: 'CREATE_PROD_SPEC._type', getValue: (item: ResourceSpecification) => resourceSpecTypeLabel(item), hideOnMobile: true, type: 'badge' },
    { header: 'CREATE_PROD_SPEC._status', getValue: (item: ResourceSpecification) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-[140px]', type: 'status-badge', getStatus: (item: ResourceSpecification) => lifecycleStatusBadgeVariant(item.lifecycleStatus ?? ''), sortKey: 'lifecycleStatus' },
    { header: 'CREATE_PROD_SPEC._last_update', getValue: (item: ResourceSpecification) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-[200px]', sortKey: 'lastUpdate' },
  ];

  //RELATIONSHIPS INFO:
  prodRelationships: ProdRelationship[] = [];
  showCreateRel = false;
  prodSpecRelPage = 0;
  prodSpecRelPageCheck = false;
  loadingprodSpecRel = false;
  loadingprodSpecRel_more = false;
  prodSpecRels: ProductSpecification[] = [];
  nextProdSpecRels: ProductSpecification[] = [];
  relFormFields: FormField[] = [
    {
      type: 'select',
      name: 'relType',
      label: 'CREATE_PROD_SPEC._relationship_type',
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
      label: 'CREATE_PROD_SPEC._product_name',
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
  productSpecToCreate: (ProductSpecification_Create & { orchestrationPlan?: { steps: BlueprintProductFormValue['orchestrationSteps'] }; externalId?: string }) | undefined;

  showPublishDraftModal = false;
  loading = false;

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

  get dspEnable(): boolean {
    return environment.DSP_ENABLED && this.DATA_SPACE_ENABLED;
  }

  /** The templates a spec can be created from: blueprints and datasets only when the marketplace has them on. */
  private readonly baseTemplateOptions = [
    ...BASE_TEMPLATE_OPTIONS.filter(option => option.value !== BLUEPRINT_TEMPLATE || environment.BLUEPRINTS_ENABLED),
    ...(environment.DATASETS_ENABLED ? [{ value: DATASET_TEMPLATE, label: 'Dataset' }] : []),
    ...(environment.API_ACCESS_ENABLED ? [{ value: API_TEMPLATE, label: 'API' }] : []),
  ];

  generalFormFields: FormField[] = [
    { type: 'string', name: 'name', label: 'CREATE_PROD_SPEC._product_name', required: true, maxLength: 100, colSpan: 1, dataCy: 'inputName', placeholder: 'CREATE_PROD_SPEC._name_placeholder' },
    { type: 'string', name: 'brand', label: 'CREATE_PROD_SPEC._product_brand', colSpan: 1, dataCy: 'inputBrand' },
    { type: 'string', name: 'version', label: 'CREATE_PROD_SPEC._product_version', required: true, colSpan: 1, dataCy: 'inputVersion' },
    { type: 'string', name: 'number', label: 'CREATE_PROD_SPEC._id_number', colSpan: 1, dataCy: 'inputIdNumber' },
    { type: 'select', name: 'baseTemplate', label: 'CREATE_PROD_SPEC._base_template', options: this.baseTemplateOptions, colSpan: 1 },
    { type: 'markdownTextarea', name: 'description', label: 'CREATE_PROD_SPEC._product_description', placeholder: 'CREATE_PROD_SPEC._product_description_placeholder' },
  ];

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

  dspFormFields: FormField[] = withDspContext([
    { type: 'string', name: 'upstreamAddress', label: 'CREATE_PROD_SPEC._dsp_upstream_address', required: true, colSpan: 1 },
    { type: 'string', name: 'transferPath', label: 'CREATE_PROD_SPEC._dsp_transfer_path', required: false, colSpan: 1 },
    { type: 'select', name: 'transferType', label: 'CREATE_PROD_SPEC._dsp_transfer_type', options: this.transferTypes, colSpan: 1 },
    { type: 'code', name: 'targetSpecification', label: 'CREATE_PROD_SPEC._dsp_targetSpecification', language: 'json', required: true, lineNumbers: false, placeholder: '{"key": "value"}' },
    { type: 'code', name: 'serviceConfiguration', label: 'CREATE_PROD_SPEC._dsp_serviceConfiguration', language: 'json', required: true, lineNumbers: false, placeholder: '{"key": "value"}' },
  ])
  /** The step is drawn in blocks (where the data is, who can reach it, how the access is provisioned): each one has its own fields, kept as they are. */
  dspDataFields = dspFieldsNamed(this.dspFormFields, DSP_DATA_FIELDS);
  dspTargetFields = dspFieldsNamed(this.dspFormFields, DSP_ACCESS_FIELDS);
  dspProvisioningFields = dspFieldsNamed(this.dspFormFields, DSP_PROVISIONING_FIELDS);

  /** The policy of the DSP configuration, which is the authorization policy of the product: it can be loaded from the predefined policies. */
  dspPolicyFields: FormField[] = withDspContext([
    { type: 'odrlPolicy', name: 'policyConfig', label: 'CREATE_PROD_SPEC._dsp_policyConfig', required: true, predefined: 'authorization' }
  ])

  get dspCredentialsForm(): FormGroup {
    return this.dspConfigForm.controls.credentialsConfig;
  }
  get dspConfigurationValid(): boolean {
    return this.endpointUrls.length > 0 && this.dspConfigForm.valid;
  }
  /** A new API is asked for its address (and optionally its OpenAPI document) in the general information. */
  get apiConnectionValid(): boolean {
    return !this.apiMode || this.apiSource.existing || this.apiSource.form.valid;
  }

  get canAdvance(): boolean {
    if (this.currentStepId === 'general') return (this.generalForm?.valid ?? false) && this.apiConnectionValid;
    if (this.currentStepId === 'bundle') {
      return !(this.bundleChecked && this.prodSpecsBundle.length < 2);
    }
    if (this.currentStepId === 'relationships' && this.templateName === 'BlueprintProductSpecification') {
      return this.prodRelationships.length > 0;
    }
    if (this.currentStepId === 'dsp_config') {
      return this.dspConfigurationValid;
    }
    if (this.currentStepId === 'datasets') {
      return this.datasetValid;
    }
    if (this.currentStepId === 'apis') {
      return this.apiSource.existing ? !!this.selectedApi && this.apiSource.credentials.valid : this.apiSource.newValid;
    }

    if (this.currentStepId === 'orchestrationPlan') {
      return this.blueprintConfig?.valid ?? false;
    }
    return true;
  }

  /** The product sells a dataset the seller already has, instead of one made with it. */
  get existingSource(): boolean {
    return this.datasetSource.existing;
  }

  /** What the datasets step needs to be left: the dataset picked, or what a new one is made from. */
  get datasetValid(): boolean {
    return (this.existingSource ? !!this.selectedDataset && this.datasetSource.credentials.valid : this.datasetSource.newValid) && !this.policyError;
  }

  /** The dataset the product sells has the policy of the seller: the one picked, or the one a new dataset is made with. */
  get customDatasetSelected(): boolean {
    if (this.existingSource) return !!this.selectedDataset && datasetVisibility(this.selectedDataset) === 'custom';
    return this.datasetSource.newIsCustom;
  }

  /** First problem with the policy draft, when the selected dataset is custom. */
  get policyError(): string | undefined {
    return this.datasetSource.policyError(this.customDatasetSelected);
  }

  /** The kind of the section the form is opened from (route `data.kind`), when it is one of a kind. */
  get sectionKind(): string | null {
    return this.route?.snapshot?.data?.['kind'] ?? null;
  }

  /** The text of the title and the button: what is made, a dataset spec, an API spec or a blueprint spec, or a plain product spec.
   * It follows the template chosen, which a section of a kind has already locked. */
  get specTitleKey(): string {
    const kind = this.templateName === DATASET_TEMPLATE ? 'dataset'
      : this.templateName === API_TEMPLATE ? 'api'
      : this.templateName === BLUEPRINT_TEMPLATE ? 'blueprint' : this.sectionKind;
    return kind ? `CREATE_PROD_SPEC._create_spec_${kind}` : 'CREATE_PROD_SPEC._create_spec';
  }

  /** The template a section of a kind opens the form with: it is the one the spec is made from, so there is nothing to choose. */
  get lockedTemplate(): string {
    switch (this.sectionKind) {
      case 'dataset': return DATASET_TEMPLATE;
      case 'api': return API_TEMPLATE;
      case 'blueprint': return BLUEPRINT_TEMPLATE;
      default: return '';
    }
  }

  get datasetMode(): boolean {
    return environment.DATASETS_ENABLED && this.templateName === DATASET_TEMPLATE;
  }

  /** A product that sells an API the seller has: chosen as the template, it picks the API and carries the policy that grants it. */
  get apiMode(): boolean {
    return environment.API_ACCESS_ENABLED && this.templateName === API_TEMPLATE;
  }

  /** A blueprint product: its orchestration plan and the products it depends on replace the resources and services. */
  get blueprintMode(): boolean {
    return environment.BLUEPRINTS_ENABLED && this.templateName === BLUEPRINT_TEMPLATE;
  }

  /** A product of a kind (dataset, API or blueprint): what it sells is picked, so it has no resources, services, configuration or bundle of its own. */
  get kindMode(): boolean {
    return this.datasetMode || this.apiMode || this.blueprintMode;
  }

  get templateName(): string {
    return this.generalForm.get('baseTemplate')?.value || '';
  }

  constructor() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          this.cdr.markForCheck();
        }
      })
  }

  ngOnInit() {
    if (this.lockedTemplate) {
      this.generalForm.patchValue({ baseTemplate: this.lockedTemplate });
      this.generalFormFields = this.generalFormFields.filter(field => field.name !== 'baseTemplate');
    }
    this.complianceForm.get('selfAttestation')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(file => { this.onSelfAttestationChange(file); this.cdr.markForCheck(); });
    this.complianceForm.get('additionalAttachments')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(files => { this.onComplianceAttachmentsChange(files); this.cdr.markForCheck(); });
    this.initPartyInfo();
    this.generalForm.get('dspCompatible')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(dspCompatible => {
        this.showDspConfigStep = !!dspCompatible;
        this.cdr.markForCheck();
      });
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

  private serializeItemSection(key: string, title: string, items: { name: string; description: string; icon?: string | null }[], withIcon: boolean): string {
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

  itemListFor(type: 'feature' | 'benefit' | 'usecase') {
    return type === 'feature' ? this.keyFeatures : type === 'benefit' ? this.businessBenefits : this.useCases;
  }

  itemDescriptionLimit(type: 'feature' | 'benefit' | 'usecase' | null): number {
    return type === 'usecase' ? 400 : 200;
  }

  openItemModal(type: 'feature' | 'benefit' | 'usecase', editIdx: number | null = null): void {
    if (editIdx !== null) {
      const existing: { name?: string; description?: string; icon?: string | null } | undefined = this.itemListFor(type)[editIdx];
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
    if (type === 'feature') this.keyFeatures = remaining as typeof this.keyFeatures;
    else if (type === 'benefit') this.businessBenefits = remaining as typeof this.businessBenefits;
    else this.useCases = remaining as typeof this.useCases;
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

  onStepChanged(event: StepChangedEvent): void {
    this.currentStepId = event.stepId as ProductSpecFormStep
    if (this.currentStepId === 'compliance') { this.syncComplianceForm(); }
    switch (this.currentStepId) {
      case 'characteristics':
      case 'metadata':
        this.characteristicItems = this.buildCharacteristicItems();
        break;
      case 'relationships':
        void this.getProdSpecsRel(false);
        break;
    }
    if (event.isLastStep) { this.showFinish(); }
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: string }) => element.id == aux.logged_as)!
        this.partyId = loggedOrg.partyId
      }
    }
  }

  get leaveNeedsConfirmation(): boolean {
    return !(this.embedded || this.leaveAllowed || !this.hasUnsavedChanges());
  }

  confirmLeave(): boolean | Promise<boolean> {
    if (!this.leaveNeedsConfirmation) return true;
    return this.unsavedChangesModal?.confirm(() => {
      this.showFinish();
      this.saveDraft();
    }) ?? true;
  }

  hasUnsavedChanges(): boolean {
    return this.generalForm.dirty || this.dspConfigForm.dirty || !!this.howItWorks?.trim()
      || this.hasSelfAttestation()
      || [this.prodAttachments, this.keyFeatures, this.businessBenefits, this.useCases, this.faqs, this.endpointUrls,
        this.prodChars, this.prodSpecsBundle, this.selectedServiceSpecs, this.selectedResourceSpecs,
        this.prodRelationships, this.additionalISOS].some(list => list.length > 0);
  }

  get canSaveDraft(): boolean {
    return !this.loading && this.generalForm.valid && (!this.generalForm.value.dspCompatible || this.dspConfigurationValid);
  }

  /** Back to the list, on the tab of the status of what was made, when it is known. */
  goBack(status?: string) {
    if (this.embedded) {
      this.cancelled.emit();
      return;
    }
    this.router.navigate([productSpecPathsOf(this.sectionKind).list()], { queryParams: lifecycleTabParams(status) });
  }

  toggleBundleCheck() {
    this.bundleChecked = !this.bundleChecked;
    if (!this.bundleChecked) {
      this.prodSpecsBundle = [];
    }
  }

  /** Keeps only what bundledProductSpecification needs from each selected product spec. */
  onBundleSelectionChange(items: ProductSpecification[]): void {
    this.prodSpecsBundle = items.map(prod => ({
      id: prod.id,
      href: prod.href,
      lifecycleStatus: prod.lifecycleStatus,
      name: prod.name
    }));
  }

  private hasSelfAttestation(): boolean {
    const selfAttestationValue = this.selfAtt?.productSpecCharacteristicValue?.[0]?.value;
    if (typeof selfAttestationValue === 'string') {
      return selfAttestationValue.trim() !== '';
    }
    return !!selfAttestationValue;
  }

  /** Backing value for the self-attestation app-attachment-upload field. */
  get selfAttFile(): UploadedAttachment | null {
    const url = this.selfAtt?.productSpecCharacteristicValue?.[0]?.value;
    return url && typeof url === 'string' ? { name: this.filenameFromComplianceUrl(url), url, attachmentType: '' } : null;
  }

  onSelfAttestationChange(file: PickedFile | null): void {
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

  onComplianceAttachmentsChange(files: PickedFile[] | null): void {
    this.pendingCompliance.remember(files);
    this.additionalISOS = (files || []).map(f => ({ name: 'Compliance:' + f.name, url: f.url }));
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
        this.relFormFields = this.relFormFields.map((field, i) => i === 1 ? { ...field, items: data.items } as FormField : field);
        this.nextProdSpecRels = data.nextItems;
        this.prodSpecRelPage = data.page;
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
      productSpec: prodSpec
    }];
    this.relForm.reset({ relType: 'migration', prodSpec: null });
    console.log(this.prodRelationships)
  }

  deleteRel(rel: ProdRelationship) {
    const index = this.prodRelationships.findIndex(item => item.id === rel.id);
    if (index !== -1) {
      this.prodRelationships = this.prodRelationships.filter((_, i) => i !== index);
    }
    this.cdr.markForCheck();
  }

  getFilteredCharacteristicsForCurrentStep(): ProductSpecificationCharacteristic[] {
    return editableCharacteristics(this.prodChars, this.currentCharacteristicRole, c => this.blueprintMode || !isHelmDeploymentCharacteristic(c));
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

    const softwareSpecs = specs.filter((spec): spec is SoftwareSpecification => spec?.['@type'] === 'SoftwareSpecification');
    const deploymentTypes = await Promise.all(softwareSpecs.map(spec => this.getDeploymentType(spec)));
    const needsHelmDefaults = deploymentTypes.some(type => type === 'helm');

    this.syncHelmDeploymentCharacteristics(needsHelmDefaults);
    this.cdr.markForCheck();
  }

  /** The dataset list endpoint has no total, so all of the seller's datasets are loaded and paged here. */
  fetchDatasets = async (params: PageRequest): Promise<PageResult<Dataset>> =>
    pageOfDatasets((await this.datasetService.listAll()).filter(dataset => datasetVisibility(dataset) !== 'public'), params);

  /** The APIs of the seller that are not retired: a product can sell a draft one, as it can be a draft itself. */
  fetchApis = (params: PageRequest): Promise<PageResult<StoredSpec>> => this.apiService.list(params, this.partyId, ['Active', 'Launched']);

  onApiChange(api: ServiceSpecification | null): void {
    this.selectedApi = api;
    // The product starts with the credentials the API already has (they travel with it), which the seller can still change. An API that has
    // none leaves what the seller wrote, and so does clearing the choice.
    const credentials = api ? readApiDefinition(api).credentialsConfiguration : undefined;
    if (credentials) this.apiSource.setCredentials(JSON.stringify(credentials, null, 2));
  }

  onDatasetChange(dataset: Dataset | null): void {
    this.selectDataset(dataset);
  }

  private selectDataset(dataset: Dataset | null): void {
    // The draft is only worth keeping for the dataset it was written for
    if (dataset?.id !== this.selectedDataset?.id) {
      this.datasetSource.resetPolicy();
    }
    this.selectedDataset = dataset;
    this.datasetSource.policyServerError = '';
  }

  closeCreateResourceSpecModal(): void {
    this.showCreateResourceSpecModal = false;
  }

  async onResourceSpecCreated(created: ResourceSpecification | SoftwareSpecification): Promise<void> {
    this.showCreateResourceSpecModal = false;
    // The answer of the creation may not carry the support package of a software, which is what tells if it is deployed with helm
    const spec = isSoftwareSpec(created) && !created.softwareSupportPackage?.id && created.id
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
    const deploymentChar = (pkg.resourceCharacteristic ?? []).find(c => c.valueType?.toLowerCase() === 'deployment');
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

  showFinish() {
    this.finishChars = [];
    console.log('--- set product data')
    console.log(this.prodChars)
    // A dataset or API product's mark and policy are added below, next to the characteristics the seller edited.
    const editedChars = this.prodChars;
    for (const entry of editedChars) {
      const index = this.finishChars.findIndex(item => item.name === entry.name);
      if (index == -1) {
        this.finishChars.push(entry)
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
          id: 'urn:ngsi-ld:characteristic:' + crypto.randomUUID(),
          name: entry.name,
          productSpecCharacteristicValue: [{
            isDefault: true,
            value: entry.url
          }]
        })
      }
      console.log(this.finishChars)
    }

    // Keep self attestation from compliance step in final payload.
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

    const rels = [];
    for (const entry of this.prodRelationships) {
      rels.push({
        id: entry.id,
        href: entry.href,
        name: entry.name,
        relationshipType: entry.relationshipType
      })
    }
    console.log('rels')
    console.log(rels)
    if (this.generalForm.value.name != null && this.generalForm.value.version != null && this.generalForm.value.brand != null) {
      this.productSpecToCreate = {
        name: this.generalForm.value.name,
        description: this.composeDescription(),
        version: this.generalForm.value.version,
        brand: this.generalForm.value.brand,
        productNumber: this.generalForm.value.number != null ? this.generalForm.value.number : '',
        lifecycleStatus: "Active",
        isBundle: !this.kindMode && this.bundleChecked,
        bundledProductSpecification: this.kindMode ? [] : this.prodSpecsBundle,
        productSpecCharacteristic: this.finishChars,
        // A blueprint keeps its relationships: they are the products it orchestrates
        productSpecificationRelationship: this.kindMode && !this.blueprintMode ? [] : rels,
        attachment: this.buildAttachments(),
        relatedParty: [
          {
            id: this.partyId,
            //href: "http://proxy.docker:8004/party/individual/urn:ngsi-ld:individual:803ee97b-1671-4526-ba3f-74681b22ccf3",
            role: environment.SELLER_ROLE,
            "@referredType": ''
          }
        ],
        // What a dataset or an API product sells is set below: the one picked, or the one made when the product is saved
        resourceSpecification: this.kindMode ? [] : this.selectedResourceSpecs.map(res => ({ id: res.id!, href: res.href })),
        serviceSpecification: this.kindMode ? [] : this.selectedServiceSpecs.map(res => ({ id: res.id!, href: res.href })),
      }
      if (this.datasetMode) {
        if (this.existingSource && this.selectedDataset) this.applyDataset(this.selectedDataset);
      } else if (this.apiMode) {
        if (this.apiSource.existing && this.selectedApi) this.applyApi(this.selectedApi);
      } else if (this.blueprintConfig) {
        this.productSpecToCreate['@type'] = 'BlueprintProductSpecification';
        this.productSpecToCreate['@schemaLocation'] = environment.BLUEPRINT_SCHEMA;
        this.productSpecToCreate['@baseType'] = 'ProductSpecification';
        this.productSpecToCreate.orchestrationPlan = {
          steps: this.blueprintConfig.orchestrationSteps,
        }
      }
    }
    if (!this.kindMode && this.generalForm.value.dspCompatible) {
      this.productSpecToCreate!.productSpecCharacteristic = this.productSpecToCreate?.productSpecCharacteristic || [];
      this.productSpecToCreate!.externalId = crypto.randomUUID();
      this.productSpecToCreate!['@schemaLocation'] = environment.DSP_SCHEMA;
      this.endpointUrls.forEach(endpoint => {
        this.productSpecToCreate!.productSpecCharacteristic!.push({
          id: crypto.randomUUID(),
          description: endpoint.description,
          valueType: 'endpointUrl',
          name: endpoint.name,
          productSpecCharacteristicValue: [
            { value: endpoint.url, isDefault: true }
          ]
        })
      })
      const dspConfigValue = this.dspConfigForm.value;
      this.productSpecToCreate!.productSpecCharacteristic!.push(
        {
          id: "upstreamAddress",
          name: "Address of the upstream serving the data",
          valueType: "upstreamAddress",
          productSpecCharacteristicValue: [
            { value: dspConfigValue.upstreamAddress!, isDefault: true }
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
            { value: JSON.parse(dspConfigValue.credentialsConfig!.value!), isDefault: true }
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
        this.productSpecToCreate!.productSpecCharacteristic!.push({
          id: 'transferPath',
          name: 'transferPath',
          valueType: 'transferPath',
          productSpecCharacteristicValue: [
            { value: dspConfigValue.transferPath, isDefault: true }
          ]
        })
      }
    }
    console.log('PRODUCTO A CREAR:')
    console.log(this.productSpecToCreate)
  }

  /** The product sells the dataset and carries the policy that grants it: the portal's for a private dataset, the seller's, restricted
   * to the dataset, for a custom one. */
  private applyDataset(dataset: Dataset): void {
    const policy = this.datasetSource.policy(this.customDatasetSelected);
    Object.assign(this.productSpecToCreate!, datasetReference(dataset), {
      productSpecCharacteristic: this.DATA_SPACE_ENABLED
        ? withCredentialsConfiguration([...this.finishChars, ...buildDatasetProductCharacteristics(dataset, policy)], this.datasetSource.credentials.text)
        : [...this.finishChars, ...buildDatasetProductCharacteristics(dataset, policy)],
    });
  }

  /** The characteristics of the product of an API with the credentials configuration the seller left in the API step, when it asks for one. */
  private withApiCredentials(characteristics: StoredCharacteristic[]): StoredCharacteristic[] {
    return this.DATA_SPACE_ENABLED ? withCredentialsConfiguration(characteristics, this.apiSource.credentialsText) : characteristics;
  }

  /** The product sells the API, is marked as the one of it and carries the policy its operations give. */
  private applyApi(api: ServiceSpecification): void {
    Object.assign(this.productSpecToCreate!, {
      resourceSpecification: [],
      serviceSpecification: [{ id: api.id, href: api.href ?? api.id, name: api.name }],
      productSpecCharacteristic: this.withApiCredentials([...this.finishChars, ...buildApiProductCharacteristics(api.id!, readApiDefinition(api))]),
    });
  }

  onSubmitProduct() {
    this.showPublishDraftModal = true;
  }

  saveDraft() {
    this.createProduct('Active');
  }

  publish() {
    this.createProduct('Launched');
  }

  /** The dataset or the API a new product sells, when it is made with it, is made first; the product points at it. Each is kept once made, so
   * saving again after the product fails does not make it twice. Resolves false, after telling the seller, when it fails. */
  private async createSoldSource(lifecycleStatus: 'Active' | 'Launched'): Promise<boolean> {
    const name = (this.generalForm.value.name ?? '').trim();
    try {
      if (this.datasetMode && !this.existingSource) {
        if (!this.createdDataset) {
          this.createdDataset = await this.datasetSource.create(this.datasetService, `${name} dataset`, progress => { this.uploadProgress = progress; this.cdr.markForCheck(); });
        }
        this.applyDataset(this.createdDataset);
      } else if (this.apiMode && !this.apiSource.existing) {
        if (!this.createdApi) {
          const definition = this.apiSource.definition({ name: `${name} API`, description: this.generalForm.value.description ?? '', version: this.generalForm.value.version ?? '1.0' });
          this.createdApi = await lastValueFrom(this.apiService.create(definition, this.partyId, lifecycleStatus));
        }
        this.applyApi(this.createdApi);
      }
      return true;
    } catch (error: unknown) {
      console.error('There was an error while making what the product sells!', error);
      this.loading = false;
      this.uploadProgress = null;
      this.showPublishDraftModal = false;
      if (this.datasetMode) {
        const { key, message } = DatasetService.toError(error);
        this.notificationService.showError(key, { details: message });
      } else {
        const details = errorDetails(error);
        this.notificationService.showError('API_ACCESS._save_error', { details });
      }
      return false;
    }
  }

  /** What the seller picked (the image and documents of the product, the compliance files) is uploaded now, when the product is saved, and not when it
   * was dropped. What is already uploaded is left as it is, so saving again after a later request failed does not upload it twice. The product is built
   * again with the stored addresses. Resolves false, after telling the seller, when an upload fails. */
  private async uploadPendingFiles(): Promise<boolean> {
    try {
      const pending = [this.prodImage, ...this.prodAttachments].some(a => a && 'file' in a && a.file)
        || this.pendingCompliance.has(this.selfAtt?.productSpecCharacteristicValue?.[0]?.value as string | undefined)
        || this.additionalISOS.some(c => this.pendingCompliance.has(c.url));
      if (!pending) return true;
      this.prodImage = await this.attachmentService.uploadPending(this.prodImage);
      this.prodAttachments = await this.attachmentService.uploadPending(this.prodAttachments);
      const selfAttValue = this.selfAtt?.productSpecCharacteristicValue?.[0];
      if (selfAttValue) selfAttValue.value = await this.pendingCompliance.resolve(selfAttValue.value as string, this.attachmentService);
      for (const certification of this.additionalISOS) {
        certification.url = await this.pendingCompliance.resolve(certification.url, this.attachmentService);
      }
      this.showFinish();
      return true;
    } catch (error: unknown) {
      console.error('There was an error while uploading the files!', error);
      this.loading = false;
      this.showPublishDraftModal = false;
      this.notificationService.showError('FORMS.ATTACHMENT._upload_error', { details: errorDetails(error) });
      return false;
    }
  }

  private async createProduct(lifecycleStatus: 'Active' | 'Launched') {
    if (!this.productSpecToCreate) return;
    this.loading = true;
    this.cdr.markForCheck();
    try {
      if (!(await this.uploadPendingFiles())) return;
      this.productSpecToCreate!.lifecycleStatus = lifecycleStatus;
      const makesWhatItSells = (this.datasetMode && !this.existingSource) || (this.apiMode && !this.apiSource.existing);
      if (makesWhatItSells && !(await this.createSoldSource(lifecycleStatus))) return;
    } finally {
      this.cdr.markForCheck();
    }
    this.prodSpecService.postProdSpec(this.productSpecToCreate).subscribe({
      next: data => {
        this.loading = false;
        this.showPublishDraftModal = false;
        this.notificationService.showSuccess('CREATE_PROD_SPEC._create_success');
        if (this.embedded) {
          this.created.emit(data);
        } else {
          this.leaveAllowed = true;
          this.goBack(lifecycleStatus);
        }
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('There was an error while creating!', error);
        this.loading = false;
        this.showPublishDraftModal = false;
        const details = error?.error?.error || error?.error?.message || error?.message;
        if (error?.status === 422 && this.customDatasetSelected) this.datasetSource.policyServerError = details;
        this.notificationService.showError('CREATE_PROD_SPEC._save_error', { details });
        this.cdr.markForCheck();
      }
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

  addEndpointUrl(): void {
    if (!this.newEndpointForm.valid) return;
    const { name, url, description } = this.newEndpointForm.value;
    this.endpointUrls = [...this.endpointUrls, { url: url.trim(), description: description.trim(), name: (name ?? '').trim() }];
    this.closeEndpointModal();
  }

  removeEndpointUrl(idx: number): void {
    this.endpointUrls = this.endpointUrls.filter((_, i) => i !== idx);
  }

  openEndpointModal(): void {
    this.newEndpointForm.reset();
    this.showEndpointModal = true;
  }

  closeEndpointModal(): void {
    this.showEndpointModal = false;
    this.newEndpointForm.reset();
  }

  onBlueprintConfigChange(value: BlueprintProductFormValue) {
    this.blueprintConfig = value;
    this.prodRelationships = value.selectedItems.map(item => ({
      id: item.id,
      href: item.href,
      relationshipType: 'dependency',
      name: item.name,
      productSpec: item
    }));
  }

  private buildAttachments(): AttachmentRefOrValue[] {
    const image = this.prodImage ? [{ ...this.prodImage, name: 'Profile Picture' }] : [];
    return [...image, ...this.prodAttachments];
  }
}
