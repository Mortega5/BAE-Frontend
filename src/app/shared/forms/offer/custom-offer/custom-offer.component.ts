import { ChangeDetectorRef, Component, EventEmitter, OnInit, Output, ViewChild, inject } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { TranslatePipe } from "@ngx-translate/core";
import { lastValueFrom } from 'rxjs';
import { QuoteService } from 'src/app/features/quotes/services/quote.service';
import type { ProductOffering, ProductOfferingPrice, ProductOffering_Create, StoredProductOfferingPrice } from 'src/app/models/tmf/product-catalog';
import { errorDetail } from 'src/app/pages/seller-offerings/offerings/seller-product-spec/spec-error';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { EventMessageService } from "src/app/services/event-message.service";
import { NotificationService } from "src/app/services/notification.service";
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { NotFoundStateComponent } from 'src/app/shared/not-found-state/not-found-state.component';
import { StepperStepDirective } from 'src/app/shared/stepper/stepper-step.directive';
import { StepChangedEvent, StepperComponent } from 'src/app/shared/stepper/stepper.component';
import { environment } from 'src/environments/environment';
import { ApiServiceService } from "../../../../services/product-service.service";
import { PricePlansComponent } from "../price-plans/price-plans.component";
import { ProcurementModeComponent } from "../procurement-mode/procurement-mode.component";
import { RelatedPartyIdComponent } from "../related-party-id/related-party-id.component";


