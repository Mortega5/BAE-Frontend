import { reveal } from 'src/app/shared/animations/reveal.animation';
import { CommonModule, DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, DoCheck, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild, Optional } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { filter, lastValueFrom, map, Subject, tap } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { HttpEventType, HttpResponse } from '@angular/common/http';
import { IconCategory, POPULAR_ICON_CATEGORIES } from 'src/app/config/popular-icons';
import { FormField, SelectOption, TableFormField } from 'src/app/models/formFields/form-field.model';
import { HELM_DEPLOYMENT_CHARACTERISTICS } from 'src/app/models/helm-deployment-characteristics.const';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { components } from "src/app/models/product-catalog";
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { productSpecPathsOf, SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { ApiService, buildApiProductCharacteristics, readApiDefinition } from 'src/app/services/api.service';
import { Dataset, DATASET_FORMAT_FIELD, datasetReference, DatasetService, datasetSourceFieldWithExisting, DatasetSource } from 'src/app/services/dataset.service';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from "src/app/services/local-storage.service";
import { NotificationService } from 'src/app/services/notification.service';
import { PaginationService } from 'src/app/services/pagination.service';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { BadgeComponent, BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { DropdownPanelComponent } from 'src/app/shared/dropdown-panel/dropdown-panel.component';
import { AttachmentUploadComponent } from 'src/app/shared/forms/attachment-upload/attachment-upload.component';
import { CharValueType } from 'src/app/shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { CharacteristicItem, CharacteristicsEditorComponent } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { CharacteristicRole, configurableOf, hasCharacteristicRole } from 'src/app/shared/forms/spec-characteristics/spec-characteristics';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { MarkdownTextareaComponent } from 'src/app/shared/forms/markdown-textarea/markdown-textarea.component';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { StepperStepDirective } from 'src/app/shared/stepper/stepper-step.directive';
import { StepperComponent } from 'src/app/shared/stepper/stepper.component';
import { jsonValidator, noWhitespaceValidator } from 'src/app/validators/validators';
import { environment } from 'src/environments/environment';
import { v4 as uuidv4 } from 'uuid';
import { StepChangedEvent } from '../../../../../shared/stepper/stepper.component';
import { buildDatasetColumns, datasetVisibility, pageOfDatasets } from '../../seller-datasets/dataset-table';
import { buildDatasetProductCharacteristics, checkDatasetPolicy, DATASET_POLICY_TEMPLATE } from '../../seller-datasets/dataset-policy';
import { DatasetFileFormatComponent, DATASET_FILE_FIELD, DATASET_URL_FIELD } from '../../seller-datasets/dataset-file-panel/dataset-file-panel.component';
import { DatasetUploadProgressComponent } from '../../seller-datasets/dataset-upload-progress/dataset-upload-progress.component';
import { DATASET_SOLD_VISIBILITY_FIELD } from '../../seller-datasets/dataset-visibility';
import { ApiDefinitionFieldsComponent } from '../../seller-apis/api-definition-fields/api-definition-fields.component';
import { apiSourceField, apiConnectionForm, ApiSource } from '../../seller-apis/api-fields';
import { buildApiColumns } from '../../seller-apis/api-table';
import { hasErrors, operationErrors } from '../../seller-apis/api-validation';
import { ApiDefinition, ApiOperation } from 'src/app/models/api-access.model';
import { ResourceSpecFormComponent } from '../../seller-resource-spec/resource-spec-form/resource-spec-form.component';
import { API_TEMPLATE, ServiceSpecFormComponent } from '../../seller-service-spec/service-spec-form/service-spec-form.component';
import { BlueprintProductFormComponent, BlueprintProductFormValue } from '../blueprint-product-form/blueprint-product-form.component';
import { buildBundleProductColumns } from '../bundle-product-columns';
import { buildSpecContentItemColumns, SpecContentItem, SpecContentItemType } from '../spec-content-item-columns';
import { resourceSpecTypeLabel } from '../../seller-resource-spec/resource-spec-type';
import { lifecycleTabParams } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';

import { AlertComponent } from 'src/app/shared/alert/alert.component';
type CharacteristicValueSpecification = components["schemas"]["CharacteristicValueSpecification"];
type ProductSpecification_Create = components["schemas"]["ProductSpecification_Create"];
type BundledProductSpecification = components["schemas"]["BundledProductSpecification"];
type ProductSpecificationCharacteristic = components["schemas"]["ProductSpecificationCharacteristic"];
type AttachmentRefOrValue = components["schemas"]["AttachmentRefOrValue"];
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
  animations: [reveal],
  selector: 'create-product-spec',
  standalone: true,
  imports: [
    AlertComponent,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TranslateModule,
    FaIconComponent,
    ButtonComponent,
    DynamicFormComponent,
    AttachmentUploadComponent,
    MarkdownTextareaComponent,
    DropdownPanelComponent,
    LoadingSpinnerComponent,
    BadgeComponent,
    PaginatedTableComponent,
    TableInputComponent,
    CharacteristicsEditorComponent,
    StepperComponent,
    StepperStepDirective,
    ContentCardComponent,
    ModalComponent,
    ConfirmModalComponent,
    UnsavedChangesModalComponent,
    BlueprintProductFormComponent,
    ResourceSpecFormComponent,
    ServiceSpecFormComponent,
    DatasetFileFormatComponent,
    DatasetUploadProgressComponent,
    ApiDefinitionFieldsComponent,
  ],
  templateUrl: './create-product-spec.component.html',
  styleUrl: './create-product-spec.component.css',
  providers: [DatePipe],
})
export class CreateProductSpecComponent implements OnInit, OnDestroy, DoCheck, LeaveConfirmable {
  /** True when embedded inside another flow (e.g. the offer form's product spec picker)
   * instead of routed to as its own page — swaps navigating away for emitting `created`. */
  @Input() embedded = false;
  @Output() created = new EventEmitter<any>();
  /** Only emitted in embedded mode, when the seller backs out instead of creating one. */
  @Output() cancelled = new EventEmitter<void>();

