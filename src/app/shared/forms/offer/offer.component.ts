import { AlertComponent } from 'src/app/shared/alert/alert.component';
import { characteristicsChanged } from 'src/app/shared/forms/spec-characteristics/spec-characteristics';
import { SpecCharacteristicsComponent } from 'src/app/shared/forms/spec-characteristics/spec-characteristics.component';
import { ApiDefinition } from 'src/app/models/api-access.model';
import { CredentialsConfigSectionComponent } from 'src/app/shared/forms/credentials-config/credentials-config-section.component';
import { CredentialsConfigModel } from 'src/app/shared/forms/credentials-config/credentials-config.model';
import { ApiService, apiIdOf, credentialsConfigurationOf, isApiProduct, readApiDefinition, withCredentialsConfiguration } from 'src/app/services/api.service';
import { isSystemCategoryId, OFFER_KIND_API, OFFER_KIND_BLUEPRINT, OFFER_KIND_DATASET, OFFER_KIND_SOFTWARE, OfferKind, offerKindOf, systemCategoryIdOf, withKindCategory } from 'src/app/models/offer-kind.model';
import { ApiSourceComponent } from 'src/app/pages/seller-offerings/offerings/seller-apis/api-source/api-source.component';
import { ApiSourceModel } from 'src/app/pages/seller-offerings/offerings/seller-apis/api-source/api-source.model';
import { BlueprintProductFormComponent, BlueprintProductFormValue } from 'src/app/pages/seller-offerings/offerings/seller-product-spec/blueprint-product-form/blueprint-product-form.component';
import { inject, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, ViewChild } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { TranslatePipe, TranslateService } from "@ngx-translate/core";
import { HttpEventType, HttpResponse } from '@angular/common/http';
import { lastValueFrom, Subject, Subscription } from 'rxjs';
import { filter, map, takeUntil, tap } from 'rxjs/operators';
import { searchCategoriesConfig } from 'src/app/data/availableFilters';
import { SelectOption } from 'src/app/models/formFields/form-field.model';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { Dataset, datasetReference, datasetReferenceIds, DatasetReplacement, DatasetService, DatasetVisibility, isExternalDataset } from 'src/app/services/dataset.service';
import { DatasetSourceComponent } from 'src/app/pages/seller-offerings/offerings/seller-datasets/dataset-source/dataset-source.component';
import { DatasetSourceModel } from 'src/app/pages/seller-offerings/offerings/seller-datasets/dataset-source/dataset-source.model';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { DATASET_REPLACE_FIELDS, DatasetFilePanelComponent, datasetReplacement, showStoredDataset } from 'src/app/pages/seller-offerings/offerings/seller-datasets/dataset-file-panel/dataset-file-panel.component';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { buildSoftwareConfigForm, SoftwarePackageConfigComponent } from '../software-package-config/software-package-config.component';
import { deploymentCharacteristics, softwareResourceExtras } from '../software-package-config/software-resource-payload';
import { HELM_DEPLOYMENT_CHARACTERISTICS } from 'src/app/models/helm-deployment-characteristics.const';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';
import { OfferLifecycleService } from 'src/app/services/offer-lifecycle.service';
import { datasetVisibility, datasetVisibilityBadgeVariant } from 'src/app/pages/seller-offerings/offerings/seller-datasets/dataset-table';
import { isSellerCharacteristic, isSoldKindCharacteristic, productSpecKind, softwareResourceRefOf } from 'src/app/pages/seller-offerings/offerings/seller-product-spec/product-spec-type';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';
import { ServiceSpecsPickerComponent } from 'src/app/shared/forms/service-specs-picker/service-specs-picker.component';
import { PolicyValidationService } from 'src/app/services/policy-validation.service';
import { buildDatasetProductCharacteristics, restrictDatasetPolicy } from 'src/app/pages/seller-offerings/offerings/seller-datasets/dataset-policy';
import { DatasetPolicyEdit } from 'src/app/pages/seller-offerings/offerings/seller-datasets/dataset-policy-edit';
import { ClaimRestrictionsComponent } from 'src/app/shared/forms/claim-restrictions/claim-restrictions.component';
import { claimsOf } from 'src/app/shared/forms/claim-restrictions/claim-restrictions';
import { DatasetUploadProgressComponent } from 'src/app/pages/seller-offerings/offerings/seller-datasets/dataset-upload-progress/dataset-upload-progress.component';
import { fetchAllPages } from 'src/app/models/pagination.model';
import type { AttachmentRefOrValue, Catalog, Category, ProductOfferingPrice, ProductOffering_Create, ProductSpecification, ProductSpecificationCharacteristic, ServiceSpecificationRef, StoredProductOfferingPrice } from 'src/app/models/tmf/product-catalog';
import type { Individual, Organization } from 'src/app/models/tmf/party-catalog';
import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import { errorDetail } from 'src/app/pages/seller-offerings/offerings/seller-product-spec/spec-error';
import { BlueprintProductSpecificationCreate, ComponentInput, LoadedPriceComponent, LoadedPricePlan, OfferPayload, OfferTerm, OfferUpdatePayload, PlanInput, PreviewProductOffering, PriceRelationship, StoredOffering } from './offer.model';
import type { PriceComponent, PricePlan } from './price-plans/price-plan.model';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { BadgeComponent, BadgeStatus, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { SearchSelectComponent } from 'src/app/shared/search-select/search-select.component';
import { StepperStepDirective } from 'src/app/shared/stepper/stepper-step.directive';
import { StepChangedEvent, StepperComponent } from 'src/app/shared/stepper/stepper.component';
import { environment } from '../../../../environments/environment';
import { FormChangeState, LoginInfo, PricePlanChangeState } from "../../../models/interfaces";
import { ApiServiceService } from "../../../services/product-service.service";
import { EdcContractDefinitionComponent } from "./edc-contract-definition/edc-contract-definition.component";
import { GeneralInfoComponent } from "./general-info/general-info.component";
import { LicenseComponent } from "./license/license.component";
import { PricePlansComponent } from "./price-plans/price-plans.component";
import { ProcurementModeComponent } from "./procurement-mode/procurement-mode.component";
import { ProdSpecComponent } from "./prod-spec/prod-spec.component";
import { CharacteristicConstraintValueUse } from "../../price-plan-constraint.utils";


const CONSTRAINT_PRICE_TYPE = 'constraint';
const DISCOUNT_PRICE_TYPE = 'discount';

import { AttachmentUploadComponent } from 'src/app/shared/forms/attachment-upload/attachment-upload.component';
import { ProductDetailsFormComponent } from 'src/app/shared/forms/product-details/product-details-form.component';
import { ProductDetails, composeDescription, emptyProductDetails, hasProductDetails, parseDescription } from 'src/app/shared/forms/product-details/product-details.utils';
import { previewPricesFromPlans } from './offer-preview.util';
import { lifecycleTabParams } from 'src/app/shared/lifecycle-tabs/lifecycle-tab-state';
import { addDuration, diffIn, DurationUnit } from 'src/app/shared/date-utils';
@Component({
    selector: 'app-offer-form',
    imports: [
        ClaimRestrictionsComponent,
        AlertComponent,
        GeneralInfoComponent,
        TranslatePipe,
        ProdSpecComponent,
        ReactiveFormsModule,
        FormsModule,
        LicenseComponent,
        PricePlansComponent,
        ProcurementModeComponent,
        EdcContractDefinitionComponent,
        BadgeComponent,
        ButtonComponent,
        ConfirmModalComponent,
        UnsavedChangesModalComponent,
        LoadingSpinnerComponent,
        SearchSelectComponent,
        StepperComponent,
        StepperStepDirective,
        DynamicFormComponent,
        DatasetUploadProgressComponent,
        DatasetFilePanelComponent,
        CopyButtonComponent,
        DatasetSourceComponent,
        ApiSourceComponent,
        CredentialsConfigSectionComponent,
        SpecCharacteristicsComponent,
        AttachmentUploadComponent,
        ProductDetailsFormComponent,
        PaginatedTableComponent,
        BlueprintProductFormComponent,
        SoftwarePackageConfigComponent,
        ServiceSpecsPickerComponent,
    ],
    templateUrl: './offer.component.html',
    styleUrl: './offer.component.css'
})
export class OfferComponent implements OnInit, OnChanges, OnDestroy, LeaveConfirmable {
  private api = inject(ApiServiceService);
  private eventMessage = inject(EventMessageService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private accountService = inject(AccountServiceService);
  private localStorage = inject(LocalStorageService);
  private notificationService = inject(NotificationService);
  private datasetService = inject(DatasetService);
  private prodSpecService = inject(ProductSpecServiceService);
  private resSpecService = inject(ResourceSpecServiceService);
  private apiAccess = inject(ApiService);
  private offerLifecycle = inject(OfferLifecycleService);
  private translate = inject(TranslateService);
  /** OnPush: whatever changes after an await, in a subscription or from the host page (preview, leave guard) is marked by hand. */
  private cdr = inject(ChangeDetectorRef);


  @Input() formType: 'create' | 'update' = 'create';
  @Input() offer: StoredOffering = {};
  @Input() partyId!: string;
  /** Selling a dataset: the dataset and its product are made, from the name of the offer, right before the offer itself. */
  @Input() dataset = false;
  /** Selling an API: the API and its product are made, from the name of the offer, right before the offer itself. */
  @Input() apiOffer = false;
  /** Selling a blueprint: its product, with the orchestration plan the seller defines here, is made right before the offer itself. */
  @Input() blueprintOffer = false;
  /** Selling a software: its resource specification (with the package deployment the seller defines here) and its product are made, in that
   * order, right before the offer itself. */
  @Input() softwareOffer = false;
  @Output() previewRequested = new EventEmitter<PreviewProductOffering>();
  /** Submitting first shows the preview; the host calls publish()/saveDraft()/confirmUpdate() once it's confirmed there. */
  @Output() submitPreviewRequested = new EventEmitter<PreviewProductOffering>();

  //API MODE: where the API is served from and which operations it has. Its name and the one of its product come from the offer's.
  /** A new API, made with the product, or the product of one the seller already has: the last card. Only an offer being made has the choice. */
  readonly apiSource = new ApiSourceModel('API_ACCESS._source_existing_hint_product', environment.DATA_SPACE_ENABLED);
  /** The product of an API the offer reuses, when the seller chose one of their own instead of making an API and a product.
   * It comes with its access policy, which a product cannot change once made. */
  selectedExistingApiProdSpec: ProductSpecification | null = null;
  readonly existingApiProdSpecColumns: TableColumn[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: (item: ProductSpecification) => item.name ?? '-', sortKey: 'name', cellClass: (item: ProductSpecification) => (item.name ?? '').split(/\s+/).some((word: string) => word.length > 20) ? 'break-all' : 'break-words' },
    { header: 'API_ACCESS._version', getValue: (item: ProductSpecification) => item.version ?? '-', width: 'w-[120px]', hideOnMobile: true },
  ];
  /** The launched products of the seller that sell an API. They cannot be asked for apart, so all of the seller's are loaded and the
   * APIs are kept and paged here. */
  fetchExistingApiProdSpecs = async (params: PageRequest): Promise<PageResult<ProductSpecification>> => {
    const specs = await fetchAllPages(page => this.prodSpecService.getProdSpecByUserPaged(page, undefined, ['Launched'], this.partyId, undefined));
    const sold = specs.filter(spec => productSpecKind(spec) === OFFER_KIND_API);
    return { items: sold.slice(params.offset, params.offset + params.limit), total: sold.length };
  };
  onExistingApiProdSpecChange(prodSpec: ProductSpecification | null): void {
    this.selectedExistingApiProdSpec = prodSpec;
  }
  /** The offer is for a product the seller already has, of a dataset or of an API: nothing is made for it. */
  get reusesProduct(): boolean {
    return this.existingSource || this.apiExisting;
  }

  /** The offer sells the product of an API the seller already has, instead of one made with it. */
  get apiExisting(): boolean {
    return this.apiOffer && this.apiSource.existing;
  }
  /** The product of the offer sells an API, so the product step is replaced by the API's definition (update). */
  apiProduct = false;
  /** The offer asks for the credentials configuration of the product of an API, before its operations: it is part of the data space configuration. */
  readonly credentialsEnabled = environment.DATA_SPACE_ENABLED;
  /** The credentials configuration of the product as it was loaded, to know whether the seller changed it. */
  private loadedApiCredentials = '';
  /** The characteristics of the product of an API with the credentials configuration the seller left in the API step. */
  private withApiCredentials(characteristics: ProductSpecificationCharacteristic[]): ProductSpecificationCharacteristic[] {
    return this.credentialsEnabled ? withCredentialsConfiguration(characteristics, this.apiSource.credentialsText) : characteristics;
  }
  /** The characteristics of the product of a dataset with the credentials configuration the seller left in the dataset step, when it asks for one. */
  private withDatasetCredentials(characteristics: ProductSpecificationCharacteristic[], credentials: CredentialsConfigModel = this.datasetSource.credentials): ProductSpecificationCharacteristic[] {
    return this.credentialsEnabled ? withCredentialsConfiguration(characteristics, credentials.text) : characteristics;
  }
  /** The text of a credentials configuration in one form, whatever its blanks, so that reading it back is not a change. */
  private static credentialsKey(text: string): string {
    try { return JSON.stringify(JSON.parse(text)); } catch { return text.trim(); }
  }
  get apiCredentialsChanged(): boolean {
    return this.credentialsEnabled
      && OfferComponent.credentialsKey(this.apiSource.credentialsText) !== OfferComponent.credentialsKey(this.loadedApiCredentials);
  }

  /** The API as stored when the offer was loaded: what an edit is compared with, and the id of its service. */
  private storedApi?: { id: string; definition: ApiDefinition };
  /** What describes the product of a dataset or an API, and what its buyer configures: the characteristics of the product the seller edits, in the
   * metadata and the configuration options steps. The product is the only one that keeps them: the mark and the policy the portal writes, and the
   * characteristics with a step of their own (compliance, data space), are not part of them and are kept as they are. */
  characteristics: ProductSpecificationCharacteristic[] = [];
  private loadedCharacteristics: ProductSpecificationCharacteristic[] = [];

  /** The characteristics of a product the seller edits here. */
  private editableCharacteristics(prodSpec: ProductSpecification | null | undefined): ProductSpecificationCharacteristic[] {
    return (prodSpec?.productSpecCharacteristic ?? []).filter(isSellerCharacteristic);
  }

  /** The characteristics of a product as it is saved: the ones that are not the seller's to edit here, and then the ones that are. */
  private productCharacteristics(prodSpec: ProductSpecification | null | undefined): ProductSpecificationCharacteristic[] {
    return [...(prodSpec?.productSpecCharacteristic ?? []).filter(c => !isSellerCharacteristic(c)), ...this.characteristics];
  }

  /** The seller has changed the metadata or the configuration options of the product. */
  get characteristicsEdited(): boolean {
    return characteristicsChanged(this.characteristics, this.loadedCharacteristics);
  }
  /** The offer asks for the definition of an API (its endpoint and operations): a new one, or the one the offer edits. */
  get hasApiStep(): boolean {
    return (this.apiOffer && !this.apiExisting) || this.apiProduct;
  }
  get hasCharacteristicsStep(): boolean {
    return this.hasApiStep || this.datasetProduct || (this.dataset && !this.existingSource) || this.softwareOffer || this.softwareProduct;
  }
  onCharacteristicsChange(characteristics: ProductSpecificationCharacteristic[]): void {
    this.characteristics = characteristics;
    this.trackRemovedCharacteristics();
  }

  /** The product the price plans are made on: a product of a dataset or an API that is not made yet has no characteristics, and one that is made has
   * them as of its last save. So the plans see the product with the characteristics as they are now.
   * Kept while neither the product nor the characteristics change, since an input that is a new object at every check never settles. */
  get pricePlansProdSpec(): ProductSpecification | null {
    const spec = this.productOfferForm.get('prodSpec')?.value;
    if (!this.hasCharacteristicsStep) return spec;
    if (this.pricePlansSpecCache?.spec !== spec || this.pricePlansSpecCache?.characteristics !== this.characteristics) {
      this.pricePlansSpecCache = { spec, characteristics: this.characteristics, value: { ...spec, productSpecCharacteristic: this.productCharacteristics(spec) } };
    }
    return this.pricePlansSpecCache.value;
  }
  private pricePlansSpecCache?: { spec: ProductSpecification | null; characteristics: ProductSpecificationCharacteristic[]; value: ProductSpecification };

  /** The names, by id, of every characteristic the product has had in this form, and the ids the seller removed after having made price plans. */
  private readonly characteristicNames = new Map<string, string | undefined>();
  private removedCharacteristicIds = new Set<string>();

  private trackRemovedCharacteristics(): void {
    [...this.loadedCharacteristics, ...this.characteristics].forEach(c => c?.id && this.characteristicNames.set(c.id, c.name));
    const current = new Set(this.characteristics.map(c => c.id));
    this.removedCharacteristicIds = new Set([...this.characteristicNames.keys()].filter(id => !current.has(id)));
  }

  /** The names of the characteristics that price plans are made on and the product does not have any more: the offer would be saved with
   * plans on characteristics that do not exist. */
  get removedCharacteristicsInUse(): string[] {
    if (this.removedCharacteristicIds.size === 0) return [];
    const plans = JSON.stringify(this.productOfferForm.get('pricePlans')?.value ?? []);
    return [...this.removedCharacteristicIds].filter(id => plans.includes(id)).map(id => this.characteristicNames.get(id) ?? id);
  }
  /** The API and product made so far, kept so that saving again after a later request fails does not duplicate them. */
  private createdApi: (ServiceSpecification & { id: string }) | null = null;
  /** The resource specification of the software made so far, kept for the same reason. */
  private createdResSpec: { id?: string; href?: string } | null = null;

  /** Optional image of the product a dataset or an API is sold as, kept as the 'Profile Picture' attachment the rest of the app reads. */
  soldImage: AttachmentRefOrValue | null = null;
  /** Optional documents (PDF, Word) attached to the product a dataset or an API is sold as. */
  soldAttachments: AttachmentRefOrValue[] = [];
  private storedSoldImageUrl: string | null = null;
  private storedSoldAttachmentUrls = '';
  /** Optional details of the product a dataset or an API is sold as (how it works, key features...), kept in the description of the product. */
  soldDetails: ProductDetails = emptyProductDetails();
  /** The sections of the stored details this form does not edit, and the text of the stored description, kept when saving them again. */
  private soldFaqsHtml = '';
  private soldOverview = '';
  private storedSoldDetails = JSON.stringify(emptyProductDetails());
  /** Whether the advanced configuration of the general info step is open. */
  advancedConfigOpen = false;
  /** The description to store in the product: the plain text, with the details after it. */
  private soldDescription(overview: string): string {
    return composeDescription(overview, this.soldDetails, this.soldFaqsHtml, key => this.translate.instant(key));
  }
  private get soldImageAttachments(): AttachmentRefOrValue[] {
    const image = this.soldImage ? [{ ...this.soldImage, name: 'Profile Picture' }] : [];
    return [...image, ...(this.soldAttachments ?? [])];
  }
  private soldAttachmentUrls(): string {
    return (this.soldAttachments ?? []).map(a => a?.url).join('|');
  }
  get soldImageChanged(): boolean {
    return (this.soldImage?.url ?? null) !== this.storedSoldImageUrl || this.soldAttachmentUrls() !== this.storedSoldAttachmentUrls
      || JSON.stringify(this.soldDetails) !== this.storedSoldDetails;
  }
  private loadSoldImage(prodSpec: ProductSpecification | null | undefined): void {
    const attachments = prodSpec?.attachment ?? [];
    const picture = attachments.find(a => a?.name === 'Profile Picture');
    this.soldImage = picture ?? null;
    this.soldAttachments = attachments.filter(a => a !== picture);
    this.storedSoldImageUrl = picture?.url ?? null;
    this.storedSoldAttachmentUrls = this.soldAttachmentUrls();
    const parsed = parseDescription(prodSpec?.description);
    this.soldOverview = parsed.overview;
    this.soldDetails = parsed.details;
    this.soldFaqsHtml = parsed.faqsHtml;
    this.storedSoldDetails = JSON.stringify(parsed.details);
    // Show the advanced configuration already open when it has something in it
    this.advancedConfigOpen = this.soldAttachments.length > 0 || hasProductDetails(parsed.details);
  }
  /** Writes the image and the documents of the sold product. Resolves false, after telling the seller, when it fails. */
  private async saveSoldImage(): Promise<boolean> {
    try {
      const detailsChanged = JSON.stringify(this.soldDetails) !== this.storedSoldDetails;
      await lastValueFrom(this.prodSpecService.updateProdSpec({
        attachment: this.soldImageAttachments,
        ...(detailsChanged ? { description: this.soldDescription(this.soldOverview) } : {}),
      }, this.selectedProdSpec.id!));
      this.storedSoldDetails = JSON.stringify(this.soldDetails);
      this.storedSoldImageUrl = this.soldImage?.url ?? null;
      this.storedSoldAttachmentUrls = this.soldAttachmentUrls();
      return true;
    } catch (error) {
      console.error('There was an error while saving the product image!', error);
      this.loading = false;
      this.notificationService.showError('CREATE_PROD_SPEC._save_error', { details: this.extractErrorDetail(error) });
      return false;
    }
  }

  //BLUEPRINT MODE: the orchestration plan of the product the offer sells. Its name and description come from the offer's.
  blueprintConfig?: BlueprintProductFormValue;

  /** The offer sells a blueprint: the one being made, or the one being edited. */
  get isBlueprint(): boolean {
    return this.blueprintOffer || offerKindOf(this.offer) === OFFER_KIND_BLUEPRINT;
  }

  //SOFTWARE MODE: the package deployment (and the optional configuration) of the resource specification the offer sells.
  softwareDeployment: FormGroup | null = null;
  /** The optional configuration of the package: the form is kept here so that what was typed survives leaving the step. */
  readonly softwareConfiguration: FormGroup = buildSoftwareConfigForm();
  /** The deployment as it was last typed, to start the step from it when it is opened again (the step is destroyed when left). */
  softwareDeploymentValue?: unknown;
  private softwareFormsSub?: Subscription;

  /** The offer sells a software that is already stored (update): its package deployment and configuration are loaded into the step. */
  softwareProduct = false;
  /** The resource specification of the software as stored: what an edit is saved onto. */
  private storedSoftware?: { id: string };

  //SOFTWARE MODE, services: the service specifications the product of the software includes (the same step as in a product specification).
  selectedServiceSpecs: ServiceSpecificationRef[] = [];
  /** The ids of the service specifications the stored product includes, to tell whether the seller changed them. */
  private storedServiceSpecIds: string[] = [];
  onServiceSpecsChange(specs: ServiceSpecification[]): void {
    this.selectedServiceSpecs = specs as ServiceSpecificationRef[];
    this.productOfferForm.markAsDirty();
  }

  private get serviceSpecRefs(): { id: string; href: string }[] {
    return this.selectedServiceSpecs.map(spec => ({ id: spec.id, href: spec.href ?? spec.id }));
  }

  /** The seller added or removed a service specification of the stored software product. */
  get serviceSpecsChanged(): boolean {
    const ids = this.selectedServiceSpecs.map(spec => spec.id);
    return ids.length !== this.storedServiceSpecIds.length || ids.some(id => !this.storedServiceSpecIds.includes(id));
  }

  get softwareValid(): boolean {
    // Editing: the step renders lazily, so without opening it there is no form and what is stored is left as it is
    if (!this.softwareDeployment) return this.softwareProduct;
    return this.softwareDeployment.valid;
  }

  /** What the seller changed in the package deployment or in the configuration of the stored software. */
  get softwareChanged(): boolean {
    return this.softwareProduct && !!this.storedSoftware && (this.softwareFormsChanged || this.serviceSpecsChanged || this.characteristicsEdited);
  }

  private get softwareFormsChanged(): boolean {
    return !!this.softwareDeployment?.dirty || this.softwareConfiguration.dirty;
  }

  /** The software a product sells, when it sells one: its resource specification and the package deployment it carries. */
  private async loadStoredSoftware(prodSpec: ProductSpecification): Promise<void> {
    const ref = softwareResourceRefOf(prodSpec);
    if (!ref) return;
    try {
      const resource = await this.resSpecService.getResSpecById(ref.id, 'SoftwareSpecification');
      this.softwareConfiguration.patchValue(resource);
      this.softwareConfiguration.markAsPristine();
      const packageId = resource?.softwareSupportPackage?.id;
      if (packageId) {
        const pkg = await lastValueFrom(this.resSpecService.getSoftwareSupportPackage(packageId));
        const stored = (pkg.resourceCharacteristic ?? []).find(char => char.valueType?.toLowerCase() === 'deployment');
        // The broker may round-trip the value as a one-element array
        this.softwareDeploymentValue = Array.isArray(stored?.value) ? stored.value[0] : stored?.value;
      }
      this.storedSoftware = { id: ref.id };
      this.selectedServiceSpecs = [...(prodSpec.serviceSpecification ?? [])];
      this.storedServiceSpecIds = this.selectedServiceSpecs.map(spec => spec.id);
      this.characteristics = this.loadedCharacteristics = this.editableCharacteristics(prodSpec);
      this.softwareProduct = true;
    } catch (error) {
      this.notificationService.showError('CREATE_RES_SPEC._load_error', { details: this.extractErrorDetail(error) });
    }
  }

  /** Saves the package deployment and the configuration onto the resource specification of the software. Resolves false, after telling the seller, when it fails. */
  private async saveSoftware(): Promise<boolean> {
    try {
      if (this.softwareFormsChanged) {
        const payload: Record<string, unknown> = { '@type': 'SoftwareSpecification', '@baseType': 'ResourceSpecification', ...this.softwareConfiguration.value };
        if (this.softwareDeployment) payload['resourceCharacteristic'] = deploymentCharacteristics(this.softwareDeployment.value);
        await lastValueFrom(this.resSpecService.updateResSpec(payload, this.storedSoftware!.id, 'SoftwareSpecification'));
        this.softwareDeployment?.markAsPristine();
        this.softwareConfiguration.markAsPristine();
      }
      if (this.serviceSpecsChanged) {
        await lastValueFrom(this.prodSpecService.updateProdSpec({ serviceSpecification: this.serviceSpecRefs }, this.selectedProdSpec.id!));
        this.storedServiceSpecIds = this.selectedServiceSpecs.map(spec => spec.id);
      }
      if (this.characteristicsEdited) {
        const characteristics = this.productCharacteristics(this.selectedProdSpec);
        await lastValueFrom(this.prodSpecService.updateProdSpec({ productSpecCharacteristic: characteristics }, this.selectedProdSpec.id!));
        this.selectedProdSpec = { ...this.selectedProdSpec, productSpecCharacteristic: characteristics };
        this.loadedCharacteristics = this.characteristics;
      }
      return true;
    } catch (error) {
      console.error('There was an error while updating the software!', error);
      this.loading = false;
      this.notificationService.showError('CREATE_RES_SPEC._update_error', { details: this.extractErrorDetail(error) });
      return false;
    }
  }

  onSoftwareFormsReady(forms: { deployment: FormGroup; configuration: FormGroup }): void {
    this.softwareDeployment = forms.deployment;
    this.softwareFormsSub?.unsubscribe();
    this.softwareFormsSub = forms.deployment.valueChanges.subscribe(() => {
      this.softwareDeploymentValue = structuredClone(forms.deployment.getRawValue());
      this.productOfferForm.markAsDirty();
      this.cdr.markForCheck();
    });
    if (this.softwareDeploymentValue) forms.deployment.patchValue(this.softwareDeploymentValue, { emitEvent: false });
  }

  get blueprintValid(): boolean {
    return this.blueprintConfig?.valid ?? false;
  }

  onBlueprintConfigChange(value: BlueprintProductFormValue): void {
    this.blueprintConfig = value;
    this.productOfferForm.markAsDirty();
  }

  /** An API made with the offer, or edited by it, is asked for its address (and optionally its OpenAPI document) in the general information. */
  get apiConnectionValid(): boolean {
    return !(this.apiOffer || this.apiProduct) || this.apiExisting || this.apiSource.form.valid;
  }

  /** The offer has no price plan, so it is free. */
  get freeOffer(): boolean {
    return !(this.productOfferForm.get('pricePlans')?.value?.length);
  }

  get apiValid(): boolean {
    if (this.apiExisting) return !!this.selectedExistingApiProdSpec;
    return this.apiSource.newValid;
  }

  /** What the seller changed in the stored API itself: its address or its operations. */
  get apiDefinitionChanged(): boolean {
    if (!this.storedApi) return false;
    const { definition } = this.storedApi;
    return this.apiSource.connection().url !== (definition.url ?? '')
      || (this.apiSource.connection().openApiUrl ?? '') !== (definition.openApiUrl ?? '')
      || JSON.stringify(this.apiSource.operations.map(o => ({ ...o, description: o.description ?? '' })))
        !== JSON.stringify(definition.operations.map(o => ({ ...o, description: o.description ?? '' })));
  }

  /** What the seller changed in the API or in the characteristics of its product. */
  get apiChanged(): boolean {
    return !!this.storedApi && (this.apiDefinitionChanged || this.characteristicsEdited || this.apiCredentialsChanged);
  }

  /** The API a product sells, when it sells one: the product of an API carries the `apiAccess` marker with its id. */
  private async loadStoredApi(prodSpec: ProductSpecification): Promise<void> {
    if (!isApiProduct(prodSpec)) return;
    const id = apiIdOf(prodSpec) ?? prodSpec.serviceSpecification?.[0]?.id;
    if (!id) return;
    this.apiProduct = true;
    this.characteristics = this.loadedCharacteristics = this.editableCharacteristics(prodSpec);
    try {
      const definition = readApiDefinition(await this.apiAccess.get(id));
      this.storedApi = { id, definition };
      this.apiSource.patchConnection(definition);
      this.apiSource.operations = definition.operations;
      this.apiSource.setCredentials(credentialsConfigurationOf(prodSpec));
      this.loadedApiCredentials = this.apiSource.credentialsText;
    } catch (error) {
      this.notificationService.showError('API_ACCESS._load_error', { details: this.extractErrorDetail(error) });
    }
  }

  /** The API is saved first and then the policy of its product, so what contract-management installs is what the seller left. The product is saved with
   * its characteristics too. Purchases already made keep the policy they were installed with. Resolves false, after telling the seller, when it fails. */
  private async saveApi(): Promise<boolean> {
    if (this.productLocked) return this.saveProductCharacteristics();
    const { id, definition } = this.storedApi!;
    const edited: ApiDefinition = { ...definition, ...this.apiSource.connection(), operations: this.apiSource.operations };
    try {
      if (this.apiDefinitionChanged) await lastValueFrom(this.apiAccess.update(id, edited));
      const characteristics = this.withApiCredentials(this.productCharacteristics(this.selectedProdSpec).filter(c => !isSoldKindCharacteristic(c)));
      await lastValueFrom(this.apiAccess.updateProductPolicy(this.selectedProdSpec.id!, id, edited, characteristics));
      this.selectedProdSpec = { ...this.selectedProdSpec, productSpecCharacteristic: [...(this.selectedProdSpec.productSpecCharacteristic ?? []).filter(isSoldKindCharacteristic), ...characteristics] };
      this.storedApi = { id, definition: edited };
      this.loadedCharacteristics = this.characteristics;
      this.loadedApiCredentials = this.apiSource.credentialsText;
      return true;
    } catch (error) {
      console.error('There was an error while saving the API!', error);
      this.loading = false;
      this.notificationService.showError('API_ACCESS._save_error', { details: this.extractErrorDetail(error) });
      return false;
    }
  }

  //DATASET MODE: how the dataset is had and what a new one is made from. Its name and the one of its product come from the offer's, with a suffix.
  readonly datasetSource = new DatasetSourceModel('DATASETS._source_existing_hint', environment.DATA_SPACE_ENABLED);
  /** The product of a dataset the offer reuses, when the seller chose one of their own instead of making a dataset and a product.
   * It comes with its access policy, which a product cannot change once made. */
  selectedExistingProdSpec: ProductSpecification | null = null;
  /** The kind of access policy of each dataset of the seller, by its id: the product of a dataset has the policy its dataset asks for. */
  private existingDatasetVisibility = new Map<string, DatasetVisibility>();
  private visibilityOfProdSpec(prodSpec: ProductSpecification): DatasetVisibility | undefined {
    return datasetReferenceIds(prodSpec).map(id => this.existingDatasetVisibility.get(id)).find(visibility => !!visibility);
  }
  readonly existingProdSpecColumns: TableColumn[] = [
    { header: 'CREATE_PROD_SPEC._name', getValue: (item: ProductSpecification) => item.name ?? '-', sortKey: 'name', cellClass: (item: ProductSpecification) => (item.name ?? '').split(/\s+/).some((word: string) => word.length > 20) ? 'break-all' : 'break-words' },
    { header: 'DATASETS._version', getValue: (item: ProductSpecification) => item.version ?? '-', width: 'w-[100px]', hideOnMobile: true },
    // The widest label is "Política personalizada": a badge of 12px text with it needs about 170px, so the column has some room over it
    {
      header: 'DATASETS._policy_type', type: 'status-badge', width: 'w-[190px]',
      getValue: (item: ProductSpecification) => `DATASETS._visibility_${this.visibilityOfProdSpec(item) ?? 'private'}`,
      getStatus: (item: ProductSpecification) => datasetVisibilityBadgeVariant(this.visibilityOfProdSpec(item) ?? 'private'),
    },
  ];
  /** The launched products of the seller that sell an active dataset. They cannot be asked for apart, so all of the seller's are loaded
   * and the datasets are kept and paged here. */
  fetchExistingProdSpecs = async (params: PageRequest): Promise<PageResult<ProductSpecification>> => {
    const [specs, datasets] = await Promise.all([
      fetchAllPages(page => this.prodSpecService.getProdSpecByUserPaged(page, undefined, ['Launched'], this.partyId, undefined)),
      this.datasetService.listAll(),
    ]);
    this.existingDatasetVisibility = new Map(datasets.map(dataset => [dataset.id, datasetVisibility(dataset)]));
    const sold = specs.filter(spec => productSpecKind(spec) === OFFER_KIND_DATASET && !!this.visibilityOfProdSpec(spec));
    return { items: sold.slice(params.offset, params.offset + params.limit), total: sold.length };
  };
  onExistingProdSpecChange(prodSpec: ProductSpecification | null): void {
    this.selectedExistingProdSpec = prodSpec;
  }
  /** What the offer sells when it is a dataset, an API or a blueprint (creating one, or editing the one a product sells), or null for
   * any other offer. The offer carries the system category of its kind, which is what the lists filter by. */
  get offerKind(): OfferKind | null {
    const stored = offerKindOf(this.offer);
    if (stored === OFFER_KIND_DATASET || stored === OFFER_KIND_API || stored === OFFER_KIND_BLUEPRINT || stored === OFFER_KIND_SOFTWARE) return stored;
    if (this.dataset || this.datasetProduct) return OFFER_KIND_DATASET;
    if (this.apiOffer || this.apiProduct) return OFFER_KIND_API;
    if (this.blueprintOffer) return OFFER_KIND_BLUEPRINT;
    if (this.softwareOffer) return OFFER_KIND_SOFTWARE;
    return null;
  }

  /** The texts of the title and the button of the form: what is made or edited, a dataset, an API or a blueprint, or a plain offer. */
  get createKindKey(): string {
    return this.offerKind ? `CREATE_OFFER._create_${this.offerKind}` : 'CREATE_OFFER._create';
  }

  get updateKindKey(): string {
    return `UPDATE_OFFER._update_${this.offerKind}`;
  }

  /** Upload progress of the dataset file while saving, or null when nothing is being uploaded */
  uploadProgress: number | null = null;
  //UPDATE of an offer that sells a dataset: its file is shown and can be replaced
  /** The product of the offer sells a dataset, so the product step is replaced by the file of the dataset. */
  datasetProduct = false;
  /** The file service's view of the stored dataset (format, size, checksum...). */
  storedDataset?: Dataset;
  readonly replaceForm: FormGroup = buildFormGroup(DATASET_REPLACE_FIELDS);
  /** The credentials configuration of the product of the dataset the offer sells, which the seller can change here: optional, and mandatory when the
   * dataset is served from an endpoint (a file is the marketplace's own). */
  readonly datasetCredentials = new CredentialsConfigModel(() => this.credentialsEnabled && !!this.storedDataset && isExternalDataset(this.storedDataset));
  private loadedDatasetCredentials = '';
  /** The product of the offer has been published: its policy and its credentials are kept as they are. */
  get productLocked(): boolean {
    return (this.datasetProduct || this.apiProduct) && this.selectedProdSpec?.lifecycleStatus !== 'Active';
  }
  /** What the summary of the dataset says about its policy: the selector below changes it while the product is a draft. */
  get datasetPolicyState(): 'fixed' | 'editable' | 'locked' {
    return this.productLocked ? 'locked' : this.datasetPolicy.has ? 'editable' : 'fixed';
  }
  get datasetClaims() {
    return claimsOf(this.datasetCredentials.object);
  }
  /** The access policy of the dataset the offer sells, which the seller changes while the product is a draft. */
  readonly datasetPolicy = new DatasetPolicyEdit(() => this.storedDataset, () => claimsOf(this.datasetCredentials.object), () => this.productLocked);
  /** What the seller changed in the credentials configuration of the product of the dataset. */
  get datasetCredentialsChanged(): boolean {
    return this.datasetProduct && this.credentialsEnabled
      && OfferComponent.credentialsKey(this.datasetCredentials.text) !== OfferComponent.credentialsKey(this.loadedDatasetCredentials);
  }

  /** What the seller changed in the stored dataset: a newly picked file, or another address. */
  get replacement(): DatasetReplacement | null {
    return datasetReplacement(this.replaceForm, this.storedDataset);
  }
  get canReplace(): boolean {
    return !!this.replacement;
  }
  private setStoredDataset(dataset: Dataset): void {
    this.storedDataset = dataset;
    showStoredDataset(this.replaceForm, dataset);
  }

  /** The dataset a product sells, when it sells one; the product of a dataset carries a characteristic of value type `dataset`. */
  private async loadStoredDataset(prodSpec: ProductSpecification): Promise<void> {
    const isDataset = (prodSpec?.productSpecCharacteristic ?? []).some(char => char.valueType === 'dataset');
    const ids = datasetReferenceIds(prodSpec);
    if (!isDataset || ids.length === 0) return;
    this.datasetProduct = true;
    this.characteristics = this.loadedCharacteristics = this.editableCharacteristics(prodSpec);
    this.datasetCredentials.set(credentialsConfigurationOf(prodSpec));
    this.loadedDatasetCredentials = this.datasetCredentials.text;
    // The dataset is a resource (a file) or a service (an address); the product may reference others next to it, which are not datasets (404)
    for (const id of ids) {
      try {
        const stored = await lastValueFrom(this.datasetService.get(id));
        this.setStoredDataset(stored);
        this.datasetPolicy.load(prodSpec.productSpecCharacteristic ?? [], stored);
        this.datasetCredentials.form.controls['value'].valueChanges.subscribe(() => this.datasetPolicy.dropOrphans());
        return;
      } catch (error) {
        if ((error as { status?: number } | null)?.status === 404) continue;
        const { key, message } = DatasetService.toError(error);
        this.notificationService.showError(key, { details: message });
        return;
      }
    }
  }

  /** The id and the buyers' access stay, the content is the new one. Resolves false, after telling the seller, when it fails. */
  private async replaceDatasetFile(): Promise<boolean> {
    try {
      const dataset = await lastValueFrom(this.datasetService.replace(this.storedDataset!.id, this.replacement!).pipe(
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
      this.setStoredDataset(dataset);
      this.notificationService.showSuccess('DATASETS._replace_success');
      return true;
    } catch (error) {
      this.loading = false;
      this.uploadProgress = null;
      const { key, message } = DatasetService.toError(error);
      this.notificationService.showError(key, { details: message });
      return false;
    }
  }

  /** The metadata and the configuration options of the product of the dataset the offer sells. Resolves false, after telling the seller, when it fails. */
  private async saveProductCharacteristics(): Promise<boolean> {
    try {
      const kept = this.productCharacteristics(this.selectedProdSpec);
      // A published product keeps its policy and credentials; only the metadata is sent changed
      const characteristics = this.productLocked || !this.datasetProduct ? kept : this.datasetPolicy.apply(this.withDatasetCredentials(kept, this.datasetCredentials));
      await lastValueFrom(this.prodSpecService.updateProdSpec({ productSpecCharacteristic: characteristics }, this.selectedProdSpec.id!));
      this.selectedProdSpec = { ...this.selectedProdSpec, productSpecCharacteristic: characteristics };
      this.loadedCharacteristics = this.characteristics;
      if (this.datasetProduct) {
        // The policy is written first, which the proxy checks, and then the mark that says which kind it is
        if (this.datasetPolicy.visibilityChanged) this.setStoredDataset(await lastValueFrom(this.datasetService.setVisibility(this.storedDataset!.id, this.datasetPolicy.visibility)));
        this.loadedDatasetCredentials = this.datasetCredentials.text;
        this.datasetPolicy.markSaved();
      }
      return true;
    } catch (error) {
      this.loading = false;
      this.notificationService.showError('CREATE_PROD_SPEC._save_error', { details: errorDetail(error) });
      return false;
    }
  }

  /** The dataset and product made so far, kept so that saving again after a later request fails does not duplicate them. */
  private createdDataset: Dataset | null = null;
  private createdSpec: ProductSpecification | null = null;

  get customDatasetSelected(): boolean {
    return this.datasetSource.newIsCustom;
  }

  /** First problem with the policy draft, when the dataset is custom. */
  get policyError(): string | undefined {
    return this.datasetSource.policyError(this.customDatasetSelected);
  }

  /** The offer reuses the product of a dataset the seller already has: nothing is made, so there is nothing to ask but which one. */
  get existingSource(): boolean {
    return this.datasetSource.existing;
  }
  get datasetValid(): boolean {
    if (this.existingSource) return !!this.selectedExistingProdSpec;
    return this.datasetSource.newValid && !this.policyError;
  }

  productOfferForm: FormGroup;
  currentStepId = 'general';
  showContractDefinitionStep = false;
  isFormValid = false;
  selectedProdSpec!: ProductSpecification;
  pricePlans: LoadedPricePlan[] = [];
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;
  /** Set once the offer is saved, so the navigation back to the list isn't asked about. */
  private leaveAllowed = false;
  showDeleteConfirm = false;
  showPublishConfirm = false;
  loading = false;
  bundleChecked = false;
  offersBundle: NonNullable<ProductOffering_Create['bundledProductOffering']> = [];

  get isDraft(): boolean {
    return this.formType === 'update' && this.offer?.lifecycleStatus === 'Active';
  }

  /** With launch validation on, what the proxy says about publishing this draft: `checking` until it answers.
   * The proxy enforces it anyway (403 on publish); asking first lets the button say so before it is pressed. */
  launchCheck: 'idle' | 'checking' | 'allowed' | 'blocked' = 'idle';

  /** The publish button is held back while the launch validation has not allowed it. */
  get publishBlocked(): boolean {
    return environment.LAUNCH_VALIDATION_ENABLED && this.isDraft && this.launchCheck !== 'allowed';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['offer']) this.checkLaunch();
  }

  private async checkLaunch(): Promise<void> {
    const id = this.offer?.id;
    if (!environment.LAUNCH_VALIDATION_ENABLED || !id || !this.isDraft) {
      this.launchCheck = 'idle';
      return;
    }
    this.launchCheck = 'checking';
    let result: 'allowed' | 'blocked';
    try {
      result = (await this.api.checkOfferingLaunch(id)).canBeLaunched ? 'allowed' : 'blocked';
    } catch {
      result = 'blocked';
    }
    // The offer may have changed while the proxy was answering
    if (this.offer?.id === id) this.launchCheck = result;
    this.cdr.markForCheck();
  }
  loadingData = false;

  // Auto-catalogue: the seller no longer picks a catalogue manually — we reuse
  // their existing one or create a default one on the fly (see ensureCatalogue()).
  autoCatalogue: Catalog | null = null;

  // Manual catalogue selection: only shown when the org has catalog management enabled.
  // Loaded in full (fetchAllPages) so it can be filtered client-side via app-search-select.
  catalogManagementEnabled: boolean = environment.CATALOG_MANAGEMENT_ENABLED;
  availableCatalogs: SelectOption[] = [];
  loadingCatalogs = false;

  // Category: single root + subcategory pick, each rendered as a search-select.
  availableRootCategories: Category[] = [];
  availableSubcategories: Category[] = [];
  loadingCategories = false;
  selectedRootCategory: Category | null = null;
  selectedSubcategory: Category | null = null;
  private originalCategoryValue: Category[] = [];

  get rootCategoryOptions(): SelectOption[] {
    return this.availableRootCategories.map(c => ({ value: c, label: c.name!, subtitle: c.description || '-' }));
  }

  get subcategoryOptions(): SelectOption[] {
    return this.availableSubcategories.map(c => ({ value: c, label: c.name!, subtitle: c.description || '-' }));
  }

  get isUpdate() {
    return this.formType === 'update';
  }
  offerToCreate: ProductOffering_Create | undefined;

  private formChanges: Record<string, FormChangeState> = {};
  private formSubscription: Subscription | null = null;
  private destroy$ = new Subject<void>();
  hasChanges = false;

  get dspEnable(): boolean {
    return environment.DSP_ENABLED && environment.DATA_SPACE_ENABLED
  }

  private readonly attachmentService = inject(AttachmentServiceService);
  private readonly policyValidation = inject(PolicyValidationService);

  constructor() {

    this.productOfferForm = this.fb.group({
      generalInfo: this.fb.group({}),
      prodSpec: new FormControl(null, [Validators.required]),
      category: new FormControl([]),
      license: this.fb.group({}),
      edcContractDefinition: this.fb.group({}),
      pricePlans: new FormControl([]),
      procurementMode: this.fb.group({}),
      replicationMode: this.fb.group({})
    });

    // Subscribe to form validation changes
    this.productOfferForm.statusChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(_status => {
        const valid = this.productOfferForm.controls['generalInfo'].valid
          && (this.productOfferForm.get('procurementMode')?.valid ?? true)
          && (this.productOfferForm.get('edcContractDefinition')?.valid ?? true);
        // Deferred: statusChanges can fire synchronously while a nested subform is
        // still registering its own controls (during that child's ngOnInit), which
        // happens mid change-detection pass and would otherwise trigger NG0100.
        Promise.resolve().then(() => {
          this.isFormValid = valid;
          // Also redraws what reads the form directly (canAdvance, freeOffer...) when a step changed it on its own
          this.cdr.markForCheck();
        });
      });

    // Recompute contract definition step visibility as soon as the product spec changes,
    // instead of waiting for the next step navigation.
    this.productOfferForm.get('prodSpec')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.showContractDefinitionStep = this.isdEdcCompatible() && this.dspEnable;
        this.cdr.markForCheck();
      });

    // Subscribe to subform changes
    this.formSubscription = this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(message => {
        console.log('subform changed-----')
        if (message.type === 'SubformChange') {
          const changeState = message.value as FormChangeState;
          console.log('Received subform change:', changeState);
          this.handleSubformChange(changeState);
        }
      });
  }

  handleSubformChange(change: FormChangeState) {
    console.log('📝 Subform change received:', change);
    this.formChanges[change.subformType] = change;
    this.hasChanges = Object.keys(this.formChanges).length > 0;
    this.cdr.markForCheck();
    console.log('📝 Has changes:', this.hasChanges);
    console.log(this.formChanges[change.subformType])
  }

  ngOnDestroy() {
    this.softwareFormsSub?.unsubscribe();
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  get canAdvance(): boolean {
    if (this.formType === 'update') {
      return this.isFormValid;
    }
    return this.validateCurrentStep();
  }

  onStepChanged(event: StepChangedEvent): void {
    this.currentStepId = event.stepId!;
  }

  /** An offer must carry a category. The one of a dataset, an API or a blueprint is its system category, which it always carries, so its
   * seller does not have to pick one. While the id of that category is not known (the proxy sends it with /config) it still has to be
   * picked, or the offer would have none. */
  get rootCategoryRequired(): boolean {
    return !systemCategoryIdOf(this.offerKind);
  }

  /** It isn't a form control (the pick lives in selectedRootCategory), so the form's own validity can't see it — checked here explicitly
   * so update mode, where every step is unlocked, can't submit with it cleared. */
  get hasRootCategory(): boolean {
    return !this.rootCategoryRequired || !!this.selectedRootCategory?.id;
  }

  get canSubmit(): boolean {
    return this.isFormValid && this.hasRootCategory && (!this.dataset || this.datasetValid) && (!this.datasetProduct || this.productLocked || (this.datasetCredentials.valid && !this.datasetPolicy.error)) && (!(this.apiOffer || this.apiProduct) || this.apiValid) && (!this.blueprintOffer || this.blueprintValid) && (!(this.softwareOffer || this.softwareProduct) || this.softwareValid) && this.removedCharacteristicsInUse.length === 0;
  }

  validateCurrentStep(): boolean {
    switch (this.currentStepId) {
      case 'general':
        return (this.productOfferForm.get('generalInfo')?.valid || false) && this.apiConnectionValid && (!this.apiExisting || !!this.selectedExistingApiProdSpec);
      case 'productSpec':
        return !!this.productOfferForm.get('prodSpec')?.value;
      case 'dataset':
        return this.datasetValid;
      case 'api':
        return this.apiValid;
      case 'blueprint':
        return this.blueprintValid;
      case 'software':
        return this.softwareValid;
      case 'category':
        return this.hasRootCategory;
      case 'license':
        return this.productOfferForm.get('license')?.valid || false;
      case 'contractDefinition':
        return this.productOfferForm.get('edcContractDefinition')?.valid || false;
      case 'price':
        return true;
      case 'procurement': // Procurement Mode
        return this.productOfferForm.get('procurementMode')?.valid || false;
      // case 'replication':
      //   return this.productOfferForm.get('replicationMode')?.valid || false;
      default:
        return true;
    }
  }

  submitForm() {
    if (!this.canSubmit) return;
    this.submitPreviewRequested.emit(this.buildPreviewProductOff());
  }

  confirmUpdate() {
    this.eventMessage.emitUpdateOffer(true);
    this.updateOffer();
  }

  saveDraft() {
    this.createOffer('Active');
  }

  publish() {
    this.createOffer('Launched');
  }

  async ngOnInit() {
    if (this.apiOffer || this.blueprintOffer || this.softwareOffer) {
      // The product does not exist yet: it is made when the offer is saved
      this.productOfferForm.get('prodSpec')?.clearValidators();
      this.productOfferForm.get('prodSpec')?.updateValueAndValidity();
    }
    if (this.dataset) {
      // The product does not exist yet: it is made when the offer is saved
      this.productOfferForm.get('prodSpec')?.clearValidators();
      this.productOfferForm.get('prodSpec')?.updateValueAndValidity();
    }
    if (this.formType === 'update' && this.offer) {
      this.loadingData = true;
      try {
        await this.loadCategories();
        await this.loadOfferData();
        await this.initSelectedCategoriesFromOffer();
      } finally {
        this.loadingData = false;
        this.cdr.markForCheck();
      }
    } else {
      this.loadCategories();
      if (this.catalogManagementEnabled) {
        this.loadAvailableCatalogs();
      } else {
        this.ensureCatalogue();
      }
    }
  }

  catalogSelectionRequired(): boolean {
    return this.catalogManagementEnabled && this.formType === 'create';
  }

  /** Auto-assigns the seller's catalogue: reuses an existing one, or creates a default one. */
  async ensureCatalogue(): Promise<Catalog | null> {
    if (this.autoCatalogue) return this.autoCatalogue;
    if (!this.partyId) return null;
    try {
      const existing = await this.api.getCatalogsByUser(0, undefined, ['Launched'], this.partyId);
      if (Array.isArray(existing) && existing.length > 0) {
        this.autoCatalogue = existing[0];
        return this.autoCatalogue;
      }
      const catalogueName = await this.getDefaultCatalogueName();
      if (!catalogueName) return null;
      const created = await lastValueFrom(this.api.postCatalog({
        name: catalogueName,
        description: '',
        lifecycleStatus: 'Launched',
        relatedParty: [{ id: this.partyId, role: environment.SELLER_ROLE, '@referredType': '' }]
      }));
      if (created?.id) {
        this.autoCatalogue = created;
      }
      return this.autoCatalogue;
    } catch (err) {
      console.error('Failed to ensure provider catalogue', err);
      return null;
    }
  }

  private async getDefaultCatalogueName(): Promise<string> {
    let catalogueName = this.getCachedLoggedPartyName();

    if (!catalogueName) {
      try {
        catalogueName = this.isOrganizationParty()
          ? this.pickOrganizationPartyName(await this.accountService.getOrgInfo(this.partyId))
          : this.pickIndividualPartyName(await this.accountService.getUserInfo(this.partyId));
      } catch (err) {
        console.error('Failed to resolve default catalogue name', err);
      }
    }

    return catalogueName;
  }

  private getCachedLoggedPartyName(): string {
    const loginInfo = this.localStorage.getObject('login_items') as LoginInfo;
    if (!loginInfo || JSON.stringify(loginInfo) === '{}') return '';

    if (loginInfo.logged_as && loginInfo.id && loginInfo.logged_as !== loginInfo.id) {
      const loggedOrg = loginInfo.organizations?.find(org => org.id === loginInfo.logged_as || org.partyId === this.partyId);
      return this.pickOrganizationPartyName(loggedOrg);
    }

    return this.normalizeCatalogueName(loginInfo.user);
  }

  private pickOrganizationPartyName(party: Organization | undefined): string {
    const value = party?.tradingName ?? party?.name;
    return this.normalizeCatalogueName(value);
  }

  private pickIndividualPartyName(party: Individual | undefined): string {
    return [party?.givenName, party?.familyName]
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .join(' ')
      .trim()
      .slice(0, 100);
  }

  private normalizeCatalogueName(value: unknown): string {
    return typeof value === 'string' ? value.trim().slice(0, 100) : '';
  }

  private isOrganizationParty(): boolean {
    return String(this.partyId || '').toLowerCase().includes('organization');
  }

  async loadCategories(): Promise<void> {
    this.loadingCategories = true;
    try {
      const roots = await this.api.getDefaultCategories();
      // The system categories (Dataset, API, Blueprint) are the offer's by what it sells: the seller does not pick them
      const list = (Array.isArray(roots) ? roots : []).filter(category => !isSystemCategoryId(category?.id));

      if (searchCategoriesConfig.primaryCategoriesMode === 'catalogFirstLevel') {
        this.availableRootCategories = list;
        return;
      }

      const configuredRootName = searchCategoriesConfig.primaryRootName;
      const primaryCategoryRoot = configuredRootName
        ? list.find(c => c?.name === configuredRootName)
        : null;

      if (primaryCategoryRoot?.id) {
        const children = await this.api.getCategoriesByParentId(primaryCategoryRoot.id);
        this.availableRootCategories = Array.isArray(children) ? children : [];
      } else {
        this.availableRootCategories = [];
      }
    } catch (err) {
      console.error('Failed to load categories', err);
      this.availableRootCategories = [];
    } finally {
      this.loadingCategories = false;
      this.cdr.markForCheck();
    }
  }

  /** Loads every catalogue the seller can publish to, for the search-select catalogue picker. */
  async loadAvailableCatalogs(): Promise<void> {
    if (!this.partyId) { this.availableCatalogs = []; return; }
    this.loadingCatalogs = true;
    try {
      const catalogs = await fetchAllPages(params =>
        this.api.getCatalogsByUserPaged(params, undefined, ['Active', 'Launched'], this.partyId));
      this.availableCatalogs = catalogs.map(c => ({ value: c, label: c.name!, subtitle: c.description || '-' }));
    } catch (err) {
      console.error('Failed to load catalogs for selector', err);
      this.availableCatalogs = [];
    } finally {
      this.loadingCatalogs = false;
      this.cdr.markForCheck();
    }
  }

  /** The general-info step's search-select already selected the new catalogue in its own
   * form control — just keep our own list in sync so it's still there if fields rebuild. */
  onCatalogCreated(catalog: Catalog | null): void {
    if (!catalog) return;
    this.availableCatalogs = [
      ...this.availableCatalogs,
      { value: catalog, label: catalog.name!, subtitle: catalog.description || '-' }
    ];
    // Creating a catalogue also creates its category, which the category step must offer.
    this.loadCategories();
  }

  /** Update mode: once the offer's category array is loaded, figure out which root/subcategory it matches. */
  private async initSelectedCategoriesFromOffer(): Promise<void> {
    const offerCategories = this.offer?.category || [];
    const rootIds = new Set(this.availableRootCategories.map(c => c.id));
    const existingRoot = offerCategories.find(c => rootIds.has(c?.id));
    if (!existingRoot) return;

    this.selectedRootCategory = this.availableRootCategories.find(c => c.id === existingRoot.id) ?? existingRoot;
    try {
      const children = await this.api.getCategoriesByParentId(existingRoot.id);
      this.availableSubcategories = Array.isArray(children) ? children : [];
    } catch (err) {
      console.error('Failed to load subcategories', err);
      this.availableSubcategories = [];
    }
    const subIds = new Set(this.availableSubcategories.map(c => c.id));
    const existingSub = offerCategories.find(c => subIds.has(c?.id));
    if (existingSub) this.selectedSubcategory = this.availableSubcategories.find(c => c.id === existingSub.id) ?? existingSub;
  }

  async onRootCategoryChange(value: unknown): Promise<void> {
    const category = value as Category | null;
    this.selectedRootCategory = category;
    this.selectedSubcategory = null;
    this.availableSubcategories = [];

    const rootIds = new Set(this.availableRootCategories.map(c => c.id));
    const current = this.productOfferForm.get('category')?.value || [];
    const preserved = (Array.isArray(current) ? current : []).filter((c: Category) => {
      if (!c?.id) return true;
      if (rootIds.has(c.id)) return false;
      if (c?.parentId && rootIds.has(c.parentId)) return false;
      return true;
    });
    const next = category ? [...preserved, category] : preserved;
    this.patchCategoryValue(next);

    if (category?.id) {
      try {
        const children = await this.api.getCategoriesByParentId(category.id);
        if (this.selectedRootCategory?.id === category.id) {
          this.availableSubcategories = Array.isArray(children) ? children : [];
        }
      } catch (err) {
        console.error('Failed to load subcategories', err);
        this.availableSubcategories = [];
      }
      this.cdr.markForCheck();
    }
  }

  onSubcategoryChange(value: unknown): void {
    const category = value as Category | null;
    this.selectedSubcategory = category;
    const subIds = new Set(this.availableSubcategories.map(c => c.id));
    const current = this.productOfferForm.get('category')?.value || [];
    const withoutPriorSub = (Array.isArray(current) ? current : []).filter((c: Category) => !subIds.has(c?.id));
    const next = category ? [...withoutPriorSub, category] : withoutPriorSub;
    this.patchCategoryValue(next);
  }

  /** Patches the category control and, in update mode, replays the change through the same
   * subform-change tracking `app-category-form` used to use, so updateOffer() still picks it up. */
  private patchCategoryValue(next: Category[]): void {
    this.productOfferForm.patchValue({ category: next });
    if (this.formType === 'update') {
      this.handleSubformChange({
        subformType: 'category',
        isDirty: true,
        dirtyFields: ['category'],
        originalValue: this.originalCategoryValue,
        currentValue: next
      });
    }
  }
  async loadOfferData() {
    console.log('Loading offer into form...', this.offer);

    // Product Specification
    if (this.offer.productSpecification) {
      await this.api.getProductSpecification(this.offer.productSpecification.id).then(async data => {
        this.selectedProdSpec = data;
      })
      await this.loadStoredDataset(this.selectedProdSpec);
      await this.loadStoredApi(this.selectedProdSpec);
      await this.loadStoredSoftware(this.selectedProdSpec);
      if (this.datasetProduct || this.apiProduct) this.loadSoldImage(this.selectedProdSpec);
      this.productOfferForm.patchValue({
        prodSpec: this.selectedProdSpec || null // Cargar si existe, o dejar en null
      });
    }

    //CATEGORIES
    if (this.offer.category) {
      this.originalCategoryValue = JSON.parse(JSON.stringify(this.offer.category));
      this.productOfferForm.patchValue({
        category: this.offer.category || null // Cargar si existe, o dejar en null
      });
    }

    //LICENSE
    if (this.offer.productOfferingTerm) {
      console.log('Found productOfferingTerm:', this.offer.productOfferingTerm);

      // Mantener el primer término (licencia) incluso si está vacío
      //const licenseTerm = this.offer.productOfferingTerm[0];
      const licenseTerm = this.offer.productOfferingTerm.find(
        element => this.isLicenseTerm(element)
      );

      // Filtrar el resto de términos

      /*const otherTerms = this.offer.productOfferingTerm.filter(
        (term: any) => term.name !== 'License'
      ) ?? [];


      // Reconstruir el array con el término de licencia en la posición 0
      this.offer.productOfferingTerm = [licenseTerm, ...otherTerms];*/

      if (licenseTerm) {
        this.productOfferForm.patchValue({
          license: {
            treatment: 'License',
            description: licenseTerm.description
          }
        });
      } else {
        this.productOfferForm.patchValue({
          license: {
            treatment: 'License',
            description: ''
          }
        });
      }

      //PROCUREMENT
      const procurementTerm = this.offer.productOfferingTerm.find(
        element => this.isProcurementTerm(element)
      );
      if (procurementTerm) {
        const procurementValue = {
          id: procurementTerm.description,
          name: procurementTerm.description
        };
        console.log('Setting procurement value:', procurementValue);
        this.productOfferForm.patchValue({
          procurementMode: procurementValue
        });
      } else {
        this.productOfferForm.patchValue({
          procurementMode: {
            id: 'manual',
            name: 'Manual'
          }
        });
      }

      // EDC Contract Definition
      if (environment.DSP_ENABLED) {
        const contractDefinition = this.offer.productOfferingTerm.find(
          element => element.name === 'edc:contractDefinition'
        ) || { name: 'edc:contractDefinition' };
        this.productOfferForm.patchValue(({
          contractDefinition: {
            name: contractDefinition.name,
            accessPolicy: contractDefinition.accessPolicy ? JSON.stringify(contractDefinition.accessPolicy) : '',
            contractPolicy: contractDefinition.contractPolicy ? JSON.stringify(contractDefinition.contractPolicy) : ''
          }
        }))
      }
      /*console.log('Checking procurement terms...');
      this.offer.productOfferingTerm.forEach((term: any) => {
        console.log('Checking term:', term);
        if(term.name == 'procurement') {
          console.log('Found procurement term:', term);
          const procurementValue = {
            id: term.description,
            name: term.description
          };
          console.log('Setting procurement value:', procurementValue);
          this.productOfferForm.patchValue({
            procurementMode: procurementValue
          });
          console.log('Form value after patch:', this.productOfferForm.value);
        }
      })*/
    }

    // Price Plans
    if (Array.isArray(this.offer.productOfferingPrice) && this.offer.productOfferingPrice.length > 0) {
      for (const pop of this.offer.productOfferingPrice) {
        const relatedPrices: LoadedPriceComponent[] = [];
        const pricePlan = await this.api.getOfferingPrice(pop.id!);
        console.log('-- price plan ----')
        console.log(pricePlan)
        const configProfileCheck = !!(pricePlan?.prodSpecCharValueUse && pricePlan?.prodSpecCharValueUse.length > 0);

        const constraintPrice = await this.getRelatedOfferingPriceByType(pricePlan, CONSTRAINT_PRICE_TYPE);

        const priceInfo: LoadedPricePlan = {
          id: pricePlan.id,
          priceComponents: relatedPrices,
          isBundle: pricePlan.isBundle,
          name: pricePlan.name,
          description: pricePlan.description,
          lifecycleStatus: pricePlan.lifecycleStatus,
          paymentOnline: pricePlan?.paymentOnline ?? !!pricePlan?.bundledPopRelationship,
          productProfile: configProfileCheck ? this.mapProductProfile(pricePlan?.prodSpecCharValueUse || []) : [],
          constraintPriceId: constraintPrice?.id || null,
          forbiddenCharacteristic: this.getConstraintCharacteristics(constraintPrice),
        }

        //Now every pricePlan is set as bundle even with only one price component
        if (pricePlan.bundledPopRelationship) {
          for (const item of pricePlan.bundledPopRelationship) {
            const data = await this.api.getOfferingPrice(item.id!)
            const priceComp: LoadedPriceComponent = {
              id: data.id,
              href: data.href,
              name: data?.name,
              description: data?.description,
              isBundle: data?.isBundle,
              priceType: data?.priceType,
              lastUpdate: data?.lastUpdate,
              lifecycleStatus: data?.lifecycleStatus,
              paymentOnline: data?.paymentOnline ?? !!data?.bundledPopRelationship,
              selectedCharacteristic: data?.prodSpecCharValueUse || null,
              currency: data?.price?.unit || 'EUR',
              usageUnit: data?.unitOfMeasure?.units || null,
              usageSpecId: data?.usageSpecId,
              recurringPeriod: data?.recurringChargePeriodType || 'month',
              price: data?.price?.value,
              validFor: data?.validFor || null,
            }

            if (data?.price?.unit) {
              priceComp.currency = data?.price?.unit
            }

            if (data?.popRelationship) {
              const alter = await this.getRelatedOfferingPriceByType(data, DISCOUNT_PRICE_TYPE);
              console.log('----- alter')
              console.log(alter)
              if (alter?.percentage !== undefined && alter?.percentage !== null) {
                priceComp.discountValue = alter?.percentage
                priceComp.discountUnit = 'percentage'
              } else if (alter?.price) {
                priceComp.discountValue = alter?.price?.value
                priceComp.discountUnit = 'fixed'
              }
              if (alter) {
                priceComp.discountDuration = alter?.unitOfMeasure?.amount
                priceComp.discountDurationUnit = alter?.unitOfMeasure?.units
              }
            }
            relatedPrices.push(priceComp)
          }
        }

        console.log(priceInfo)
        //}

        this.pricePlans = [...this.pricePlans, priceInfo];
        console.log(this.pricePlans)
      }
      console.log('Price Plans existentes: ', this.pricePlans);

      this.productOfferForm.patchValue({
        pricePlans: this.pricePlans // Cargar si existe, o dejar en null
      });
    }

    if (this.offer.externalId && this.isdEdcCompatible() && this.dspEnable) {
      this.showContractDefinitionStep = true;
    }
  }

  private mapProductProfile(prodSpecCharValueUse: NonNullable<ProductOfferingPrice['prodSpecCharValueUse']>): FormGroup {
    return this.fb.group({
      selectedValues: this.fb.array(
        prodSpecCharValueUse.map(spec =>
          this.fb.group({
            id: [spec.id],
            name: [spec.name],
            selectedValue: [
              spec.productSpecCharacteristicValue!.find(v => v.isDefault)?.value || null,
              Validators.required
            ]
          })
        )
      )
    });
  }

  /** Looks up a price plan's linked ProductOfferingPrice of a given type (e.g. the
   * "constraint" price holding forbidden characteristics) via its popRelationship. */
  private async getRelatedOfferingPriceByType(price: ProductOfferingPrice | null | undefined, priceType: string): Promise<StoredProductOfferingPrice | null> {
    const relationships = Array.isArray(price?.popRelationship) ? price.popRelationship : [];
    for (const relationship of relationships) {
      if (!relationship?.id) continue;
      const relationshipType = String(relationship.relationshipType || '').toLowerCase();
      if (relationshipType && relationshipType !== priceType) continue;

      const relatedPrice = await this.api.getOfferingPrice(relationship.id);
      if (String(relatedPrice?.priceType || '').toLowerCase() === priceType) {
        return relatedPrice;
      }
    }
    return null;
  }

  private getConstraintCharacteristics(constraintPrice: ProductOfferingPrice | null): CharacteristicConstraintValueUse[] {
    const characteristicUses = Array.isArray(constraintPrice?.prodSpecCharValueUse)
      ? constraintPrice.prodSpecCharValueUse
      : [];
    return this.normalizeForbiddenCharacteristics(characteristicUses);
  }

  private normalizeForbiddenCharacteristics(forbiddenCharacteristics: CharacteristicConstraintValueUse[] | undefined): CharacteristicConstraintValueUse[] {
    if (!Array.isArray(forbiddenCharacteristics)) return [];
    return forbiddenCharacteristics
      .filter(characteristic => characteristic?.id && characteristic?.name)
      .map(characteristic => ({
        id: characteristic.id,
        name: characteristic.name,
        ...(Array.isArray(characteristic.productSpecCharacteristicValue) &&
          characteristic.productSpecCharacteristicValue.length > 0
          ? {
            productSpecCharacteristicValue: characteristic.productSpecCharacteristicValue
              .map(value => ({ ...value }))
          }
          : {})
      }));
  }

  private getPlanForbiddenCharacteristics(plan: PlanInput): CharacteristicConstraintValueUse[] {
    const forbiddenCharacteristics = plan?.forbiddenCharacteristic ?? plan?.newValue?.forbiddenCharacteristic;
    return this.normalizeForbiddenCharacteristics(forbiddenCharacteristics);
  }

  private getConstraintPriceId(plan: PlanInput): string | null {
    return plan?.constraintPriceId ?? plan?.newValue?.constraintPriceId ?? plan?.oldValue?.constraintPriceId ?? null;
  }

  /** Creates or updates the linked "constraint" ProductOfferingPrice holding this plan's
   * forbidden characteristics, returning the popRelationship entry to attach to the plan
   * (or an empty array when there's nothing to forbid, to clear a previously-set one). */
  private async persistPricePlanConstraint(plan: PlanInput): Promise<PriceRelationship[]> {
    const forbiddenCharacteristics = this.getPlanForbiddenCharacteristics(plan);
    const constraintPriceId = this.getConstraintPriceId(plan);

    if (forbiddenCharacteristics.length === 0) {
      return [];
    }

    const constraintPrice: ProductOfferingPrice = {
      name: 'Forbidden characteristics',
      description: 'Product specification characteristics that cannot be used by this price plan',
      isBundle: false,
      lifecycleStatus: 'Active',
      priceType: CONSTRAINT_PRICE_TYPE,
      prodSpecCharValueUse: forbiddenCharacteristics
    };

    const persistedConstraint = constraintPriceId
      ? await lastValueFrom(this.api.updateOfferingPrice(constraintPrice, constraintPriceId))
      : await lastValueFrom(this.api.postOfferingPrice(constraintPrice));

    return [{
      id: persistedConstraint.id,
      href: persistedConstraint.href || persistedConstraint.id,
      name: persistedConstraint.name || constraintPrice.name,
      relationshipType: CONSTRAINT_PRICE_TYPE
    }];
  }

  private handleApiError(error: unknown): void {
    console.error('Error while creating offer price!', error);
    this.loading = false;
    this.notificationService.showError('CREATE_OFFER._price_create_error', {
      details: this.extractErrorDetail(error)
    });
  }

  /** Extracts a raw backend/exception detail string for the toast's "view details" toggle.
   * Never shown as the toast's translated `message` — see NotificationService.showError. */
  private extractErrorDetail(error: unknown): string | undefined {
    return errorDetail(error);
  }

  private async createPriceAlteration(component: Pick<PriceComponent, 'discountValue' | 'discountUnit' | 'discountDuration' | 'discountDurationUnit'>, currency: string): Promise<StoredProductOfferingPrice> {
    const priceAlter: StoredProductOfferingPrice = {
      name: 'discount',
      priceType: 'discount',
      validFor: {
        startDateTime: new Date().toISOString(),
        endDateTime: addDuration(Number(component.discountDuration), component.discountDurationUnit as DurationUnit).toISOString()
      },
      unitOfMeasure: {
        amount: component.discountDuration!,
        units: component.discountDurationUnit!
      }
    };

    if (component.discountUnit === 'percentage') {
      priceAlter.percentage = component.discountValue!;
    } else {
      priceAlter.price = { value: component.discountValue!, unit: currency };
    }

    return await lastValueFrom(this.api.postOfferingPrice(priceAlter));
  }

  private async createPriceComponent(component: ComponentInput, currency: string): Promise<PriceRelationship> {
    console.log('component format')
    console.log(component)
    const priceComp: StoredProductOfferingPrice = {
      name: component.name,
      isBundle: false,
      description: component.description ?? component?.newValue?.description,
      lifecycleStatus: component?.lifecycleStatus ?? component?.newValue?.lifecycleStatus ?? 'Active',
      priceType: component.priceType ?? component?.newValue?.priceType,
      price: { unit: currency, value: component?.price ?? component?.newValue?.price },
      recurringChargePeriodType: undefined,
      recurringChargePeriodLength: undefined,
      unitOfMeasure: undefined,
      prodSpecCharValueUse: undefined
    };

    const priceType = component.priceType ?? component?.newValue?.priceType;

    if (['recurring', 'recurring-prepaid'].includes(priceType!)) {
      priceComp.recurringChargePeriodType = component.recurringPeriod;
      priceComp.recurringChargePeriodLength = 1;
    }

    if (priceType === 'usage') {
      console.log(component.newValue)
      priceComp.unitOfMeasure = {
        amount: 1,
        units: component.usageUnit ?? component.newValue?.usageUnit
      }
      priceComp['@baseType'] = "ProductOfferingPrice";
      priceComp['@schemaLocation'] = "https://raw.githubusercontent.com/laraminones/tmf-new-schemas/main/UsageSpecId.json";
      priceComp.usageSpecId = component.usageSpecId ?? component?.newValue?.usageSpecId;


      console.log('-- here')
      console.log(priceComp)
    }

    if (component?.selectedCharacteristic || component?.newValue?.selectedCharacteristic) {
      priceComp.prodSpecCharValueUse = (component.selectedCharacteristic ?? component.newValue?.selectedCharacteristic)!;
    }

    if (component?.discountValue != null) {
      const discount = await this.createPriceAlteration(component, currency);
      priceComp.popRelationship = [{ id: discount.id, href: discount.id, name: discount.name }];
    }
    console.log('create price comp')
    console.log(priceComp)
    const created = await lastValueFrom(this.api.postOfferingPrice(priceComp));
    return { id: created.id, href: created.id, name: created.name };
  }

  private async updatePriceComponent(component: ComponentInput, currency: string): Promise<PriceRelationship> {
    console.log('update function')
    console.log(component)
    console.log(currency)
    console.log('------')
    const next = component.newValue!;
    const priceComp: StoredProductOfferingPrice = {
      name: next.name,
      isBundle: false,
      description: next.description,
      lifecycleStatus: next.lifecycleStatus,
      priceType: next.priceType,
      price: { unit: currency, value: next.price }
    };

    if (['recurring', 'recurring-prepaid'].includes(next.priceType!)) {
      priceComp.recurringChargePeriodType = next.recurringPeriod;
      priceComp.recurringChargePeriodLength = 1;
    }

    if (next.priceType === 'usage') {
      console.log(next)
      priceComp.unitOfMeasure = {
        amount: 1,
        units: next.usageUnit
      };

      priceComp.usageSpecId = next.usageSpecId;

      console.log('----- here')
      console.log(priceComp)
    }

    if (next.selectedCharacteristic) {
      priceComp.prodSpecCharValueUse = next.selectedCharacteristic;
    }

    if (next.discountValue != null) {
      const discountMock: Pick<PriceComponent, 'discountValue' | 'discountUnit' | 'discountDuration' | 'discountDurationUnit'> = {
        discountValue: next.discountValue
      }
      if (next.discountUnit) {
        discountMock.discountUnit = next.discountUnit
      }
      if (next.discountDuration) {
        discountMock.discountDuration = next.discountDuration
      }
      if (next.discountDurationUnit) {
        discountMock.discountDurationUnit = next.discountDurationUnit
      }
      const discount = await this.createPriceAlteration(discountMock, currency);
      priceComp.popRelationship = [{ id: discount.id, href: discount.id, name: discount.name }];
    }
    console.log('update price comp')
    console.log(priceComp)
    const updated = await lastValueFrom(this.api.updateOfferingPrice(priceComp, component.id));
    return { id: updated.id, href: updated.id, name: updated.name };
  }

  private createBundledPricePlan(plan: PlanInput, compRel: PriceRelationship[], constraintPopRelationship: PriceRelationship[] = []): ProductOfferingPrice {
    // A custom (negotiated) plan with no price components is a plain price, not a bundle.
    const isCustomNoComponents = (plan?.priceType === 'custom' || plan?.newValue?.priceType === 'custom') && compRel.length === 0;
    const price: ProductOfferingPrice = {
      name: plan.name ?? plan?.newValue?.name,
      isBundle: !isCustomNoComponents,
      description: plan.description ?? plan?.newValue?.description,
      lifecycleStatus: plan.lifecycleStatus ?? plan?.newValue?.lifecycleStatus,
      ...(isCustomNoComponents ? {} : { bundledPopRelationship: compRel })
    };

    if (constraintPopRelationship.length > 0) {
      price.popRelationship = constraintPopRelationship;
    }

    if (plan?.priceType) {
      if (plan?.priceType == 'custom') {
        price.priceType = 'custom'
      }
    } else if (plan?.newValue?.priceType) {
      if (plan?.newValue?.priceType == 'custom') {
        price.priceType = 'custom'
      }
    }

    if (plan.prodSpecCharValueUse) {
      price.prodSpecCharValueUse = plan.prodSpecCharValueUse.map(item => ({
        ...item,
        productSpecCharacteristicValue: item.productSpecCharacteristicValue!
          .filter(v => v.isDefault)
      }));
    }



    if (plan?.newValue?.prodSpecCharValueUse) {
      price.prodSpecCharValueUse = plan?.newValue?.prodSpecCharValueUse.map(item => ({
        ...item,
        productSpecCharacteristicValue: item.productSpecCharacteristicValue!
          .filter(v => v.isDefault)
      }));
    }

    console.log(price.prodSpecCharValueUse)

    return price;
  }

  async updatePricePlan(plan: PlanInput, compRel: PriceRelationship[], modifiedFields: string[]): Promise<ProductOfferingPrice> {

    console.log('plan info')
    console.log(plan)
    console.log(plan.id)
    console.log(compRel)
    // Keep the plan's bundle kind: a non-bundle plan has no bundled components to send.
    const next = plan.newValue!;
    const isBundle = plan?.oldValue?.isBundle ?? plan?.newValue?.isBundle;
    const price: ProductOfferingPrice = {
      name: next.name,
      isBundle,
      ...(isBundle ? { bundledPopRelationship: compRel } : {})
    }
    if (modifiedFields.includes('description')) {
      price.description = next.description
    }
    if (modifiedFields.includes('prodSpecCharValueUse') && next.prodSpecCharValueUse != null) {
      price.prodSpecCharValueUse = next.prodSpecCharValueUse.map(item => ({
        ...item,
        productSpecCharacteristicValue: item.productSpecCharacteristicValue!.filter(v => v.isDefault)
      }));
    }
    if (modifiedFields.includes('forbiddenCharacteristic')) {
      // Always set popRelationship here (even to []), so removing every forbidden
      // characteristic actually clears the stale link to the old constraint price.
      price.popRelationship = await this.persistPricePlanConstraint(plan);
    }
    const updatedPrice = await lastValueFrom(this.api.updateOfferingPrice(price, plan.id!))
    return updatedPrice;
  }

  /** A dataset is sold in three requests: the dataset (its resource specification), the product specification that
   * points at it, and then the offer. Each is kept once made, so saving again after a later one fails does not
   * duplicate the earlier ones. Resolves false, after telling the seller, when one of the first two fails. */
  private async createDatasetProduct(lifecycleStatus: 'Active' | 'Launched'): Promise<boolean> {
    if (this.existingSource) {
      // Nothing is made: the offer is for the product the seller picked, which already has its policy
      const picked = this.selectedExistingProdSpec!;
      this.createdSpec = picked;
      this.productOfferForm.patchValue({ prodSpec: { ...picked, href: picked.href ?? picked.id } });
      return true;
    }
    const general = this.productOfferForm.value.generalInfo;
    const name = (general.name ?? '').trim();
    let step: 'dataset' | 'product' = 'dataset';
    if (!(await this.policyAccepted())) return false;
    try {
      if (!this.createdDataset) {
        this.createdDataset = await this.datasetSource.create(this.datasetService, `${name} dataset`, progress => { this.uploadProgress = progress; this.cdr.markForCheck(); });
      }
      this.uploadProgress = null;
      step = 'product';
      if (!this.createdSpec) {
        const dataset = this.createdDataset!;
        // The product is marked as a dataset one and carries the policy that grants the dataset: the portal's for a private dataset,
        // the seller's, restricted to the dataset, for a custom one
        const policy = this.datasetSource.policy(this.customDatasetSelected);
        this.createdSpec = await lastValueFrom(this.prodSpecService.postProdSpec({
          name: `${name} product spec`,
          description: this.soldDescription(general.description || ''),
          version: general.version,
          brand: '',
          productNumber: '',
          lifecycleStatus,
          isBundle: false,
          bundledProductSpecification: [],
          productSpecCharacteristic: this.withDatasetCredentials([...buildDatasetProductCharacteristics(dataset, policy), ...this.characteristics]),
          productSpecificationRelationship: [],
          attachment: this.soldImageAttachments,
          relatedParty: [{ id: this.partyId, role: environment.SELLER_ROLE, '@referredType': '' }],
          // A file is a resource of the marketplace, an address is a service the seller offers: the id says which
          ...datasetReference(dataset),
        }));
      }
      this.productOfferForm.patchValue({ prodSpec: { ...this.createdSpec, href: this.createdSpec.href ?? this.createdSpec.id } });
      return true;
    } catch (error) {
      console.error('There was an error while making the dataset product!', error);
      this.loading = false;
      this.uploadProgress = null;
      if (step === 'dataset') {
        const { key, message } = DatasetService.toError(error);
        this.notificationService.showError(key, { details: message });
      } else {
        const details = errorDetail(error);
        if ((error as { status?: number } | null)?.status === 422 && this.customDatasetSelected) {
          this.datasetSource.policyServerError = details ?? '';
          // The server's answer is shown even if the user never left the field
          this.datasetSource.policyForm.markAllAsTouched();
        }
        this.notificationService.showError('CREATE_PROD_SPEC._save_error', { details });
      }
      return false;
    }
  }

  /** The policy the PAP last accepted, so that it is not asked again for the same one. */
  private acceptedPolicy?: string;

  /** Leaving the step of the dataset, its policy has to be valid for the PAP: the seller is told there, not when saving. */
  readonly beforeNext = async (stepId: string | undefined): Promise<boolean> => {
    if (stepId !== 'dataset' || !this.dataset) return true;
    return this.policyAccepted(false);
  };

  /** With the policy templates on, the PAP judges the seller's policy before anything is made, so that a refusal leaves nothing behind; the field
   * shows its reason. The path is a stand-in: the dataset does not exist yet, and the policy is judged by its shape. */
  private async policyAccepted(notify = true): Promise<boolean> {
    const policy = this.datasetSource.policy(this.customDatasetSelected);
    if (!policy || this.createdDataset) return true;
    const local = this.datasetSource.fileSource;
    const text = `${local}:${JSON.stringify(policy)}`;
    if (text === this.acceptedPolicy) return true;
    const path = '/private/validation';
    const { error } = await this.policyValidation.validate(restrictDatasetPolicy(policy, path), path, local);
    if (!error) {
      this.acceptedPolicy = text;
      this.datasetSource.policyServerError = '';
      return true;
    }
    this.loading = false;
    this.datasetSource.policyServerError = error;
    this.datasetSource.policyForm.markAllAsTouched();
    // On the step the field shows it; from the last one the seller cannot see the field
    if (notify) this.notificationService.showError('CREATE_PROD_SPEC._save_error', { details: error });
    return false;
  }

  /** An API is sold in three requests: the API (its service specification), the product specification that points at it
   * and carries its access policy, and then the offer. Each is kept once made, so saving again after a later one fails
   * does not duplicate the earlier ones. Resolves false, after telling the seller, when one of the first two fails. */
  private async createApiProduct(lifecycleStatus: 'Active' | 'Launched'): Promise<boolean> {
    if (this.apiExisting) {
      // Nothing is made: the offer is for the product the seller picked, which already has its policy
      const picked = this.selectedExistingApiProdSpec!;
      this.createdSpec = picked;
      this.productOfferForm.patchValue({ prodSpec: { ...picked, href: picked.href ?? picked.id } });
      return true;
    }
    const general = this.productOfferForm.value.generalInfo;
    const name = (general.name ?? '').trim();
    const definition = this.apiSource.definition({ name: `${name} API`, description: general.description || '', version: general.version });
    let step: 'api' | 'product' = 'api';
    try {
      if (!this.createdApi) {
        const api = await lastValueFrom(this.apiAccess.create(definition, this.partyId, lifecycleStatus));
        this.createdApi = { ...api, id: api.id! };
      }
      step = 'product';
      if (!this.createdSpec) {
        this.createdSpec = await lastValueFrom(this.apiAccess.createProduct(this.createdApi, definition, this.partyId, lifecycleStatus, this.soldImageAttachments, this.soldDescription(definition.description ?? ''), this.withApiCredentials(this.characteristics)));
      }
      this.productOfferForm.patchValue({ prodSpec: { ...this.createdSpec, href: this.createdSpec.href ?? this.createdSpec.id } });
      return true;
    } catch (error) {
      console.error('There was an error while making the API product!', error);
      this.loading = false;
      this.notificationService.showError(step === 'api' ? 'API_ACCESS._save_error' : 'CREATE_PROD_SPEC._save_error', { details: this.extractErrorDetail(error) });
      return false;
    }
  }

  /** A blueprint is sold in two requests: the product specification that carries its orchestration plan and the
   * components it depends on, and then the offer. The product is kept once made, so saving again after the offer fails
   * does not duplicate it. Resolves false, after telling the seller, when it fails. */
  private async createBlueprintProduct(lifecycleStatus: 'Active' | 'Launched'): Promise<boolean> {
    const general = this.productOfferForm.value.generalInfo;
    const name = (general.name ?? '').trim();
    try {
      if (!this.createdSpec) {
        const blueprint: BlueprintProductSpecificationCreate = {
          name: `${name} product spec`,
          description: general.description || '',
          version: general.version,
          brand: '',
          productNumber: '',
          lifecycleStatus,
          isBundle: false,
          bundledProductSpecification: [],
          productSpecCharacteristic: [],
          productSpecificationRelationship: (this.blueprintConfig?.selectedItems ?? []).map(item => ({
            id: item.id, href: item.href, name: item.name, relationshipType: 'dependency',
          })),
          attachment: this.soldImageAttachments,
          relatedParty: [{ id: this.partyId, role: environment.SELLER_ROLE, '@referredType': '' }],
          '@type': 'BlueprintProductSpecification',
          '@baseType': 'ProductSpecification',
          '@schemaLocation': environment.BLUEPRINT_SCHEMA,
          orchestrationPlan: { steps: this.blueprintConfig?.orchestrationSteps ?? [] },
        };
        this.createdSpec = await lastValueFrom(this.prodSpecService.postProdSpec(blueprint));
      }
      this.productOfferForm.patchValue({ prodSpec: { ...this.createdSpec, href: this.createdSpec.href ?? this.createdSpec.id } });
      return true;
    } catch (error) {
      console.error('There was an error while making the blueprint product!', error);
      this.loading = false;
      this.notificationService.showError('CREATE_PROD_SPEC._save_error', { details: this.extractErrorDetail(error) });
      return false;
    }
  }

  /** A software is sold in three requests: the resource specification that carries its package deployment, the product specification
   * that points at it, and then the offer. Each is kept once made, so saving again after a later one fails does not duplicate the
   * earlier ones. Resolves false, after telling the seller, when one of the first two fails. */
  /** What the buyer sets at purchase of a software deployed with helm: added when the product is made, since the seller does not edit it. */
  private helmCharacteristics(): ProductSpecificationCharacteristic[] {
    if (this.softwareDeployment?.value?.type !== 'helm') return [];
    const present = new Set(this.characteristics.map(c => c.name));
    return HELM_DEPLOYMENT_CHARACTERISTICS.filter(c => !present.has(c.name)).map(c => ({ ...c, id: 'urn:ngsi-ld:characteristic:' + crypto.randomUUID() }));
  }

  private async createSoftwareProduct(lifecycleStatus: 'Active' | 'Launched'): Promise<boolean> {
    const general = this.productOfferForm.value.generalInfo;
    const name = (general.name ?? '').trim();
    let step: 'resource' | 'product' = 'resource';
    try {
      if (!this.createdResSpec) {
        this.createdResSpec = await lastValueFrom(this.resSpecService.postResSpec({
          name: `${name} software`,
          description: general.description || '',
          lifecycleStatus,
          resourceSpecCharacteristic: [],
          relatedParty: [{ id: this.partyId, role: environment.SELLER_ROLE, '@referredType': '' }],
          ...softwareResourceExtras(this.softwareDeployment!.value, this.softwareConfiguration.value),
        }, 'SoftwareSpecification'));
      }
      step = 'product';
      if (!this.createdSpec) {
        this.createdSpec = await lastValueFrom(this.prodSpecService.postProdSpec({
          name: `${name} product spec`,
          description: general.description || '',
          version: general.version,
          brand: '',
          productNumber: '',
          lifecycleStatus,
          isBundle: false,
          bundledProductSpecification: [],
          productSpecCharacteristic: [...this.characteristics, ...this.helmCharacteristics()],
          productSpecificationRelationship: [],
          attachment: this.soldImageAttachments,
          relatedParty: [{ id: this.partyId, role: environment.SELLER_ROLE, '@referredType': '' }],
          resourceSpecification: [{ id: this.createdResSpec.id!, href: this.createdResSpec.href ?? this.createdResSpec.id }],
          serviceSpecification: this.serviceSpecRefs,
        }));
      }
      this.productOfferForm.patchValue({ prodSpec: { ...this.createdSpec, href: this.createdSpec.href ?? this.createdSpec.id } });
      return true;
    } catch (error) {
      console.error('There was an error while making the software product!', error);
      this.loading = false;
      this.notificationService.showError(step === 'resource' ? 'CREATE_RES_SPEC._create_error' : 'CREATE_PROD_SPEC._save_error', { details: this.extractErrorDetail(error) });
      return false;
    }
  }

  /** Called by the host page (after the preview) or by the leave guard, so the state it changes is not this view's own event: marked by hand. */
  async createOffer(lifecycleStatus: 'Active' | 'Launched' = 'Active') {
    this.loading = true;
    this.cdr.markForCheck();
    try {
      await this.createOfferSteps(lifecycleStatus);
    } finally {
      this.cdr.markForCheck();
    }
  }

  private async createOfferSteps(lifecycleStatus: 'Active' | 'Launched'): Promise<void> {
    if (!(await this.uploadPendingFiles())) return;
    if (this.dataset && !(await this.createDatasetProduct(lifecycleStatus))) return;
    if (this.apiOffer && !(await this.createApiProduct(lifecycleStatus))) return;
    if (this.blueprintOffer && !(await this.createBlueprintProduct(lifecycleStatus))) return;
    if (this.softwareOffer && !(await this.createSoftwareProduct(lifecycleStatus))) return;
    if (this.dataset && lifecycleStatus === 'Launched' && !(await this.publishSoldSpecs(this.createdSpec))) return;
    const plans: PricePlan[] = this.productOfferForm.value.pricePlans;

    if (plans.length === 0) {
      this.saveOfferInfo(lifecycleStatus);
      return;
    }

    for (let i = 0; i < plans.length; i++) {
      const plan = plans[i];
      const components = plan.priceComponents || [];

      try {

        const compRel = await Promise.all(
          components.map(comp => this.createPriceComponent(comp, plan.currency))
        );
        const constraintPopRelationship = await this.persistPricePlanConstraint(plan);
        const bundledPricePlan = this.createBundledPricePlan(plan, compRel, constraintPopRelationship);
        const created = await lastValueFrom(this.api.postOfferingPrice(bundledPricePlan));
        const createdPriceId = created.id!;

        this.productOfferForm.value.pricePlans[i].id = createdPriceId;

        if (i === plans.length - 1) {
          this.saveOfferInfo(lifecycleStatus);
        }
      } catch (error) {
        this.handleApiError(error);
      }
    }
  }

  saveOfferInfo(createLifecycleStatus: 'Active' | 'Launched' = 'Active'): void {
    const formValue = this.productOfferForm.value;

    const seenCategoryIds = new Set<string>();
    const categories: { id: string; href: string }[] = formValue.category
      .filter((cat: Category) => {
        if (!cat?.id || seenCategoryIds.has(cat.id)) return false;
        seenCategoryIds.add(cat.id);
        return true;
      })
      .map((cat: Category) => ({
        id: cat.id!,
        href: cat.id!
      }));
    // The offer of a dataset, an API or a blueprint carries the system category of its kind besides the ones the seller picked
    const offerCategories = withKindCategory(categories, this.offerKind);

    const prices = (formValue.pricePlans as PricePlan[]).map(plan => ({
      id: plan.id,
      href: plan.id
    }));

    const generalInfo = formValue.generalInfo;
    const lifecycleStatus = this.formType === 'update' ? generalInfo.status : createLifecycleStatus;

    const offer: OfferPayload = {
      name: generalInfo.name,
      description: generalInfo.description || '',
      lifecycleStatus,
      isBundle: this.bundleChecked,
      bundledProductOffering: this.offersBundle,
      place: [],
      version: generalInfo.version,
      ...(formValue.procurementMode.extBillingEnabled && formValue.procurementMode.plaSpecId ? {
        pricingLogicAlgorithm: [{ name: 'external billing', plaSpecId: formValue.procurementMode.plaSpecId }]
      } : {}),

      category: offerCategories,
      productOfferingPrice: prices,
      validFor: {
        startDateTime: new Date().toISOString()
      },
      productOfferingTerm: [
        {
          name: 'License',
          description: formValue.license.description || ''
        },
        ...(formValue.license.termsFile?.url ? [{
          name: 'terms-file',
          description: formValue.license.termsFile.url
        }] : []),
        {
          name: 'procurement',
          description: formValue.procurementMode.mode
        }
      ]
    };

    if (this.dspEnable && this.isdEdcCompatible() && formValue.edcContractDefinition?.dspCompatible) {
      const contractDefinition = formValue.edcContractDefinition;
      offer.productOfferingTerm!.push({
        name: contractDefinition.name,
        contractPolicy: contractDefinition.contractPolicy ? JSON.parse(contractDefinition.contractPolicy) : '',
        accessPolicy: contractDefinition.accessPolicy ? JSON.parse(contractDefinition.accessPolicy) : '',
        '@schemaLocation': environment.DSP_CONTRACT_DEFINITION_SCHEMA
      })
      offer.externalId = crypto.randomUUID()
      offer['@schemaLocation'] = environment.DSP_SCHEMA
    }
    if (!this.bundleChecked && this.formType === 'create') {
      offer.productSpecification = {
        id: formValue.prodSpec.id,
        href: formValue.prodSpec.href
      };
    }

    this.offerToCreate = offer;

    const catalogueId = this.catalogManagementEnabled
      ? formValue.generalInfo?.catalogue?.id
      : this.autoCatalogue?.id;
    if (this.formType === 'create' && !catalogueId) {
      this.loading = false;
      this.notificationService.showError('CREATE_OFFER._no_catalogue_available');
      return;
    }

    const request$ = this.formType === 'create'
      ? this.api.postProductOffering(offer, catalogueId)
      : this.api.updateProductOffering(offer, this.offer.id!);

    request$.subscribe({
      next: (data) => {
        console.log('product offer created:');
        console.log(data);
        this.loading = false;
        this.cdr.markForCheck();
        const fileUrl = this.formType === 'create' && this.createdDataset?.fileId ? this.createdDataset.url : undefined;
        if (fileUrl) {
          // The seller needs to know where the file is served from, so the alert stays until it has been read
          this.notificationService.showSuccess('CREATE_OFFER._create_success_file', { params: { url: fileUrl }, duration: 10000 });
        } else {
          this.notificationService.showSuccess(this.formType === 'create' ? 'CREATE_OFFER._create_success' : 'UPDATE_OFFER._update_success');
        }
        this.leaveAllowed = true;
        this.goBack(offer.lifecycleStatus ?? this.offer?.lifecycleStatus);
      },
      error: (error) => {
        console.error('Error during offer save/update:', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError(this.formType === 'create' ? 'CREATE_OFFER._save_error' : 'UPDATE_OFFER._update_error', {
          details: this.extractErrorDetail(error)
        });
      }
    });
  }

  get leaveNeedsConfirmation(): boolean {
    return !this.leaveAllowed && (this.productOfferForm.dirty || this.canReplace || this.apiChanged || this.softwareChanged || (this.datasetProduct && (this.characteristicsEdited || this.datasetCredentialsChanged || this.datasetPolicy.changed)) || (!this.isUpdate && this.characteristicsEdited) || this.soldImageChanged || (this.isUpdate && this.hasChanges));
  }

  confirmLeave(): boolean | Promise<boolean> {
    if (!this.leaveNeedsConfirmation) return true;
    return this.unsavedChangesModal?.confirm(() => this.isUpdate ? this.confirmUpdate() : this.saveDraft()) ?? true;
  }

  get canSaveDraft(): boolean {
    return !this.loading && this.canSubmit;
  }

  /** Back to the section the offer is in: the one of datasets when it was opened from there, even to edit an existing offer.
   * The list opens on the tab of the status of the offer that was made or changed, when it is known. */
  goBack(status?: string) {
    const inDatasets = this.dataset || (environment.DATASETS_ENABLED && this.route.snapshot.data['dataset'] === true);
    const inApis = this.apiOffer || (environment.API_ACCESS_ENABLED && this.route.snapshot.data['api'] === true);
    const inBlueprints = this.blueprintOffer || (environment.BLUEPRINTS_ENABLED && this.route.snapshot.data['blueprint'] === true);
    const inSoftware = this.softwareOffer || (environment.SOFTWARE_ENABLED && this.route.snapshot.data['software'] === true);
    this.router.navigate([inDatasets ? SellerOfferingsPaths.datasets.list() : inApis ? SellerOfferingsPaths.apis.list() : inBlueprints ? SellerOfferingsPaths.blueprints.list() : inSoftware ? SellerOfferingsPaths.software.list() : SellerOfferingsPaths.offers.list()],
      { queryParams: lifecycleTabParams(status) });
  }

  statusBadgeVariant(status: string): BadgeStatus {
    return lifecycleStatusBadgeVariant(status);
  }

  statusLabel(status: string): string {
    return lifecycleStatusLabel(status);
  }

  onDeleteResolved(confirmed: boolean) {
    this.showDeleteConfirm = false;
    if (confirmed) {
      this.deleteOffer();
    }
  }

  onPublishResolved(confirmed: boolean) {
    this.showPublishConfirm = false;
    if (confirmed) {
      this.publishOffer();
    }
  }

  private deleteOffer() {
    this.loading = true;
    this.api.deleteProductOffering(this.offer.id!).subscribe({
      next: () => {
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('UPDATE_OFFER._delete_success');
        this.leaveAllowed = true;
        this.goBack(this.offer?.lifecycleStatus);
      },
      error: (error: unknown) => {
        console.error('There was an error while deleting the offer!', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_OFFER._delete_error', {
          details: this.extractErrorDetail(error)
        });
      },
    });
  }

  /** A published offer of a dataset needs what it sells to be published too: the dataset itself (a resource specification for a
   * file, a service specification for an address) and the product specification that points at it. Resolves false, after
   * telling the seller, when one fails. */
  private async publishSoldSpecs(prodSpec: ProductSpecification | null | undefined): Promise<boolean> {
    try {
      await this.offerLifecycle.publishSoldSpecs(prodSpec);
      return true;
    } catch (error) {
      console.error('There was an error while publishing the dataset!', error);
      this.loading = false;
      this.notificationService.showError('UPDATE_OFFER._publish_error', { details: this.extractErrorDetail(error) });
      return false;
    }
  }

  private async publishOffer() {
    this.loading = true;
    if ((this.datasetProduct || this.apiProduct) && !(await this.publishSoldSpecs(this.selectedProdSpec))) {
      this.cdr.markForCheck();
      return;
    }
    // The mark goes with it, so that the offers made before it existed get it when they are published
    this.api.updateProductOffering({ lifecycleStatus: 'Launched' }, this.offer.id!).subscribe({
      next: () => {
        this.loading = false;
        this.offer.lifecycleStatus = 'Launched';
        this.cdr.markForCheck();
        this.notificationService.showSuccess('UPDATE_OFFER._publish_success');
      },
      error: (error: unknown) => {
        console.error('There was an error while publishing the offer!', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError('UPDATE_OFFER._publish_error', {
          details: this.extractErrorDetail(error)
        });
      },
    });
  }

  addToISOString(duration: number, unit: string): string {
    // Mapping between the singular units callers pass and the plural ones addDuration takes
    const unitMapping: Record<string, DurationUnit> = {
      day: 'days',
      week: 'weeks',
      month: 'months',
      year: 'years',
    };

    // Validate the unit and map it to a DurationUnit
    const validUnit = unitMapping[unit.toLowerCase()];

    if (validUnit) {
      return addDuration(duration, validUnit).toISOString();
    } else {
      throw new Error(`Invalid unit: ${unit}. Must be one of day, week, month, or year.`);
    }
  }

  calculateDiscountDuration(validFor: { startDateTime: string, endDateTime: string }, unit: 'days' | 'hours' | 'months') {
    const start = new Date(validFor.startDateTime);
    const end = new Date(validFor.endDateTime);

    // Calculate the difference based on the given unit
    const discountDuration = diffIn(unit, start, end);

    return discountDuration;
  }

  /** What the seller picked (the image and documents of the product, the terms file) is uploaded now, when the offer is saved, and not when it was dropped.
   * What is already uploaded is left as it is, so saving again after a later request failed does not upload it twice. Resolves false, after telling the seller, when it fails. */
  private async uploadPendingFiles(): Promise<boolean> {
    try {
      this.soldImage = await this.attachmentService.uploadPending(this.soldImage);
      this.soldAttachments = await this.attachmentService.uploadPending(this.soldAttachments);
      const termsControl = this.productOfferForm.get('license')?.get('termsFile');
      const pendingTerms = termsControl?.value;
      if (pendingTerms?.file) {
        const uploaded = await this.attachmentService.uploadPending(pendingTerms);
        termsControl!.setValue(uploaded);
        // The license reported it to this form as a change, with the same file in it
        const change = this.formChanges['license'];
        const licenseValue = change?.currentValue as { termsFile?: unknown } | undefined;
        if (licenseValue && licenseValue.termsFile === pendingTerms) licenseValue.termsFile = uploaded;
      }
      return true;
    } catch (error) {
      console.error('There was an error while uploading the files!', error);
      this.loading = false;
      this.notificationService.showError('FORMS.ATTACHMENT._upload_error', { details: this.extractErrorDetail(error) });
      return false;
    }
  }

  /** Called by the host page (after the preview) or by the leave guard: marked by hand, like createOffer. */
  async updateOffer() {
    this.loading = true;
    this.cdr.markForCheck();
    try {
      await this.updateOfferSteps();
    } finally {
      this.cdr.markForCheck();
    }
  }

  private async updateOfferSteps(): Promise<void> {
    if (!(await this.uploadPendingFiles())) return;
    if (this.canReplace && !(await this.replaceDatasetFile())) return;
    if (this.datasetProduct && this.storedDataset && (this.characteristicsEdited || this.datasetCredentialsChanged || this.datasetPolicy.changed) && !(await this.saveProductCharacteristics())) return;
    if (this.apiChanged && !(await this.saveApi())) return;
    if (this.softwareChanged && !(await this.saveSoftware())) return;
    if ((this.datasetProduct || this.apiProduct) && this.soldImageChanged && !(await this.saveSoldImage())) return;
    console.log('🔄 Starting offer update process...');
    console.log('📝 Current form changes:', this.formChanges);

    // Preparar el payload base con los datos que no han cambiado
    const basePayload: OfferUpdatePayload = {
      name: this.offer.name,
      description: this.offer.description,
      lifecycleStatus: this.offer.lifecycleStatus,
      version: this.offer.version,
      // Only the references: the TM Forum answers the whole category, and its extra fields are refused when sent back
      // The offer of a kind always carries the system category of its kind
      category: withKindCategory((this.offer.category ?? []).map(cat => ({ id: cat.id, href: cat.href ?? cat.id })), this.offerKind),
      productOfferingPrice: this.offer.productOfferingPrice?.map(price => {
        return { // WORKARROUND ISSUE WITH THE PRICE PLAN TO BE INCLUDED IN THE REF
          id: price.id,
          href: price.href
        }
      }),
      validFor: this.offer.validFor,
      // Cloned so editing the payload's terms doesn't change the loaded offer if the update fails.
      productOfferingTerm: (this.offer.productOfferingTerm || []).map(term => ({ ...term }))
    };

    // Procesar cada cambio emitido por los subformularios
    for (const [subformType, change] of Object.entries(this.formChanges)) {
      console.log(`📝 Processing changes for ${subformType}:`, change);

      switch (subformType) {
        case 'generalInfo': {
          // Actualizar información general
          const generalInfo = change.currentValue as { name: string; description: string; version: string; status: string };
          basePayload.name = generalInfo.name;
          basePayload.description = generalInfo.description;
          basePayload.version = generalInfo.version;
          basePayload.lifecycleStatus = generalInfo.status;
          break;
        }

        case 'productSpecification': {
          // Actualizar especificación del producto
          const productSpecId = (change.currentValue as { id: string }).id;
          basePayload.productSpecification = {
            id: productSpecId,
            href: productSpecId
          };
          break;
        }

        case 'category':
          // Actualizar categorías
          basePayload.category = withKindCategory((change.currentValue as Category[]).map((cat) => ({
            id: cat.id,
            href: cat.id
          })), this.offerKind);
          break;

        case 'license': {
          // Actualizar términos de licencia
          const license = change.currentValue as { description: string; termsFile?: { url?: string } };
          const licenseTerm = basePayload.productOfferingTerm.find(term => this.isLicenseTerm(term));
          if (licenseTerm) {
            licenseTerm.description = license.description;
          } else {
            // Añadir el término de licencia al principio del array
            basePayload.productOfferingTerm.unshift({
              name: 'License',
              description: license.description
            });
          }

          // Actualizar el fichero de términos y condiciones (una entrada 'terms-file' aparte,
          // ya que ProductOfferingTerm no tiene un campo propio para adjuntos).
          basePayload.productOfferingTerm = basePayload.productOfferingTerm.filter(
            term => term.name !== 'terms-file'
          );
          if (license.termsFile?.url) {
            basePayload.productOfferingTerm.push({
              name: 'terms-file',
              description: license.termsFile.url
            });
          }
          break;
        }

        case 'pricePlans': {
          // Actualizar planes de precios
          basePayload.productOfferingPrice = (change.currentValue as PricePlan[]).map((plan) => ({
            id: plan.id,
            href: plan.id
          }));
          console.log('Cambio en el plan de precios')
          console.log(basePayload.productOfferingPrice)
          console.log((change as PricePlanChangeState).modifiedPricePlans)
          const pricePlanChangeInfo = (change as PricePlanChangeState).modifiedPricePlans;
          for (const entry of pricePlanChangeInfo) {
            const finalPriceComps: PriceRelationship[] = [];
            if (entry.priceComponents.added.length > 0) {
              //Crear price comp
              for (const item of entry.priceComponents.added) {
                //finalPriceComps.push(this.createPriceComponent(item,change.currentValue.currency))
                const compCreated = await this.createPriceComponent(item, entry?.newValue!.currency)
                finalPriceComps.push(compCreated)
              }
              console.log('The following price comps has been created:')
              console.log(finalPriceComps)
            }
            if (entry.priceComponents.modified.length > 0) {
              //Modificar price comp
              for (const item of entry.priceComponents.modified) {
                //Revisar que en el caso de actualizar un componente que tenga el mismo id que el price plan (que antes no fuese bundle) ahora hay que crear el componente
                console.log('antes del check')
                console.log(entry)
                console.log(entry?.oldValue!.isBundle)
                console.log((!entry?.oldValue!.isBundle && entry.priceComponents.added.length > 0))
                console.log(item.id == entry.id)
                if ((item.id == entry.id) && (!entry?.oldValue!.isBundle && entry.priceComponents.added.length > 0)) {
                  console.log('Si entra en el check')
                  const compUpdated = await this.createPriceComponent(item, entry?.newValue!.currency)
                  finalPriceComps.push(compUpdated)
                } else if (item.id != entry.id) {
                  const compUpdated = await this.updatePriceComponent(item, entry?.newValue!.currency)
                  finalPriceComps.push(compUpdated)
                }

                console.log('The following price comp has been updated:')
                console.log(item)
              }
            }
            //Modificar el plan
            if (!entry.id.startsWith('temp-id')) {
              const updatedPricePlan = await this.updatePricePlan(entry, finalPriceComps, entry.modifiedFields);

              console.log('Modified price plan')
              console.log(updatedPricePlan)
            } else {
              const constraintPopRelationship = await this.persistPricePlanConstraint(entry);
              const createdPricePlan = await this.createBundledPricePlan(entry, finalPriceComps, constraintPopRelationship);
              const created = await lastValueFrom(this.api.postOfferingPrice(createdPricePlan));
              const index = basePayload.productOfferingPrice!.findIndex(
                plan => plan.id === entry.id
              );
              basePayload.productOfferingPrice![index].id = created.id;
              basePayload.productOfferingPrice![index].href = created.id;
              console.log('New price plan')
              console.log(createdPricePlan)
            }
          }
          break;
        }

        case 'procurement': {
          // Actualizar modo de adquisición
          const procurement = change.currentValue as { id: string; extBillingEnabled?: boolean; plaSpecId?: string };
          const procurementTerm = basePayload.productOfferingTerm.find(term => this.isProcurementTerm(term));
          if (procurementTerm) {
            procurementTerm.description = procurement.id;
          } else {
            basePayload.productOfferingTerm.push({
              name: 'procurement',
              description: procurement.id
            });
          }
          if (procurement.extBillingEnabled && procurement.plaSpecId) {
            basePayload.pricingLogicAlgorithm = [{ name: 'external billing', plaSpecId: procurement.plaSpecId }];
          } else if ((change.originalValue as { extBillingEnabled?: boolean }).extBillingEnabled && !procurement.extBillingEnabled) {
            basePayload.pricingLogicAlgorithm = [];
          }
          break;
        }

        case 'contractDefinition': {
          const contractDefinition = change.currentValue as { name: string; accessPolicy: string; contractPolicy: string; dspCompatible: boolean };
          if (contractDefinition.dspCompatible) {
            const edcTerm = basePayload.productOfferingTerm.find(term => term.name === 'edc:contractDefinition');
            if (edcTerm) {
              edcTerm.accessPolicy = JSON.parse(contractDefinition.accessPolicy);
              edcTerm.contractPolicy = JSON.parse(contractDefinition.contractPolicy);
            } else {
              basePayload.productOfferingTerm.push({
                name: contractDefinition.name,
                contractPolicy: contractDefinition.contractPolicy ? JSON.parse(contractDefinition.contractPolicy) : '',
                accessPolicy: contractDefinition.accessPolicy ? JSON.parse(contractDefinition.accessPolicy) : '',
                '@schemaLocation': environment.DSP_CONTRACT_DEFINITION_SCHEMA
              })
            }
          } else {
            basePayload.productOfferingTerm = basePayload.productOfferingTerm.filter(
              term => term.name !== 'edc:contractDefinition'
            );
          }
          break;
        }

        case 'replication':
          // Actualizar configuración de replicación
          // TODO: Implementar cuando se tenga la estructura de replicación
          break;
      }
    }

    basePayload.productOfferingTerm = this.removeDuplicateFormTerms(basePayload.productOfferingTerm);

    // Eliminar campos undefined o null
    const cleanPayload: Record<string, unknown> = basePayload as unknown as Record<string, unknown>;
    Object.keys(cleanPayload).forEach(key => {
      if (cleanPayload[key] === undefined || cleanPayload[key] === null) {
        delete cleanPayload[key];
      }
    });

    // Limpiar términos vacíos en productOfferingTerm
    /*if (basePayload.productOfferingTerm) {
      // Mantener el primer término (licencia) incluso si está vacío
      //const licenseTerm = basePayload.productOfferingTerm[0];
      let licenseTerm = basePayload.productOfferingTerm.find((element: { name: any; }) => element.name == 'License')
      if(!licenseTerm){
        licenseTerm={
          name: 'License',
          description: basePayload.productOfferingTerm[0].description
        }
      }

      // Filtrar el resto de términos
      const otherTerms = this.offer.productOfferingTerm.filter(
        (term: any) => term.name !== 'License'
      ) ?? [];

      // Reconstruir el array con el término de licencia en la posición 0
      basePayload.productOfferingTerm = [licenseTerm, ...otherTerms];
    }*/

    console.log('📝 Final update payload:', basePayload);

    try {
      // Llamar a la API para actualizar la oferta
      await lastValueFrom(this.api.updateProductOffering(basePayload, this.offer.id!));
      console.log('✅ Offer updated successfully');
      this.loading = false;
      this.notificationService.showSuccess('UPDATE_OFFER._update_success');
      this.leaveAllowed = true;
      this.goBack(this.offer?.lifecycleStatus);
    } catch (error) {
      console.error('❌ Error updating offer:', error);
      this.loading = false;
      this.notificationService.showError('UPDATE_OFFER._update_error', {
        details: this.extractErrorDetail(error)
      });
    }
  }

  /** Called when the seller switches to another product spec: plans priced on the old spec's characteristics no longer apply. */
  clearPricePlans(): void {
    this.pricePlans = [];
    this.productOfferForm.get('pricePlans')?.setValue([]);
  }

  // Older offers may store these terms as 'license' or 'Procurement'.
  private isLicenseTerm(term: OfferTerm | undefined): boolean {
    return String(term?.name || '').toLowerCase() === 'license';
  }

  private isProcurementTerm(term: OfferTerm | undefined): boolean {
    return String(term?.name || '').toLowerCase() === 'procurement';
  }

  /** Keeps only the first license and procurement term, so an update never sends both casings. */
  private removeDuplicateFormTerms(terms: OfferTerm[]): OfferTerm[] {
    const seen = new Set<string>();
    return terms.filter(term => {
      if (!this.isLicenseTerm(term) && !this.isProcurementTerm(term)) return true;
      const name = String(term.name).toLowerCase();
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    });
  }

  private isdEdcCompatible() {

    const prodSpec = this.productOfferForm.controls['prodSpec'].value
    return prodSpec && prodSpec.externalId;
  }

  /** What the offer sells is made when it is saved (a dataset or an API), so there is nothing real to preview while creating it. */
  get previewable(): boolean {
    return !this.dataset && !this.apiOffer && !this.blueprintOffer && !this.softwareOffer;
  }

  emitPreview(): void {
    this.previewRequested.emit(this.buildPreviewProductOff());
  }

  /** Client-side only: maps the current form values into a fake ProductOffering-shaped
   * object so the seller can preview it (details page + card) before actually saving. */
  private buildPreviewProductOff(): PreviewProductOffering {
    const formValue = this.productOfferForm.value;
    const generalInfo = formValue.generalInfo || {};
    const prodSpec = formValue.prodSpec || null;

    const terms: OfferTerm[] = [];
    if (formValue.license?.description) {
      terms.push({ name: 'License', description: formValue.license.description });
    }
    if (formValue.license?.termsFile?.url) {
      terms.push({ name: 'terms-file', description: formValue.license.termsFile.url });
    }
    if (formValue.procurementMode?.mode) {
      terms.push({ name: 'procurement', description: formValue.procurementMode.mode });
    }
    if (this.dspEnable && this.isdEdcCompatible() && formValue.edcContractDefinition?.dspCompatible) {
      const contractDefinition = formValue.edcContractDefinition;
      terms.push({
        name: contractDefinition.name,
        contractPolicy: contractDefinition.contractPolicy ? JSON.parse(contractDefinition.contractPolicy) : '',
        accessPolicy: contractDefinition.accessPolicy ? JSON.parse(contractDefinition.accessPolicy) : '',
        '@schemaLocation': environment.DSP_CONTRACT_DEFINITION_SCHEMA
      });
    }

    const prices = previewPricesFromPlans(formValue.pricePlans);

    return {
      id: this.formType === 'update' && this.offer?.id ? this.offer.id : 'preview',
      name: generalInfo.name || '',
      description: generalInfo.description || '',
      version: generalInfo.version || '',
      lifecycleStatus: this.formType === 'update' ? (generalInfo.status || 'Active') : 'Active',
      category: Array.isArray(formValue.category) ? formValue.category : [],
      productSpecification: prodSpec || undefined,
      attachment: prodSpec?.attachment || [],
      productOfferingTerm: terms,
      productOfferingPrice: prices,
      lastUpdate: new Date().toISOString()
    };
  }
}