import type { RelatedParty } from 'src/app/models/product.model';
import type { ComponentInput, OfferPayload, PlanInput, PreviewProductOffering, PriceRelationship } from '../offer.model';
import { previewPricesFromPlans } from '../offer-preview.util';
import type { PriceComponent, PricePlan } from '../price-plans/price-plan.model';
import { addDuration, DurationUnit } from 'src/app/shared/date-utils';
@Component({
    selector: 'app-custom-offer',
    imports: [
        TranslatePipe,
        ReactiveFormsModule,
        PricePlansComponent,
        ProcurementModeComponent,
        RelatedPartyIdComponent,
        LoadingSpinnerComponent,
        NotFoundStateComponent,
        StepperComponent,
        StepperStepDirective,
        UnsavedChangesModalComponent
    ],
    templateUrl: './custom-offer.component.html',
    styleUrl: './custom-offer.component.css'
})
export class CustomOfferComponent implements OnInit, LeaveConfirmable {
  private api = inject(ApiServiceService);
  private eventMessage = inject(EventMessageService);
  private fb = inject(FormBuilder);
  private quoteService = inject(QuoteService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private notificationService = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  /** Submitting first shows the preview; the host calls publish()/saveDraft() once it's confirmed there. */
  @Output() submitPreviewRequested = new EventEmitter<PreviewProductOffering>();
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;
  /** Set once the offer is created, so the navigation back to the list isn't asked about. */
  private leaveAllowed = false;
  offer: ProductOffering | undefined;
  partyId: string | undefined;

  get notFound(): boolean {
    return !this.loadingData && !this.offer;
  }

  productOfferForm: FormGroup;
  currentStep = 0;
  isFormValid = false;
  pricePlans: PricePlan[] = [];
  loading = false;
  loadingData = false;
  bundleChecked = false;
  offersBundle: NonNullable<ProductOffering_Create['bundledProductOffering']> = [];


  offerToCreate: ProductOffering_Create | undefined;


  constructor() {

    this.productOfferForm = this.fb.group({
      prodSpec: new FormControl(null, [Validators.required]),
      partyInfo: new FormControl(null, [Validators.required]),
      pricePlans: new FormControl([]),
      procurementMode: this.fb.group({})
    });

  }

  async ngOnInit() {
    this.loadingData = true;
    this.partyId = this.route.snapshot.queryParamMap.get('partyId') ?? undefined;
    const offerId = this.route.snapshot.queryParamMap.get('offerId');
    if (offerId) {
      try {
        this.offer = await this.api.getProductById(offerId);
        await this.loadOfferData();
      } catch (error) {
        console.error('Error loading offer for custom offer creation', error);
        this.offer = undefined;
      }
    }
    this.loadingData = false;
    this.cdr.markForCheck();
  }

  async loadOfferData() {
    const offer = this.offer!;
    console.log('Loading offer into form...', offer);

    if (offer.productOfferingTerm) {
      console.log('Found productOfferingTerm:', offer.productOfferingTerm);

      //PROCUREMENT
      const procurementTerm = offer.productOfferingTerm.find(
        element => element.name === 'procurement'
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
    }

    // Product Specification
    if (offer.productSpecification) {
      await this.api.getProductSpecification(offer.productSpecification.id).then(async data => {
        this.productOfferForm.patchValue({
          prodSpec: data || null // Cargar si existe, o dejar en null
        });
      })
    }

  }

  /** Like every other offer: preview it first, then publish it right away or keep it as a draft. */
  askPublishOrDraft() {
    this.submitPreviewRequested.emit(this.buildPreviewProductOff());
  }

  get leaveNeedsConfirmation(): boolean {
    return !this.leaveAllowed && !!this.offer && this.productOfferForm.dirty;
  }

  confirmLeave(): boolean | Promise<boolean> {
    if (!this.leaveNeedsConfirmation) return true;
    return this.unsavedChangesModal?.confirm(() => this.saveDraft()) ?? true;
  }

  get canSaveDraft(): boolean {
    const partyInfo = this.productOfferForm.get('partyInfo')?.value;
    return !this.loading && !!partyInfo && Object.keys(partyInfo).length > 0
      && (this.productOfferForm.get('procurementMode')?.valid ?? false);
  }

  /** The base offer's name, suffixed with the buyer organization it is tailored for. */
  private customOfferName(): string {
    const tradingName = this.productOfferForm.get('partyInfo')?.value?.tradingName;
    return tradingName ? `${this.offer!.name} - ${tradingName}` : this.offer!.name!;
  }

  private buildPreviewProductOff(): PreviewProductOffering {
    const formValue = this.productOfferForm.value;
    const license = this.offer?.productOfferingTerm?.find(t => t.name === 'License');
    const terms: NonNullable<PreviewProductOffering['productOfferingTerm']> = [
      ...(license ? [{ name: 'License', description: license.description || '' }] : []),
      ...(formValue.procurementMode?.mode ? [{ name: 'procurement', description: formValue.procurementMode.mode }] : []),
    ];
    const prodSpec = formValue.prodSpec || this.offer?.productSpecification;
    return {
      id: 'preview',
      name: this.customOfferName(),
      description: this.offer?.description || '',
      version: this.offer?.version || '',
      lifecycleStatus: 'Active',
      category: this.offer?.category || [],
      productSpecification: prodSpec || undefined,
      attachment: prodSpec?.attachment || [],
      productOfferingTerm: terms,
      productOfferingPrice: previewPricesFromPlans(formValue.pricePlans),
      lastUpdate: new Date().toISOString()
    };
  }

  saveDraft() {
    this.createOffer('Active');
  }

  publish() {
    this.createOffer('Launched');
  }

  /** Called by the host page (after the preview), so the state it changes is not this view's own event: marked by hand. */
  async createOffer(lifecycleStatus: 'Active' | 'Launched' = 'Active') {
    this.loading = true;
    this.cdr.markForCheck();
    try {
      await this.createPricesAndOffer(lifecycleStatus);
    } finally {
      this.cdr.markForCheck();
    }
  }

  private async createPricesAndOffer(lifecycleStatus: 'Active' | 'Launched'): Promise<void> {
    const plans = this.productOfferForm.value.pricePlans;

    if (plans.length === 0) {
      this.saveOfferInfo(lifecycleStatus);
      return;
    }

    for (let i = 0; i < plans.length; i++) {
      const plan = plans[i];
      const components = plan.priceComponents || [];

      try {

        const compRel = await Promise.all(
          components.map((comp: ComponentInput) => this.createPriceComponent(comp, plan.currency))
        );
        const bundledPricePlan = this.createBundledPricePlan(plan, compRel);
        const created = await lastValueFrom(this.api.postOfferingPrice(bundledPricePlan));
        const createdPriceId = created.id!;

        this.productOfferForm.value.pricePlans[i].id = createdPriceId;

        if (i === plans.length - 1) {
          this.saveOfferInfo(lifecycleStatus);
        }
      } catch (error: unknown) {
        this.handleApiError(error);
        return;
      }
    }
  }

  saveOfferInfo(lifecycleStatus: 'Active' | 'Launched' = 'Active'): void {
    const formValue = this.productOfferForm.value;

    const prices = formValue.pricePlans.map((plan: PlanInput) => ({
      id: plan.id,
      href: plan.id
    }));

    const license = this.offer!.productOfferingTerm!.find(t => t.name === 'License');

    const offerName = this.customOfferName();

    const offer: OfferPayload & { relatedParty: Pick<RelatedParty, 'id' | 'href' | 'role'>[] } = {
      name: offerName,
      description: this.offer?.description || '',
      lifecycleStatus,
      isBundle: this.bundleChecked,
      isSellable: false, // Ad-Hoc offer cannot be generally purchased
      bundledProductOffering: this.offersBundle,
      place: [],
      version: this.offer!.version,
      category: this.offer!.category,
      productOfferingPrice: prices,
      validFor: {
        startDateTime: new Date().toISOString()
      },
      relatedParty: [
        {
          "role": environment.BUYER_ROLE,
          "href": this.productOfferForm.get('partyInfo')?.value.id,
          "id": this.productOfferForm.get('partyInfo')?.value.id
        }
      ],
      productOfferingTerm: [
        {
          name: 'License',
          description: license?.description || ''
        },
        {
          name: 'procurement',
          description: formValue.procurementMode.mode
        }
      ]
    };

    if (!this.bundleChecked) {
      offer.productSpecification = this.offer!.productSpecification;
    }

    this.offerToCreate = offer;

    const request$ = this.api.postProductOffering(offer)

    request$.subscribe({
      next: () => {
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('CREATE_OFFER._create_success');
        this.leaveAllowed = true;
        this.goBack();
      },
      error: (error) => {
        console.error('Error during offer save/update:', error);
        this.loading = false;
        this.cdr.markForCheck();
        this.notificationService.showError('CREATE_OFFER._save_error', {
          details: this.extractErrorDetail(error)
        });
      }
    });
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
      priceComp.prodSpecCharValueUse = component.selectedCharacteristic ?? component.newValue?.selectedCharacteristic ?? undefined;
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

  private async createPriceAlteration(component: Pick<PriceComponent, 'discountValue' | 'discountUnit' | 'discountDuration' | 'discountDurationUnit'>, currency: string): Promise<StoredProductOfferingPrice> {
    const priceAlter: StoredProductOfferingPrice = {
      name: 'discount',
      isBundle: false,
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

  private createBundledPricePlan(plan: PlanInput, compRel: PriceRelationship[]): ProductOfferingPrice {
    const price: ProductOfferingPrice = {
      name: plan.name ?? plan?.newValue?.name,
      isBundle: true,
      description: plan.description ?? plan?.newValue?.description,
      lifecycleStatus: plan.lifecycleStatus ?? plan?.newValue?.lifecycleStatus,
      bundledPopRelationship: compRel
    };

    if (plan?.priceType) {
      if (plan?.priceType == 'custom') {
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

  get canAdvance(): boolean {
    return this.validateCurrentStep();
  }

  onStepChanged(event: StepChangedEvent): void {
    this.currentStep = event.step;
  }

  goBack() {
    this.router.navigate([SellerOfferingsPaths.offers.list()]);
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

  validateCurrentStep(): boolean {
    console.log('--- party')
    console.log(this.productOfferForm.get('partyInfo')?.value)
    switch (this.currentStep) {
      case 0: { // Party Info
        const value = this.productOfferForm.get('partyInfo')?.value;
        return value && Object.keys(value).length != 0;
      }
      case 1: // Price Plans
        return true;
      case 2: // Procurement Mode
        return this.productOfferForm.get('procurementMode')?.valid || false;
      default:
        return true;
    }
  }

}