  //PAGE SIZES:
  PROD_SPEC_LIMIT: number = environment.PROD_SPEC_LIMIT;
  BUNDLE_ENABLED: boolean = environment.BUNDLE_ENABLED;
  DATA_SPACE_ENABLED: boolean = environment.DATA_SPACE_ENABLED;
  MAX_FILE_SIZE: number = environment.MAX_FILE_SIZE;

  currentStepId: ProductSpecFormStep = 'general';
  showDspConfigStep = false;
  partyId: any = '';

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
  howItWorks: string = '';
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

  readonly relationshipColumns: TableColumn[] = [
    { header: 'CREATE_PROD_SPEC._relationship_type', getValue: (rel: any) => rel.relationshipType },
    {
      header: 'CREATE_PROD_SPEC._product_name', getValue: (rel: any) => rel.productSpec?.name,
      cellClass: (rel: any) => this.hasLongWord(rel.productSpec?.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'CREATE_PROD_SPEC._type', hideOnMobile: true, width: 'w-28',
      getValue: (rel: any) => rel.productSpec?.isBundle ? 'CREATE_PROD_SPEC._bundle' : 'CREATE_PROD_SPEC._simple',
    },
    { header: 'CREATE_PROD_SPEC._last_update', type: 'date', hideOnMobile: true, getValue: (rel: any) => rel.productSpec?.lastUpdate },
    {
      header: 'CREATE_PROD_SPEC._actions', type: 'actions', width: 'w-24',
      actions: [{
        icon: faTrash, tooltip: 'CREATE_PROD_SPEC._delete', dataCy: 'productSpecDeleteRelationship',
        buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white', onClick: (rel: any) => this.deleteRel(rel),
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
  endpointUrls: { url: string; description: string, name: string }[] = [];
  endpointUrlColumns: TableColumn[] = [
    { header: 'CREATE_PROD_SPEC._dsp_endpoint_url', getValue: (item: any) => item.url, width: 'w-96', cellClass: () => 'break-all' },
    { header: 'CREATE_PROD_SPEC._dsp_endpoint_description', getValue: (item: any) => item.description, cellClass: () => 'break-words' },
    {
      header: 'CREATE_PROD_SPEC._actions', type: 'actions', width: 'w-24',
      actions: [{
        icon: faTrash, tooltip: '_delete', dataCy: 'removeEndpointUrl',
        buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white',
        onClick: (item: any) => this.removeEndpointUrl(this.endpointUrls.indexOf(item)),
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
  bundleChecked: boolean = false;
  //final selected products inside bundle
  prodSpecsBundle: BundledProductSpecification[] = [];
  readonly bundleColumns = buildBundleProductColumns();
  fetchBundleProdSpecs = (params: PageRequest): Promise<PageResult<any>> =>
    this.prodSpecService.getProdSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId, undefined);

  //COMPLIANCE PROFILE INFO:
  additionalISOS: any[] = [];
  selfAtt: any;

  //SERVICE INFO:
  defaultServSort: TableSort = { key: 'lastUpdate', direction: 'desc' };

  selectedServiceSpecs: any[] = [];
  showCreateServiceSpecModal = false;
  @ViewChild('serviceSpecsTable') private serviceSpecsTable?: PaginatedTableComponent;
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;
  /** Set once the spec is saved, so the navigation back to the list isn't asked about. */
  private leaveAllowed = false;
  servColumns: TableColumn[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: (item: any) => item.name ?? '-', sortKey: 'name' },
    { header: 'CREATE_PROD_SPEC._status', getValue: (item: any) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-[140px]', type: 'status-badge', getStatus: (item: any) => lifecycleStatusBadgeVariant(item.lifecycleStatus), sortKey: 'lifecycleStatus' },
    { header: 'CREATE_PROD_SPEC._last_update', getValue: (item: any) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-[200px]', sortKey: 'lastUpdate' },
  ];

  //RESOURCE INFO:
  defaultResSort: TableSort = { key: 'lastUpdate', direction: 'desc' };
  selectedResourceSpecs: any[] = [];
  showCreateResourceSpecModal = false;

  //DATASETS (dataset mode):
  /** A product sells exactly one dataset, and never a public one (anyone can read it, so there is nothing to sell). */
  selectedDataset: Dataset | null = null;
  /** The seller's access policy for a custom dataset; kept while the same dataset stays selected. */
  readonly policyForm = new FormGroup({ policy: new FormControl(DATASET_POLICY_TEMPLATE) });
  readonly policyFields: FormField[] = [{
    type: 'odrlPolicy', name: 'policy', label: 'DATASETS._policy_title', hint: 'DATASETS._policy_hint', rows: 12, dataCy: 'datasetPolicy',
  }];
  /** The proxy's message when it refuses the policy (422), shown next to the editor */
  policyServerError = '';
  /** What the dataset is made from, or the dataset of the seller the product reuses: the last card. A file is only offered when the
   * marketplace has a file service. */
  readonly datasetSourceFields: FormField[] = [datasetSourceFieldWithExisting(this.filesEnabled, 'DATASETS._source_existing_hint_dataset')];
  readonly datasetSourceForm: FormGroup = buildFormGroup(this.datasetSourceFields);
  /** What the seller says about a new dataset. Its name comes from the product's, with a suffix. */
  readonly datasetFields: FormField[] = [DATASET_SOLD_VISIBILITY_FIELD];
  readonly datasetForm: FormGroup = buildFormGroup(this.datasetFields);
  readonly datasetFileFields: FormField[] = [DATASET_FILE_FIELD];
  readonly datasetFileForm: FormGroup = buildFormGroup(this.datasetFileFields);
  /** The endpoint and its format are two fields of one form: the format is shown beside the visibility, the endpoint under them. */
  readonly datasetUrlFields: FormField[] = [DATASET_URL_FIELD];
  readonly datasetUrlFormatFields: FormField[] = [DATASET_FORMAT_FIELD];
  readonly datasetUrlForm: FormGroup = buildFormGroup([...this.datasetUrlFields, ...this.datasetUrlFormatFields]);
  /** The upload of the file of a new dataset, while it goes. */
  uploadProgress: number | null = null;
  /** The dataset and the API made so far, kept so that saving again after a later request fails does not make them twice. */
  private createdDataset: Dataset | null = null;
  private createdApi: any = null;
  //APIS (API mode): a product sells exactly one API; its policy is the one its operations give.
  selectedApi: any | null = null;
  /** A new API, made with the product, or one the seller already has: the last card. */
  readonly apiSourceFields: FormField[] = [apiSourceField()];
  readonly apiSourceForm: FormGroup = buildFormGroup(this.apiSourceFields);
  /** The endpoint and the operations of a new API. */
  readonly apiForm: FormGroup = apiConnectionForm();
  apiOperations: ApiOperation[] = [];
  readonly apiColumns: TableColumn[] = buildApiColumns();
  readonly datasetColumns = buildDatasetColumns();
  @ViewChild('resourceSpecsTable') private resourceSpecsTable?: PaginatedTableComponent;
  resColumns: TableColumn[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: (item: any) => item.name ?? '-', sortKey: 'name' },
    { header: 'CREATE_PROD_SPEC._type', getValue: (item: any) => resourceSpecTypeLabel(item), hideOnMobile: true, type: 'badge' },
    { header: 'CREATE_PROD_SPEC._status', getValue: (item: any) => lifecycleStatusLabel(item.lifecycleStatus ?? ''), width: 'w-[140px]', type: 'status-badge', getStatus: (item: any) => lifecycleStatusBadgeVariant(item.lifecycleStatus), sortKey: 'lifecycleStatus' },
    { header: 'CREATE_PROD_SPEC._last_update', getValue: (item: any) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-[200px]', sortKey: 'lastUpdate' },
  ];

  //RELATIONSHIPS INFO:
  prodRelationships: any[] = [];
  showCreateRel: boolean = false;
  prodSpecRelPage = 0;
  prodSpecRelPageCheck: boolean = false;
  loadingprodSpecRel: boolean = false;
  loadingprodSpecRel_more: boolean = false;
  prodSpecRels: any[] = [];
  nextProdSpecRels: any[] = [];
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
        { header: 'CREATE_PROD_SPEC._name', getValue: (item: any) => item.name ?? '-' },
        { header: 'CREATE_PROD_SPEC._type', getValue: (item: any) => item.isBundle ? 'CREATE_PROD_SPEC._bundle' : 'CREATE_PROD_SPEC._simple', width: 'w-28' },
        { header: 'CREATE_PROD_SPEC._last_update', getValue: (item: any) => this.datePipe.transform(item.lastUpdate, 'EEEE, dd/MM/yy, HH:mm') ?? '-', width: 'w-52' },
      ],
    } as FormField,
  ];
  relForm = buildFormGroup(this.relFormFields);

  //ATTACHMENT INFO
  prodAttachments: AttachmentRefOrValue[] = [];
  /** Optional product image, stored as the 'Profile Picture' attachment the rest of the app reads. */
  prodImage: AttachmentRefOrValue | null = null;

  //FINAL PRODUCT USING API CALL STRUCTURE
  productSpecToCreate: ProductSpecification_Create | undefined;

  showPublishDraftModal: boolean = false;
  loading: boolean = false;

  blueprintConfig: BlueprintProductFormValue;

  readonly dataSpaceCharacteristicTypes: string[] = [
    'credentialsConfiguration',
    'authorizationPolicy'
  ];
  readonly dataSpaceJsonCharacteristicTypes: string[] = [
    'credentialsConfiguration',
    'authorizationPolicy'
  ];

  private destroy$ = new Subject<void>();
  /** The compliance step's two uploads, as app-dynamic-form attachment fields. Filled from the
   * self-attestation/additional-certificate state when the step opens; edits flow back through
   * onSelfAttestationChange/onComplianceAttachmentsChange. */
  readonly complianceFields: FormField[] = [
    {
      type: 'attachment', name: 'selfAttestation', label: 'CREATE_PROD_SPEC._upload_self_attestation',
      accept: '.pdf,.doc,.docx', hint: 'CREATE_PROD_SPEC._compliance_panel_desc', dataCy: 'productSpecSelfAttestation'
    },
    {
      type: 'attachment', name: 'additionalAttachments', label: 'CREATE_PROD_SPEC._additional_attachments',
      accept: '.pdf,.doc,.docx', multiple: true, dataCy: 'productSpecComplianceAttachments'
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

  dspFormFields: FormField[] = [
    { type: 'string', name: 'upstreamAddress', label: 'CREATE_PROD_SPEC._dsp_upstream_address', required: true, colSpan: 1 },
    { type: 'string', name: 'transferPath', label: 'CREATE_PROD_SPEC._dsp_transfer_path', required: false, colSpan: 1 },
    { type: 'select', name: 'transferType', label: 'CREATE_PROD_SPEC._dsp_transfer_type', options: this.transferTypes, colSpan: 1 },
    { type: 'code', name: 'targetSpecification', label: 'CREATE_PROD_SPEC._dsp_targetSpecification', language: 'json', required: true, lineNumbers: false, placeholder: '{"key": "value"}' },
    { type: 'code', name: 'serviceConfiguration', label: 'CREATE_PROD_SPEC._dsp_serviceConfiguration', language: 'json', required: true, lineNumbers: false, placeholder: '{"key": "value"}' },
    { type: 'code', name: 'credentialsConfig', label: 'CREATE_PROD_SPEC._dsp_credentialsConfig', language: 'json', required: true, lineNumbers: false, placeholder: '{"key": "value"}' },
    { type: 'odrlPolicy', name: 'policyConfig', label: 'CREATE_PROD_SPEC._dsp_policyConfig', required: true }

  ]
  get canAdvance(): boolean {
    if (this.currentStepId === 'general') return this.generalForm?.valid ?? false;
    if (this.currentStepId === 'bundle') {
      return !(this.bundleChecked && this.prodSpecsBundle.length < 2);
    }
    if (this.currentStepId === 'relationships' && this.templateName === 'BlueprintProductSpecification') {
      return this.prodRelationships.length > 0;
    }
    if (this.currentStepId === 'dsp_config') {
      return this.dspConfigForm.valid ?? false
    }
    if (this.currentStepId === 'datasets') {
      return this.datasetValid;
    }
    if (this.currentStepId === 'apis') {
      return this.apiExisting ? !!this.selectedApi : this.apiValid;
    }

    if (this.currentStepId === 'orchestrationPlan') {
      return this.blueprintConfig?.valid ?? false;
    }
    return true;
  }

  get filesEnabled(): boolean {
    return !!environment.DATASET_FILES_ENABLED;
  }

  get datasetSource(): DatasetSource {
    return this.datasetSourceForm.value.source;
  }
  get urlSource(): boolean {
    return this.datasetSource === 'url';
  }
  get fileSource(): boolean {
    return this.datasetSource === 'file';
  }
  /** The product sells a dataset the seller already has, instead of one made with it. */
  get existingSource(): boolean {
    return this.datasetSource === 'existing';
  }

  /** What the datasets step needs to be left: the dataset picked, or what a new one is made from. */
  get datasetValid(): boolean {
    if (this.existingSource) return !!this.selectedDataset && !this.policyError;
    return this.datasetForm.valid && (this.urlSource ? this.datasetUrlForm.valid : this.datasetFileForm.valid) && !this.policyError;
  }

  get apiExisting(): boolean {
    return (this.apiSourceForm.value.source as ApiSource) === 'existing';
  }

  get apiValid(): boolean {
    return this.apiForm.valid && this.apiOperations.length > 0 && !hasErrors(operationErrors(this.apiOperations));
  }

  onApiOperationsChange(operations: ApiOperation[]): void {
    this.apiOperations = operations;
    this.apiForm.markAsDirty();
  }

  /** The dataset the product sells has the policy of the seller: the one picked, or the one a new dataset is made with. */
  get customDatasetSelected(): boolean {
    if (this.existingSource) return !!this.selectedDataset && datasetVisibility(this.selectedDataset) === 'custom';
    return this.datasetForm.value.visibility === 'custom';
  }

  /** First problem with the policy draft, when the selected dataset is custom. */
  get policyError(): string | undefined {
    return this.customDatasetSelected ? checkDatasetPolicy(this.policyForm.value.policy).error : undefined;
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

  /** A product that sells a dataset or an API: what it sells is picked, so it has no resources, services, configuration or bundle of its own. */
  get kindMode(): boolean {
    return this.datasetMode || this.apiMode;
  }

  get templateName(): string {
    return this.generalForm.get('baseTemplate')?.value || '';
  }

  constructor(
    private prodSpecService: ProductSpecServiceService,
    private cdr: ChangeDetectorRef,
    private localStorage: LocalStorageService,
    private eventMessage: EventMessageService,
    private servSpecService: ServiceSpecServiceService,
    private resSpecService: ResourceSpecServiceService,
    private paginationService: PaginationService,
    private datePipe: DatePipe,
    private router: Router,
    private translate: TranslateService,
    private notificationService: NotificationService,
    private datasetService: DatasetService,
    private apiService: ApiService,
    @Optional() private route?: ActivatedRoute,
  ) {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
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
      .subscribe(file => this.onSelfAttestationChange(file));
    this.complianceForm.get('additionalAttachments')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(files => this.onComplianceAttachmentsChange(files));
    this.initPartyInfo();
    this.generalForm.get('dspCompatible')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(dspCompatible => {
        this.showDspConfigStep = !!dspCompatible;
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

  private serializeItemSection(key: string, title: string, items: any[], withIcon: boolean): string {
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
      const existing: any = this.itemListFor(type)[editIdx];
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
        this.businessBenefits[this.itemModal.editIdx] = entry;
      } else {
        this.businessBenefits.push(entry);
      }
    } else {
      const list = this.itemModal.type === 'feature' ? this.keyFeatures : this.useCases;
      const entry = { name, description, icon: this.itemModal.icon };
      if (this.itemModal.editIdx !== null) {
        list[this.itemModal.editIdx] = entry;
      } else {
        list.push(entry);
      }
    }
    this.closeItemModal();
  }

  removeItem(type: 'feature' | 'benefit' | 'usecase', idx: number): void {
    this.itemListFor(type).splice(idx, 1);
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
        this.getProdSpecsRel(false);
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
        let loggedOrg = aux.organizations.find((element: { id: any; }) => element.id == aux.logged_as)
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
    return !this.loading && this.generalForm.valid && (!this.generalForm.value.dspCompatible || this.dspConfigForm.valid);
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
  onBundleSelectionChange(items: any[]): void {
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
  get selfAttFile(): any {
    const url = this.selfAtt?.productSpecCharacteristicValue?.[0]?.value;
    return url ? { name: this.filenameFromComplianceUrl(url), url, attachmentType: '' } : null;
  }

  onSelfAttestationChange(file: any): void {
    this.selfAtt = file ? {
      id: this.selfAtt?.id || ('urn:ngsi-ld:characteristic:' + uuidv4()),
      name: 'Compliance:SelfAtt',
      productSpecCharacteristicValue: [{ isDefault: true, value: file.url }]
    } : null;
  }

  /** Backing value for the additional-attachments app-attachment-upload field. */
  get additionalAttestationFiles(): any[] {
    return this.additionalISOS.map(c => ({ name: this.normalizeName(c.name), url: c.url, attachmentType: '' }));
  }

  onComplianceAttachmentsChange(files: any[]): void {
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

  fetchResourceSpecs = (params: PageRequest): Promise<PageResult<any>> => {
    return this.resSpecService.getResourceSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId);
  }

  fetchServiceSpecs = (params: PageRequest): Promise<PageResult<any>> => {
    return this.servSpecService.getServiceSpecByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId);
  }

  async getProdSpecsRel(next: boolean) {
    if (next == false) {
      this.loadingprodSpecRel = true;
    }

    let options = {
      "filters": ['Active', 'Launched'],
      "partyId": this.partyId,
      //"sort": undefined,
      //"isBundle": false
    }

    this.paginationService.getItemsPaginated(this.prodSpecRelPage, this.PROD_SPEC_LIMIT, next, this.prodSpecRels, this.nextProdSpecRels, options,
      this.prodSpecService.getProdSpecByUser.bind(this.prodSpecService)).then(data => {
        this.prodSpecRelPageCheck = data.page_check;
        this.prodSpecRels = data.items;
        (this.relFormFields[1] as TableFormField).items = data.items;
        this.nextProdSpecRels = data.nextItems;
        this.prodSpecRelPage = data.page;
        this.loadingprodSpecRel = false;
        this.loadingprodSpecRel_more = false;
      })
  }

  async nextProdSpecsRel() {
    await this.getProdSpecsRel(true);
  }

  saveRel() {
    const { relType, prodSpec } = this.relForm.value;
    this.showCreateRel = false;
    this.prodRelationships.push({
      id: prodSpec.id,
      href: prodSpec.href,
      relationshipType: relType,
      productSpec: prodSpec
    });
    this.relForm.reset({ relType: 'migration', prodSpec: null });
    console.log(this.prodRelationships)
  }

  deleteRel(rel: any) {
    const index = this.prodRelationships.findIndex(item => item.id === rel.id);
    if (index !== -1) {
      console.log('eliminar')
      this.prodRelationships.splice(index, 1);
    }
    this.cdr.detectChanges();
  }

  isJsonCharacteristicType(type: string | undefined): boolean {
    if (!type) {
      return false;
    }
    return this.dataSpaceJsonCharacteristicTypes.includes(type);
  }

  isDataSpaceCharacteristicType(type: string | undefined): boolean {
    if (!type) {
      return false;
    }
    return this.dataSpaceCharacteristicTypes.includes(type);
  }

  getFilteredCharacteristicsForCurrentStep(): ProductSpecificationCharacteristic[] {
    const nonCompliance = this.prodChars.filter((char: any) => !char.name?.startsWith('Compliance:'));
    const plain = nonCompliance.filter((char: any) => !this.isDataSpaceCharacteristicType(char.valueType));
    const role = this.currentCharacteristicRole;
    return role ? plain.filter((char: any) => hasCharacteristicRole(char, role)) : plain;
  }

  /** Which list the current step edits: the metadata of the product, or the options its buyer configures. */
  get currentCharacteristicRole(): CharacteristicRole | undefined {
    return this.currentStepId === 'metadata' ? 'metadata' : this.currentStepId === 'characteristics' ? 'options' : undefined;
  }

  /** The characteristics of the data space configuration, which have their own table in the configuration options step. */
  getDataspaceCharacteristics(): ProductSpecificationCharacteristic[] {
    return this.prodChars.filter((char: any) => !char.name?.startsWith('Compliance:') && this.isDataSpaceCharacteristicType(char.valueType));
  }

  private toItems(characteristics: ProductSpecificationCharacteristic[], role?: CharacteristicRole): CharacteristicItem[] {
    return characteristics.map(c => ({
      id: c.id,
      name: c.name ?? '',
      description: c.description ?? '',
      configurable: role ? configurableOf(role) : c.configurable ?? false,
      valueType: c.valueType as CharValueType,
      values: (c.productSpecCharacteristicValue ?? []) as CharacteristicValueSpecification[],
      schemaLocation: c['@schemaLocation'],
    }));
  }

  private buildCharacteristicItems(): CharacteristicItem[] {
    const editable = this.getFilteredCharacteristicsForCurrentStep();
    const dataspace = this.getDataspaceCharacteristics();
    this.otherCharacteristicNames = this.prodChars.filter(c => !editable.includes(c)).map(c => c.name ?? '');
    this.dataspaceItems = this.toItems(dataspace);
    this.dataspaceOtherNames = this.prodChars.filter(c => !dataspace.includes(c)).map(c => c.name ?? '');
    return this.toItems(editable, this.currentCharacteristicRole);
  }

  /** Replaces the characteristics `previous` with what the editor says they are now. */
  private replaceCharacteristics(previous: ProductSpecificationCharacteristic[], items: CharacteristicItem[]): void {
    const untouched = this.prodChars.filter(c => !previous.includes(c));

    // If a main characteristic was removed, also drop its "- enabled" companion, if any.
    const removedEnabledCompanions = previous
      .filter(c => !c.name?.endsWith('- enabled') && !items.some(item => item.name === c.name))
      .map(c => c.name + ' - enabled');

    const updatedEditable: ProductSpecificationCharacteristic[] = items.map(item => ({
      id: item.id,
      name: item.name,
      description: item.description,
      configurable: item.configurable,
      valueType: item.valueType,
      productSpecCharacteristicValue: item.values as any[],
      ...(item.schemaLocation ? { '@schemaLocation': item.schemaLocation } : {}),
    }));

    this.prodChars = [...untouched, ...updatedEditable].filter(c => !removedEnabledCompanions.includes(c.name ?? ''));
  }

  onCharacteristicsChange(items: CharacteristicItem[]): void {
    this.replaceCharacteristics(this.getFilteredCharacteristicsForCurrentStep(), items);
    this.characteristicItems = items;
  }

  onDataspaceCharacteristicsChange(items: CharacteristicItem[]): void {
    this.replaceCharacteristics(this.getDataspaceCharacteristics(), items);
    this.dataspaceItems = items;
  }

  /** For every selected SoftwareSpecification, fetches its softwareSupportPackage and checks
   * whether its DeploymentDefinition characteristic is of type 'helm'. If any is, the Helm
   * default characteristic (helmValuesOverride) is added to this product spec. */
  async onResourceSpecsChange(specs: any[]): Promise<void> {
    this.selectedResourceSpecs = specs;

    const softwareSpecs = specs.filter(spec => spec?.['@type'] === 'SoftwareSpecification');
    const deploymentTypes = await Promise.all(softwareSpecs.map(spec => this.getDeploymentType(spec)));
    const needsHelmDefaults = deploymentTypes.some(type => type === 'helm');

    this.syncHelmDeploymentCharacteristics(needsHelmDefaults);
  }

  /** The dataset list endpoint has no total, so all of the seller's datasets are loaded and paged here. */
  fetchDatasets = async (params: PageRequest): Promise<PageResult<Dataset>> =>
    pageOfDatasets((await this.datasetService.listAll()).filter(dataset => datasetVisibility(dataset) !== 'public'), params);

  /** The APIs of the seller that are not retired: a product can sell a draft one, as it can be a draft itself. */
  fetchApis = (params: PageRequest): Promise<PageResult<any>> => this.apiService.list(params, this.partyId, ['Active', 'Launched']);

  onApiChange(api: any | null): void {
    this.selectedApi = api;
  }

  onDatasetChange(dataset: Dataset | null): void {
    this.selectDataset(dataset);
  }

  private selectDataset(dataset: Dataset | null): void {
    // The draft is only worth keeping for the dataset it was written for
    if (dataset?.id !== this.selectedDataset?.id) {
      this.policyForm.reset({ policy: DATASET_POLICY_TEMPLATE });
    }
    this.selectedDataset = dataset;
    this.policyServerError = '';
  }

  closeCreateResourceSpecModal(): void {
    this.showCreateResourceSpecModal = false;
  }

  async onResourceSpecCreated(created: any): Promise<void> {
    this.showCreateResourceSpecModal = false;
    await this.onResourceSpecsChange([...this.selectedResourceSpecs, created]);
    this.resourceSpecsTable?.refresh(true);
  }

  closeCreateServiceSpecModal(): void {
    this.showCreateServiceSpecModal = false;
  }

  onServiceSpecCreated(created: any): void {
    this.showCreateServiceSpecModal = false;
    this.selectedServiceSpecs = [...this.selectedServiceSpecs, created];
    this.serviceSpecsTable?.refresh(true);
  }

  /** Resolves a SoftwareSpecification's deployment type ('helm'/'docker') via its
   * softwareSupportPackage's DeploymentDefinition characteristic (value may arrive as an array). */
  private async getDeploymentType(spec: any): Promise<string | undefined> {
    const packageId = spec?.softwareSupportPackage?.id;
    if (!packageId) return undefined;
    const pkg = await lastValueFrom(this.resSpecService.getSoftwareSupportPackage(packageId));
    const deploymentChar = (pkg.resourceCharacteristic ?? []).find((c: any) => c.valueType?.toLowerCase() === 'deployment');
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
      .map(d => ({ ...d, id: 'urn:ngsi-ld:characteristic:' + uuidv4() }));

    this.prodChars = [...this.prodChars, ...missing];
    this.characteristicItems = this.buildCharacteristicItems();
  }

  showFinish() {
    this.finishChars = [];
    console.log('--- set product data')
    console.log(this.prodChars)
    // A dataset or API product's mark and policy are added below, next to the characteristics the seller edited.
    const editedChars = this.prodChars;
    for (let i = 0; i < editedChars.length; i++) {
      const index = this.finishChars.findIndex(item => item.name === editedChars[i].name);
      if (index == -1) {
        this.finishChars.push(editedChars[i])
      }
    }

    for (let i = 0; i < this.additionalISOS.length; i++) {
      console.log('- finish chars antes')
      console.log(this.finishChars)
      console.log('añadiendo additional a finish chars')
      console.log(this.additionalISOS)
      const index = this.finishChars.findIndex(item => item.name === this.additionalISOS[i].name);
      if (index == -1) {
        this.finishChars.push({
          id: 'urn:ngsi-ld:characteristic:' + uuidv4(),
          name: this.additionalISOS[i].name,
          productSpecCharacteristicValue: [{
            isDefault: true,
            value: this.additionalISOS[i].url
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
          : `urn:ngsi-ld:characteristic:${uuidv4()}`);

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

    let rels = [];
    for (let i = 0; i < this.prodRelationships.length; i++) {
      rels.push({
        id: this.prodRelationships[i].id,
        href: this.prodRelationships[i].href,
        name: this.prodRelationships[i].name,
        relationshipType: this.prodRelationships[i].relationshipType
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
        productSpecificationRelationship: this.kindMode ? [] : rels,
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
        resourceSpecification: this.kindMode ? [] : this.selectedResourceSpecs.map(res => ({ id: res.id, href: res.href })),
        serviceSpecification: this.kindMode ? [] : this.selectedServiceSpecs.map(res => ({ id: res.id, href: res.href })),
      }
      if (this.datasetMode) {
        if (this.existingSource && this.selectedDataset) this.applyDataset(this.selectedDataset);
      } else if (this.apiMode) {
        if (this.apiExisting && this.selectedApi) this.applyApi(this.selectedApi);
      } else if (this.blueprintConfig) {
        this.productSpecToCreate['@type'] = 'BlueprintProductSpecification';
        this.productSpecToCreate['@schemaLocation'] = environment.BLUEPRINT_SCHEMA;
        this.productSpecToCreate['@baseType'] = 'ProductSpecification';
        (this.productSpecToCreate as any).orchestrationPlan = {
          steps: this.blueprintConfig.orchestrationSteps,
        }
      }
    }
    if (!this.kindMode && this.generalForm.value.dspCompatible) {
      this.productSpecToCreate!.productSpecCharacteristic = this.productSpecToCreate?.productSpecCharacteristic || [];
      (this.productSpecToCreate! as any).externalId = uuidv4();
      this.productSpecToCreate!['@schemaLocation'] = environment.DSP_SCHEMA;
      this.endpointUrls.forEach(endpoint => {
        this.productSpecToCreate!.productSpecCharacteristic!.push({
          id: uuidv4(),
          description: endpoint.description,
          valueType: 'endpointUrl',
          name: endpoint.name,
          productSpecCharacteristicValue: [
            { value: endpoint.url! as any, isDefault: true }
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
            { value: dspConfigValue.upstreamAddress! as any, isDefault: true }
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
            { value: dspConfigValue.transferType as any, isDefault: true }
          ]
        }
      )

      if (dspConfigValue.transferPath) {
        this.productSpecToCreate!.productSpecCharacteristic!.push({
          id: 'transferPath',
          name: 'transferPath',
          valueType: 'transferPath',
          productSpecCharacteristicValue: [
            { value: dspConfigValue.transferPath as any, isDefault: true }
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
    const policy = this.customDatasetSelected ? checkDatasetPolicy(this.policyForm.value.policy).policy : undefined;
    Object.assign(this.productSpecToCreate!, datasetReference(dataset), {
      productSpecCharacteristic: [...this.finishChars, ...buildDatasetProductCharacteristics(dataset, policy)],
    });
  }

  /** The product sells the API, is marked as the one of it and carries the policy its operations give. */
  private applyApi(api: any): void {
    Object.assign(this.productSpecToCreate!, {
      resourceSpecification: [],
      serviceSpecification: [{ id: api.id, href: api.href ?? api.id, name: api.name }],
      productSpecCharacteristic: [...this.finishChars, ...buildApiProductCharacteristics(api.id, readApiDefinition(api))],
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
        if (!this.createdDataset) this.createdDataset = await this.createDataset(name);
        this.applyDataset(this.createdDataset);
      } else if (this.apiMode && !this.apiExisting) {
        if (!this.createdApi) {
          const definition: ApiDefinition = {
            name: `${name} API`,
            description: this.generalForm.value.description ?? '',
            version: this.generalForm.value.version ?? '1.0',
            url: (this.apiForm.value.url ?? '').trim(),
            operations: this.apiOperations,
          };
          this.createdApi = await lastValueFrom(this.apiService.create(definition, this.partyId, lifecycleStatus));
        }
        this.applyApi(this.createdApi);
      }
      return true;
    } catch (error: any) {
      console.error('There was an error while making what the product sells!', error);
      this.loading = false;
      this.uploadProgress = null;
      this.showPublishDraftModal = false;
      if (this.datasetMode) {
        const { key, message } = DatasetService.toError(error);
        this.notificationService.showError(key, { details: message });
      } else {
        const details = error?.error?.error || error?.error?.message || error?.message;
        this.notificationService.showError('API_ACCESS._save_error', { details });
      }
      return false;
    }
  }

  private async createDataset(productName: string): Promise<Dataset> {
    const { visibility } = this.datasetForm.value;
    const url = this.urlSource ? (this.datasetUrlForm.value.url ?? '').trim() : undefined;
    const file: File | undefined = this.fileSource ? this.datasetFileForm.value.file.file : undefined;
    const dataset = await lastValueFrom(this.datasetService.create({ name: `${productName} dataset`, visibility, ...(url ? { url, format: this.datasetUrlForm.value.format } : {}) }, file).pipe(
      tap(event => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.uploadProgress = Math.round((100 * event.loaded) / event.total);
        }
      }),
      filter((event): event is HttpResponse<Dataset> => event.type === HttpEventType.Response),
      map(event => event.body as Dataset),
    ));
    this.uploadProgress = null;
    return dataset;
  }

  private async createProduct(lifecycleStatus: 'Active' | 'Launched') {
    if (!this.productSpecToCreate) return;
    this.productSpecToCreate.lifecycleStatus = lifecycleStatus;
    this.loading = true;
    const makesWhatItSells = (this.datasetMode && !this.existingSource) || (this.apiMode && !this.apiExisting);
    if (makesWhatItSells && !(await this.createSoldSource(lifecycleStatus))) return;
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
      },
      error: error => {
        console.error('There was an error while creating!', error);
        this.loading = false;
        this.showPublishDraftModal = false;
        const details = error?.error?.error || error?.error?.message || error?.message;
        if (error?.status === 422 && this.customDatasetSelected) this.policyServerError = details;
        this.notificationService.showError('CREATE_PROD_SPEC._save_error', { details });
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

  getValuePreview(value: any, maxLength = 80): string {
    if (value === null || value === undefined) {
      return '';
    }

    let rawValue = '';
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
    this.newEndpointForm.reset();
  }

  removeEndpointUrl(idx: number): void {
    this.endpointUrls = this.endpointUrls.filter((_, i) => i !== idx);
  }

  onBlueprintConfigChange(value: BlueprintProductFormValue) {
    this.blueprintConfig = value;
    this.prodRelationships = value.selectedItems.map((item: any) => ({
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
