import { datasetFormatLabel } from 'src/app/services/dataset.service';
import { ApiDefinition } from 'src/app/models/api-access.model';
import { isApiSpec, readApiDefinition } from 'src/app/services/api.service';
import { NotificationService } from 'src/app/services/notification.service';
import { soldAccessOf } from 'src/app/shared/access-info/sold-access';
import { licenseTermOf, termsFilesOf } from 'src/app/models/offering-terms';
import { ChangeDetectorRef, Component, ElementRef, HostListener, Input, OnDestroy, OnInit, ViewChild, inject, AfterViewChecked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { faArrowProgress, faArrowRightArrowLeft, faAtom, faBook, faDownload, faGlobe, faMinus, faObjectExclude, faPlus, faScaleBalanced, faShieldHalved, faSwap } from "@fortawesome/pro-solid-svg-icons";
import { initFlowbite } from 'flowbite';
import { findIconByName } from 'src/app/config/popular-icons';
import { ApiServiceService } from 'src/app/services/product-service.service';
import type { AttachmentRefOrValue, CharacteristicValueSpecification, ProductOffering, ProductOfferingPrice, ProductOfferingTerm, ProductSpecification, ProductSpecificationCharacteristic, StoredProductOfferingPrice } from 'src/app/models/tmf/product-catalog';
import type { Organization } from 'src/app/models/tmf/party-catalog';
import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import type { ResourceSpecification } from 'src/app/models/tmf/resource-catalog';
import type { UsageSpecification } from 'src/app/services/usage-service.service';
type Product = ProductOffering;
/** A certification of the list the portal knows, with the link to the proof the seller attached to it. */
type ComplianceCert = (typeof certifications)[number] & { href?: unknown };
//type CharacteristicValueSpecification = CharacteristicValueSpecification;
import { Location, NgClass, NgTemplateOutlet, CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject } from "rxjs";
import { takeUntil } from 'rxjs/operators';
import { certifications } from 'src/app/models/certification-standards.const';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ShoppingCartServiceService } from 'src/app/services/shopping-cart-service.service';
import { UsageServiceService } from 'src/app/services/usage-service.service';
import { environment } from 'src/environments/environment';
import { cartProduct, productSpecCharacteristicValueCart } from '../../models/interfaces';
import { EventMessageService } from "../../services/event-message.service";
import { ThemeService } from '../../services/theme.service';
import { lifecycleStatusBadgeVariant, lifecycleStatusLabel, BadgeComponent } from '../../shared/badge/badge.component';
import { LoadingSpinnerComponent } from '../../shared/loading-spinner/loading-spinner.component';
import { NotFoundStateComponent } from '../../shared/not-found-state/not-found-state.component';
import { ButtonComponent } from '../../shared/button/button.component';
import { MarkdownComponent } from 'ngx-markdown';
import { TabsComponent } from '../../shared/tabs/tabs.component';
import { TabDirective } from '../../shared/tabs/tab.directive';
import { ContentCardComponent } from '../../shared/content-card/content-card.component';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { CarouselComponent } from '../../shared/carousel/carousel.component';
import { CardComponent } from '../../shared/card/card.component';
import { CartCardComponent } from '../../shared/cart-card/cart-card.component';
import { ErrorMessageComponent } from '../../shared/error-message/error-message.component';
import { QuoteRequestModalComponent } from '../../shared/quote-request-modal/quote-request-modal.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PricePlanDrawerComponent } from '../../shared/price-plan-drawer/price-plan-drawer.component';
import { TranslatePipe } from '@ngx-translate/core';
import { LocaleDatePipe } from '../../shared/pipes/locale-date.pipe';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
interface UsageMetricCard {
  id: string;
  usageSpecId: string;
  name: string;
  description: string;
}

@Component({
    selector: 'app-product-details',
    templateUrl: './product-details.component.html',
    styleUrl: './product-details.component.css',
    imports: [ActivateDirective, LoadingSpinnerComponent, NotFoundStateComponent, ButtonComponent, BadgeComponent, NgClass, MarkdownComponent, TabsComponent, TabDirective, ContentCardComponent, FaIconComponent, NgTemplateOutlet, CarouselComponent, CardComponent, CartCardComponent, ErrorMessageComponent, QuoteRequestModalComponent, ModalComponent, PricePlanDrawerComponent, CurrencyPipe, TranslatePipe, LocaleDatePipe]
})
export class ProductDetailsComponent implements OnInit, OnDestroy, AfterViewChecked {
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);
  private api = inject(ApiServiceService);
  private router = inject(Router);
  private localStorage = inject(LocalStorageService);
  private cartService = inject(ShoppingCartServiceService);
  private eventMessage = inject(EventMessageService);
  private accService = inject(AccountServiceService);
  private usageService = inject(UsageServiceService);
  private location = inject(Location);
  private themeService = inject(ThemeService);
  private notificationService = inject(NotificationService);


  /** When set, the page renders this offer directly instead of fetching by route id —
   * used to preview an in-progress offer from the seller wizard before it's saved. */
  @Input() previewProductOff: Product | undefined;

  get isPreviewMode(): boolean {
    return !!this.previewProductOff;
  }

  @ViewChild('relationshipsContent')
  relationshipsContent: ElementRef | undefined;
  @ViewChild('detailsContent')
  detailsContent: ElementRef | undefined;
  @ViewChild('charsContent')
  charsContent: ElementRef | undefined;
  @ViewChild('attachContent')
  attachContent: ElementRef | undefined;
  @ViewChild('agreementsContent')
  agreementsContent: ElementRef | undefined;
  @ViewChild('textDiv') textDiv!: ElementRef;
  @ViewChild('termsText') termsTextRef!: ElementRef;
  @ViewChild('descriptionText') descriptionTextRef!: ElementRef;
  @ViewChild('agreementsScrollAnchor') agreementsScrollAnchor!: ElementRef;
  @ViewChild('relScrollAnchor') relScrollAnchor!: ElementRef;
  @ViewChild('attachScrollAnchor') attachScrollAnchor!: ElementRef;
  @ViewChild('charsScrollAnchor') charsScrollAnchor!: ElementRef;
  @ViewChild('detailsScrollAnchor') detailsScrollAnchor!: ElementRef;

  protected readonly lifecycleStatusBadgeVariant = lifecycleStatusBadgeVariant;
  protected readonly lifecycleStatusLabel = lifecycleStatusLabel;

  providerThemeName = environment.providerThemeName;
  quotesEnabled = environment.QUOTES_ENABLED;
  id: string | null = null;
  productOff: Product | undefined;
  category = 'none';
  categories: ProductOffering['category'] = [];
  price = '';
  images: AttachmentRefOrValue[] = [];
  attatchments: AttachmentRefOrValue[] = [];
  termsFileAttachments: AttachmentRefOrValue[] = [];
  prodSpec: ProductSpecification = {};
  complianceProf: ComplianceCert[] = [];
  additionalCerts: ProductSpecificationCharacteristic[] = [];
  complianceLevel = 'NL';
  complianceDescription = 'PRODUCT_DETAILS._compliance_no_level_desc'
  serviceSpecs: ServiceSpecification[] = [];
  resourceSpecs: ResourceSpecification[] = [];
  check_logged = false;
  customersLink: string = environment.DOME_CUSTOMER_REGISTER_LINK;
  cartSelection = false;
  check_prices = false;
  selected_price: ProductOfferingPrice | undefined;
  check_char = false;
  check_terms = false;
  selected_terms = false;
  selected_chars: productSpecCharacteristicValueCart[] = [];
  toastVisibility = false;
  lastAddedProd: Product | undefined;
  checkCustom = false;
  moreOfferings: ProductOffering[] = [];
  moreVisibleItems = 3;
  textDivHeight: number | undefined;
  prodChars: ProductSpecificationCharacteristic[] = [];
  /** prodChars split by `configurable` — the buyer can pick a value for these at
   * checkout (price-plan-drawer only offers characteristics with configurable !==
   * false, so this mirrors exactly what ends up pickable there). */
  configurableChars: ProductSpecificationCharacteristic[] = [];
  /** prodChars the buyer can't change — fixed as-is on the spec. These never show
   * up in price-plan-drawer's selectable groups, so this page is the only place a
   * buyer can see their value at all. */
  fixedChars: ProductSpecificationCharacteristic[] = [];
  usageMetrics: UsageMetricCard[] = [];
  selfAtt: unknown = '';

  /** Resolved contents of a bundle offer (productOff.isBundle), one entry per
   * productOff.bundledProductOffering ref — each fetched (offering + its spec)
   * since the ref only carries {id, href, name}. Empty for a non-bundle offer. */
  bundledProducts: {
    id: string;
    name: string;
    version?: string;
    lifecycleStatus?: string;
    /** The offering of this member of the bundle could not be read: only what the bundle itself says about it is known. */
    unavailable?: boolean;
    configurableChars: ProductSpecificationCharacteristic[];
    fixedChars: ProductSpecificationCharacteristic[];
  }[] = [];

  // Structured product description, parsed out of a hidden <!--dome:details:start-->...<--end-->
  // fragment appended to prodSpec.description by the create/update-product-spec wizard.
  resolveIcon = findIconByName;
  specOverview = '';
  howItWorks = '';
  keyFeatures: { name: string, description: string, icon: string | null }[] = [];
  businessBenefits: { name: string, description: string }[] = [];
  useCases: { name: string, description: string, icon: string | null }[] = [];
  faqs: { question: string, answer: string }[] = [];
  openFaqIdx: number | null = null;

  /** Gates the Overview tab's second app-card (everything below the quick-facts
   * summary). Every one of these sections is optional — an offer authored without
   * the seller wizard's structured-details editor has none of them — so without
   * this check the card would still render, just empty (visible border/padding,
   * nothing inside). True if at least one section has something to show. */
  get hasStructuredOverviewContent(): boolean {
    return !!this.specOverview
      || !!this.howItWorks
      || this.keyFeatures.length > 0
      || this.businessBenefits.length > 0
      || this.useCases.length > 0
      || this.serviceSpecs.length > 0
      || this.resourceSpecs.length > 0
      || (this.prodSpec.productSpecificationRelationship?.length ?? 0) > 0
      || this.faqs.length > 0;
  }
  descMoreOpen = false;
  howItWorksMoreOpen = false;
  private readonly DETAILS_START = '<!--dome:details:start-->';
  private readonly DETAILS_END = '<!--dome:details:end-->';

  errorMessage = '';
  showError = false;
  showTermsMore = false;
  PURCHASE_ENABLED: boolean = environment.PURCHASE_ENABLED;
  showReadMoreButton = false;
  showDescriptionReadMore = false;
  showDescriptionModal = false;
  customerId = '';

  orgInfo: Organization | undefined = undefined;
  /** True until every piece of data the page renders (offer, spec, prices, owner,
   * linked specs, bundle contents...) has resolved. The whole template stays behind
   * a single spinner while this is true, instead of each section popping in as its
   * own fetch happens to land — trades a slightly later first paint for one clean
   * reveal instead of a staggered one. */
  pageLoading = true;
  /** The offering in the URL doesn't exist (or couldn't be loaded). */
  notFound = false;
  showQuoteModal = false;
  productAlreadyInCart = false;
  activeTab = 'overview';


  protected readonly faScaleBalanced = faScaleBalanced;
  protected readonly faArrowProgress = faArrowProgress;
  protected readonly faArrowRightArrowLeft = faArrowRightArrowLeft;
  protected readonly faObjectExclude = faObjectExclude;
  protected readonly faSwap = faSwap;
  protected readonly faGlobe = faGlobe;
  protected readonly faBook = faBook;
  protected readonly faShieldHalved = faShieldHalved;
  protected readonly faAtom = faAtom;
  protected readonly faDownload = faDownload;
  protected readonly faPlus = faPlus;
  protected readonly faMinus = faMinus;

  stepsElements: string[] = ['step-chars', 'step-price', 'step-terms', 'step-checkout'];
  stepsText: string[] = ['text-chars', 'text-price', 'text-terms', 'text-checkout'];
  stepsCircles: string[] = ['circle-chars', 'circle-price', 'circle-terms', 'circle-checkout'];
  licenseTerm: ProductOfferingTerm | undefined = undefined;
  isLoaded = false;
  private isManualScroll = false;
    private destroy$ = new Subject<void>();

  get isDomeTheme(): boolean {
    return this.themeService.getCurrentThemeConfig()?.name === 'DOME'
  }
  constructor() {
    this.showTermsMore = false;
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'CloseCartCard') {
          this.hideCartSelection();
          //TOGGLE TOAST
          if (ev.value != undefined) {
            this.lastAddedProd = ev.value as Product;
            this.toastVisibility = true;

            this.cdr.detectChanges();
            //document.getElementById("progress-bar")?.classList.toggle("hover:w-100");
            const element = document.getElementById("progress-bar")
            const parent = document.getElementById("toast-add-cart")
            if (element != null && parent != null) {
              element.style.width = '0%'
              void element.offsetWidth
              element.style.width = '100%'
              setTimeout(() => {
                this.toastVisibility = false
                this.cdr.markForCheck();
              }, 3500);
            }
          }

          this.cdr.markForCheck();
        } else if (ev.type === 'CloseQuoteRequest') {
          this.showQuoteModal = false;
          this.cdr.markForCheck();
        } else if (ev.type == 'RemovedCartItem') {
          this.cartService.getShoppingCart().then(data => {
            const exists = data.some((item) => item.id === this.productOff?.id);
            if (exists) {
              this.productAlreadyInCart = true;
            } else {
              this.productAlreadyInCart = false;
            }
            this.cdr.markForCheck();
          })
        } else if (ev.type == 'AddedCartItem') {
          this.cartService.getShoppingCart().then(data => {
            const exists = data.some((item) => item.id === this.productOff?.id);
            if (exists) {
              this.productAlreadyInCart = true;
            } else {
              this.productAlreadyInCart = false;
            }
            this.cdr.markForCheck();
          })
        }
      })
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    document.body.style.overflow = '';
  }

  async ngOnInit() {
    initFlowbite();

    if (this.previewProductOff) {
      await this.applyPreviewOffer();
      return;
    }

    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      this.check_logged = true;
      this.cdr.markForCheck();

      if (aux.logged_as == aux.id) {
        this.customerId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element) => element.id == aux.logged_as)!
        this.customerId = loggedOrg.partyId
      }

    } else {
      this.check_logged = false;
      this.cdr.markForCheck();
    }
    // Subscribed rather than read once: the "discover more" carousel links to other offers
    // on this same route, which reuses this component instead of creating a new one.
    this.route.paramMap
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => this.loadOffer(params.get('id')));
  }

  private async loadOffer(id: string | null) {
    window.scrollTo(0, 0);
    this.pageLoading = true;
    this.notFound = false;
    this.productOff = undefined;
    this.orgInfo = undefined;
    this.checkCustom = false;
    this.productAlreadyInCart = false;
    this.activeTab = 'overview';
    this.moreOfferings = [];
    this.cdr.markForCheck();

    this.id = id;
    console.log('--- Details ID:')
    console.log(this.id)
    let prod;
    try {
      prod = await this.api.getProductById(this.id!);
    } catch (error) {
      // 404 for an unknown/removed id; anything else is just as unrecoverable here. Either
      // way show the not-found state instead of leaving the page spinner up forever.
      if ((error as HttpErrorResponse)?.status !== 404) {
        console.error('Error loading product offering', this.id, error);
      }
      this.notFound = true;
      this.pageLoading = false;
      this.cdr.markForCheck();
      return;
    }
    const spec = await this.api.getProductSpecification(prod.productSpecification!.id!);
    this.prodSpec = spec;
    this.parseProductDetails(this.prodSpec.description);
    await this.getOwner();
    const prodPrices = prod.productOfferingPrice;
    let prices: StoredProductOfferingPrice[] = [];
    if (prodPrices !== undefined) {
      // Fetch all prices in one bulk request instead of one-by-one
      // (the sequential await loop was the bottleneck on /search/:id).
      prices = await this.api.getProductPrices(prodPrices.map(p => p.id!));
      await this.resolveBundlePrices(prices);
      if (prices.some(price => price?.priceType == 'custom')) {
        this.checkCustom = true;
      }
    }
    await this.loadUsageMetrics(prices);

    this.deriveCharacteristicsAndCompliance();
    await this.loadLinkedSpecs();

    this.productOff = {
      id: prod.id,
      name: prod.name,
      category: prod.category,
      description: prod.description,
      lastUpdate: prod.lastUpdate,
      attachment: spec.attachment,
      productOfferingPrice: prices,
      productSpecification: prod.productSpecification,
      productOfferingTerm: prod.productOfferingTerm,
      serviceLevelAgreement: prod.serviceLevelAgreement,
      version: prod.version,
      lifecycleStatus: prod.lifecycleStatus,
      isBundle: prod.isBundle,
      bundledProductOffering: prod.bundledProductOffering
    }
    console.log('-------- producto')
    console.log(this.productOff)
    this.cdr.detectChanges();
    this.applyProductOffDerivedState();
    await this.loadBundledProducts();

    if (this.check_logged) {
      const cart = await this.cartService.getShoppingCart();
      const exists = cart.some((item) => item.id === this.productOff?.id);
      this.productAlreadyInCart = exists;
    }

    this.pageLoading = false;
    this.cdr.markForCheck();
  }

  /** Preview mode: render the offer being built in the seller wizard directly, with no
   * route id and no persisted data to fetch — everything comes from previewProductOff. */
  private async applyPreviewOffer(): Promise<void> {
    const offer = this.previewProductOff!;
    this.productOff = offer;
    this.id = offer.id || 'preview';
    this.prodSpec = (offer.productSpecification as ProductSpecification | undefined) || {};
    this.parseProductDetails(this.prodSpec.description);

    await this.getOwner();
    this.deriveCharacteristicsAndCompliance();
    await this.loadLinkedSpecs();
    await this.loadUsageMetrics(offer.productOfferingPrice);
    this.applyProductOffDerivedState();
    await this.loadBundledProducts();

    this.pageLoading = false;
    this.cdr.markForCheck();
  }

  /** Derives prodChars/additionalCerts/complianceProf/selfAtt from this.prodSpec.
   * Shared by the real API-driven load and the preview path. */
  private deriveCharacteristicsAndCompliance(): void {
    this.prodChars = [];
    this.configurableChars = [];
    this.fixedChars = [];
    this.additionalCerts = [];
    this.complianceProf = [];
    this.selfAtt = '';

    if (this.prodSpec.productSpecCharacteristic == undefined) {
      return;
    }

    // Avoid displaying the compliance credential && Avoid showing "- enabled" chars
    this.prodChars = this.filterDisplayableCharacteristics(this.prodSpec.productSpecCharacteristic);
    this.configurableChars = this.prodChars.filter((char) => char.configurable !== false);
    this.fixedChars = this.prodChars.filter((char) => char.configurable === false);

    this.additionalCerts = this.prodSpec.productSpecCharacteristic.filter((char) => {
      const cleanedName = char.name!.replace('Compliance:', '').trim();

      return (
        char.name!.startsWith('Compliance:') &&
        !certifications.some(cert => cert.name === cleanedName) && char.name != 'Compliance:SelfAtt'
      );
    });

    const normalizeName = (name?: string): string =>
      name?.replace(/compliance:/i, '').trim() ?? '';

    for (const entry of certifications) {

      // Buscar característica quitando el prefijo "Compliance:"
      const compProf = this.prodSpec.productSpecCharacteristic.find(p => {
        return normalizeName(p.name) === entry.name;
      });

      if (compProf) {
        const cert: ComplianceCert = entry;
        cert.href = compProf.productSpecCharacteristicValue?.at(0)?.value;
        this.complianceProf.push(cert);
      }

      // Eliminar certificaciones del array de características
      const index = this.prodChars.findIndex(item =>
        normalizeName(item.name) === entry.name
      );

      if (index !== -1) {
        this.prodChars.splice(index, 1);
      }
    }

    // Find if there is a self attestation
    const selfAttObj = this.prodSpec.productSpecCharacteristic.find((p => {
      return p.name === `Compliance:SelfAtt`
    }));

    if (selfAttObj) {
      this.selfAtt = selfAttObj.productSpecCharacteristicValue?.at(0)?.value
    }
  }

  /** Parses the hidden <!--dome:details:start-->...<!--dome:details:end--> fragment the
   * create/update-product-spec wizard appends to the description field, populating
   * specOverview (the plain-text part before the fragment) plus the 5 structured sections. */
  private parseProductDetails(raw: string | undefined): void {
    this.howItWorks = '';
    this.keyFeatures = [];
    this.businessBenefits = [];
    this.useCases = [];
    this.faqs = [];
    this.openFaqIdx = null;
    const text = (raw ?? '').toString();
    const startIdx = text.indexOf(this.DETAILS_START);
    if (startIdx === -1) {
      this.specOverview = text;
      return;
    }
    this.specOverview = text.slice(0, startIdx).replace(/\n+$/, '');
    const endIdx = text.indexOf(this.DETAILS_END);
    const inner = text.slice(startIdx + this.DETAILS_START.length, endIdx > -1 ? endIdx : undefined);
    try {
      const doc = new DOMParser().parseFromString(`<div>${inner}</div>`, 'text/html');
      const how = doc.querySelector('[data-dome-section="how-it-works"]');
      if (how) this.howItWorks = how.getAttribute('data-text') || how.querySelector('p')?.textContent || '';
      this.keyFeatures = this.parseDetailItems(doc, 'key-features', true);
      this.businessBenefits = this.parseDetailItems(doc, 'business-benefits', false);
      this.useCases = this.parseDetailItems(doc, 'use-cases', true);
      this.faqs = this.parseFaqs(doc);
    } catch {
      // Malformed description: keep what was parsed before the failure
    }
  }

  private parseDetailItems(doc: Document, key: string, withIcon: true): { name: string, description: string, icon: string | null }[];
  private parseDetailItems(doc: Document, key: string, withIcon: false): { name: string, description: string }[];
  private parseDetailItems(doc: Document, key: string, withIcon: boolean): { name: string, description: string, icon?: string | null }[] {
    const section = doc.querySelector(`[data-dome-section="${key}"]`);
    if (!section) return [];
    return Array.from(section.querySelectorAll('li')).map((li) => {
      const name = li.getAttribute('data-name') || li.querySelector('strong')?.textContent || '';
      const description = li.getAttribute('data-desc') || '';
      return withIcon ? { name, description, icon: li.getAttribute('data-icon') || null } : { name, description };
    });
  }

  private parseFaqs(doc: Document): { question: string, answer: string }[] {
    const section = doc.querySelector('[data-dome-section="faqs"]');
    if (!section) return [];
    return Array.from(section.querySelectorAll('li')).map((li) => ({
      question: li.getAttribute('data-q') || li.querySelector('strong')?.textContent || '',
      answer: li.getAttribute('data-a') || li.querySelector('p')?.textContent || ''
    })).filter(f => f.question || f.answer);
  }

  toggleFaq(idx: number): void {
    this.openFaqIdx = this.openFaqIdx === idx ? null : idx;
  }

  isFaqOpen(idx: number): boolean {
    return this.openFaqIdx === idx;
  }

  isLongText(str: string | undefined): boolean {
    return (str ?? '').toString().length > 280;
  }

  /** Fetches the full service/resource specs referenced (by id) from this.prodSpec.
   * Shared by the real API-driven load and the preview path. */
  private async loadLinkedSpecs(): Promise<void> {
    this.serviceSpecs = [];
    this.resourceSpecs = [];

    if (this.prodSpec.serviceSpecification != undefined) {
      for (const item of this.prodSpec.serviceSpecification) {
        const serv = await this.api.getServiceSpec(item.id);
        this.serviceSpecs.push(serv);
      }
    }
    if (this.prodSpec.resourceSpecification != undefined) {
      for (const item of this.prodSpec.resourceSpecification) {
        const res = await this.api.getResourceSpec(item.id);
        this.resourceSpecs.push(res);
      }
    }
  }

  /** A bundle price plan (isBundle: true) carries no `price` of its own — it's a
   * wrapper pointing at the real priced component(s) via bundledPopRelationship
   * (confirmed against a live offer: the wrapper has no `price` field at all,
   * only the referenced component does). The Pricing tab read productOfferingPrice
   * as-is and just showed a blank price for these; resolve them in place here so
   * the card can show the real amount. Mirrors what price-plan-drawer's
   * loadBundleChoiceCharacteristics does for the cart flow, simplified to "use the
   * first bundled component's price" since this tab is a read-only summary, not
   * an interactive picker between multiple bundle options. */
  private async resolveBundlePrices(prices: StoredProductOfferingPrice[]): Promise<void> {
    for (const price of prices) {
      if (!price?.isBundle) {
        continue;
      }
      for (const ref of this.asArray(price.bundledPopRelationship)) {
        if (!ref?.id) {
          continue;
        }
        try {
          const component = await this.api.getProductPrice(ref.id);
          if (component?.price?.value != null) {
            price.price = component.price;
            price.priceType = component.priceType;
            price.recurringChargePeriodType = component.recurringChargePeriodType;
            price.recurringChargePeriodLength = component.recurringChargePeriodLength;
            break;
          }
        } catch (error) {
          console.error('Error resolving bundle price component', ref.id, error);
        }
      }
    }
  }

  /** bundledPopRelationship/popRelationship come back as a single object (not an
   * array) when a price plan only has one relationship — seen directly on a live
   * offer despite the generated type saying array. Normalizes either shape. */
  private asArray<T>(value: T | T[] | null | undefined): T[] {
    if (!value) {
      return [];
    }
    return Array.isArray(value) ? value : [value];
  }

  /** Same filtering deriveCharacteristicsAndCompliance applies to the top-level
   * prodChars — pulled out so loadBundledProducts can apply it per bundled item too. */
  private filterDisplayableCharacteristics(chars: ProductSpecificationCharacteristic[] | undefined): ProductSpecificationCharacteristic[] {
    return (chars ?? []).filter((char) =>
      !char.name?.startsWith('Compliance:') && !char.name?.endsWith(' - enabled')
    );
  }

  /** Resolves this.productOff.bundledProductOffering (just {id, href, name} refs)
   * into full bundledProducts entries, one fetch of the offering + its spec per
   * item — same two-hop pattern price-plan-drawer's loadBundleChoiceCharacteristics
   * uses for bundled price plans. No-op for a non-bundle offer. */
  private async loadBundledProducts(): Promise<void> {
    this.bundledProducts = [];
    const refs = this.productOff?.bundledProductOffering;
    if (!refs || refs.length === 0) {
      return;
    }

    for (const ref of refs) {
      try {
        const offering = await this.api.getProductById(ref.id!);
        const spec = offering?.productSpecification?.id
          ? await this.api.getProductSpecification(offering.productSpecification.id)
          : undefined;
        const chars = this.filterDisplayableCharacteristics(spec?.productSpecCharacteristic);

        this.bundledProducts.push({
          id: offering?.id ?? ref.id!,
          name: offering?.name ?? ref.name ?? '',
          version: offering?.version,
          lifecycleStatus: offering?.lifecycleStatus,
          configurableChars: chars.filter((char) => char.configurable !== false),
          fixedChars: chars.filter((char) => char.configurable === false),
        });
      } catch (error) {
        console.error('Error loading bundled product', ref.id, error);
        this.bundledProducts.push({ id: ref.id ?? '', name: ref.name ?? '', unavailable: true, configurableChars: [], fixedChars: [] });
      }
    }
  }

  /** Derives category/price/images/attachments/licenseTerm/compliance level from
   * this.productOff + this.prodSpec (both already assigned). Shared by the real
   * API-driven load and the preview path. */
  private applyProductOffDerivedState(): void {
    this.category = this.productOff?.category?.at(0)?.name ?? 'none';
    this.categories = this.productOff?.category;
    const firstPrice = this.productOff?.productOfferingPrice?.at(0)?.price;
    this.price = firstPrice ? firstPrice.value + ' ' + firstPrice.unit : 'n/a';

    const profile = this.productOff?.attachment?.filter(item => item.name === 'Profile Picture') ?? [];
    if (profile.length == 0) {
      this.images = this.productOff?.attachment?.filter(item => item.attachmentType === 'Picture') ?? [];
      this.attatchments = this.productOff?.attachment?.filter(item => item.attachmentType != 'Picture') ?? [];
    } else {
      this.images = profile;
      this.attatchments = this.productOff?.attachment?.filter(item => item.name != 'Profile Picture') ?? [];
    }

    this.setOfferingTerms(this.productOff?.productOfferingTerm);

    //Hardcoding compliance lever for the moment
    this.complianceLevel = this.api.getComplianceLevel(this.prodSpec);
    this.complianceDescription = this.getComplianceDescription();
  }

  async loadUsageMetrics(prices: StoredProductOfferingPrice[] | undefined): Promise<void> {
    if (!prices || prices.length === 0) {
      this.usageMetrics = [];
      return;
    }

    const metricsMap = new Map<string, UsageMetricCard>();
    const usageSpecCache = new Map<string, UsageSpecification | null>();

    // Bulk-fetch every linked component price (bundledPopRelationship) across all
    // plans in a single request, instead of one HTTP call per component.
    const linkedIds = Array.from(new Set(
      prices.flatMap(price =>
        (Array.isArray(price?.bundledPopRelationship) ? price.bundledPopRelationship : [])
          .map((rel) => rel?.id)
          .filter((id): id is string => id != null)
      )
    ));
    let linkedPrices: StoredProductOfferingPrice[] = [];
    if (linkedIds.length > 0) {
      try {
        linkedPrices = await this.api.getProductPrices(linkedIds);
      } catch (error) {
        console.error('Error loading linked product offering prices', error);
      }
    }
    const linkedById = new Map<string | undefined, StoredProductOfferingPrice>(linkedPrices.map((p) => [p.id, p]));

    for (const price of prices) {
      await this.collectUsageMetricsFromPrice(price, metricsMap, usageSpecCache, linkedById);
    }

    this.usageMetrics = Array.from(metricsMap.values());
  }

  private async collectUsageMetricsFromPrice(
    price: StoredProductOfferingPrice | undefined,
    metricsMap: Map<string, UsageMetricCard>,
    usageSpecCache: Map<string, UsageSpecification | null>,
    linkedById: Map<string | undefined, StoredProductOfferingPrice>
  ): Promise<void> {
    if (!price) {
      return;
    }

    const bundledRelationships = Array.isArray(price.bundledPopRelationship) ? price.bundledPopRelationship : [];
    if (bundledRelationships.length > 0) {
      for (const relationship of bundledRelationships) {
        if (!relationship?.id) {
          continue;
        }
        // Already fetched in bulk by loadUsageMetrics.
        const linkedPrice = linkedById.get(relationship.id);
        if (linkedPrice) {
          await this.addMetricFromPrice(linkedPrice, metricsMap, usageSpecCache);
        }
      }
      return;
    }

    await this.addMetricFromPrice(price, metricsMap, usageSpecCache);
  }

  private async addMetricFromPrice(
    price: StoredProductOfferingPrice | undefined,
    metricsMap: Map<string, UsageMetricCard>,
    usageSpecCache: Map<string, UsageSpecification | null>
  ): Promise<void> {
    const usageSpecId = price?.usageSpecId;
    const metricName = this.getMetricName(price?.unitOfMeasure);

    if (!usageSpecId || !metricName) {
      return;
    }

    const metricKey = `${usageSpecId}:${metricName}`;
    if (metricsMap.has(metricKey)) {
      return;
    }

    let usageSpec = usageSpecCache.get(usageSpecId);
    if (usageSpec === undefined) {
      try {
        usageSpec = await this.usageService.getUsageSpec(usageSpecId);
      } catch {
        usageSpec = null;
      }
      usageSpecCache.set(usageSpecId, usageSpec);
    }

    metricsMap.set(metricKey, {
      id: metricKey,
      usageSpecId,
      name: metricName,
      description: usageSpec?.description || price?.description || 'No description available.',
    });
  }

  private getMetricName(unitOfMeasure: string | { units?: unknown } | null | undefined): string {
    if (!unitOfMeasure) {
      return '';
    }
    if (typeof unitOfMeasure === 'string') {
      return unitOfMeasure;
    }
    if (typeof unitOfMeasure?.units === 'string') {
      return unitOfMeasure.units;
    }
    return '';
  }

  toggleQuoteModal() {
    //Show quote modal
    this.showQuoteModal = true;
  }

  getComplianceDescription(): string {
    switch (this.complianceLevel) {
      case 'NL':
        return 'PRODUCT_DETAILS._compliance_no_level_desc';
      case 'BL':
        return 'PRODUCT_DETAILS._compliance_baseline_desc';
      case 'P':
        return 'PRODUCT_DETAILS._compliance_professional_desc';
      case 'PP':
        return 'PRODUCT_DETAILS._compliance_professional_plus_desc';
      default:
        return '';
    }
  }

  isVerified(char: { verified?: unknown }) {
    return char.verified == true
  }

  isCustom() {
    return this.checkCustom;
  }

  ngAfterViewChecked() {
    // Wait for content to render before measuring
    if (this.termsTextRef && !this.showReadMoreButton) {
      setTimeout(() => this.checkOverflow(), 0); // Schedule after render
    }
    if (this.descriptionTextRef && !this.showDescriptionReadMore) {
      setTimeout(() => this.checkDescriptionOverflow(), 0);
    }
    // Trigger change detection after the view has been initialized
    //this.setImageHeight();
  }

  checkOverflow() {
    const el = this.termsTextRef?.nativeElement;
    if (el) {
      const hasOverflow = el.scrollHeight > el.clientHeight;
      if (hasOverflow !== this.showReadMoreButton) {
        this.showReadMoreButton = hasOverflow;
        this.cdr.markForCheck();
      }
    }
  }

  checkDescriptionOverflow() {
    const el = this.descriptionTextRef?.nativeElement;
    if (el) {
      const hasOverflow = el.scrollHeight > el.clientHeight + 1;
      if (hasOverflow !== this.showDescriptionReadMore) {
        this.showDescriptionReadMore = hasOverflow;
        this.cdr.markForCheck();
      }
    }
  }

  openDescriptionModal() {
    this.showDescriptionModal = true;
    document.body.style.overflow = 'hidden';
  }

  closeDescriptionModal() {
    this.showDescriptionModal = false;
    document.body.style.overflow = '';
  }

  setImageHeight() {
    this.textDivHeight = this.textDiv.nativeElement.offsetHeight;
  }

  toggleCartSelection() {
    console.log('Add to cart...')
    if (this.productOff?.productOfferingPrice != undefined) {
      if (this.productOff?.productOfferingPrice.length > 1) {
        this.check_prices = true;
        this.selected_price = this.productOff?.productOfferingPrice[this.productOff?.productOfferingPrice.length - 1]
      } else {
        this.selected_price = this.productOff?.productOfferingPrice[0]
      }

    }

    if (this.productOff?.productOfferingTerm != undefined) {
      this.setOfferingTerms(this.productOff.productOfferingTerm);
      // A license text OR an uploaded T&C file both require the buyer to accept
      // before checking out — not just inline license text.
      this.check_terms = !!this.licenseTerm || this.termsFileAttachments.length > 0;
    }

    if (this.prodSpec.productSpecCharacteristic != undefined) {
      for (const entry of this.prodSpec.productSpecCharacteristic) {
        const charvalue = entry.productSpecCharacteristicValue;
        if (charvalue != undefined) {
          if (charvalue?.length > 1) {
            this.check_char = true;
          }
          for (const item of charvalue) {
            if (item?.isDefault == true) {
              this.selected_chars.push(
                {
                  "characteristic": entry,
                  "value": item
                });
            }
          }
        }
      }
      console.log(this.selected_chars)
    }

    if (this.check_prices == false && this.check_char == false && this.check_terms == false) {
      this.addProductToCart(this.productOff, false);
    } else {
      this.cartSelection = true;
    }
    this.cdr.markForCheck();
  }

  /*async addProductToCart(productOff:Product| undefined,options:boolean){
    //this.localStorage.addCartItem(productOff as Product);
    if(options==true){
      console.log('termschecked:')
      console.log(this.selected_terms)
      if(productOff!= undefined && productOff?.productOfferingPrice != undefined){
        let prodOptions = {
          "id": productOff?.id,
          "name": productOff?.name,
          "image": this.getProductImage(),
          "href": productOff.href,
          "options": {
            "characteristics": this.selected_chars,
            "pricing": this.selected_price
          },
          "termsAccepted": this.selected_terms
        }
        this.lastAddedProd=prodOptions;
      await this.cartService.addItemShoppingCart(prodOptions).subscribe({
        next: data => {
            console.log(data)
            console.log('Update successful');
            //TOGGLE TOAST
            this.toastVisibility=true;

            this.cdr.detectChanges();
            //document.getElementById("progress-bar")?.classList.toggle("hover:w-100");
            let element = document.getElementById("progress-bar")
            let parent = document.getElementById("toast-add-cart")
            if (element != null && parent != null) {
              element.style.width = '0%'
              element.offsetWidth
              element.style.width = '100%'
              setTimeout(() => {
                this.toastVisibility=false
              }, 3500);
            }
        },
        error: error => {
            console.error('There was an error while updating!', error);
            if(error.error.error){
              console.log(error)
              this.errorMessage='Error: '+error.error.error;
            } else {
              this.errorMessage='There was an error while adding item to the cart!';
            }
            this.showError=true;
            setTimeout(() => {
              this.showError = false;
            }, 3000);
        }
      });
    }
    } else {
      if(productOff!= undefined && productOff?.productOfferingPrice != undefined){
        let prodOptions = {
          "id": productOff?.id,
          "name": productOff?.name,
          "image": this.getProductImage(),
          "href": productOff.href,
          "options": {
            "characteristics": this.selected_chars,
            "pricing": this.selected_price
          },
          "termsAccepted": true
        }
        this.lastAddedProd=prodOptions;
      await this.cartService.addItemShoppingCart(prodOptions).subscribe({
        next: data => {
            console.log(data)
            console.log('Update successful');
            //TOGGLE TOAST
            this.toastVisibility=true;

            this.cdr.detectChanges();
            //document.getElementById("progress-bar")?.classList.toggle("hover:w-100");
            let element = document.getElementById("progress-bar")
            let parent = document.getElementById("toast-add-cart")
            if (element != null && parent != null) {
              element.style.width = '0%'
              element.offsetWidth
              element.style.width = '100%'
              setTimeout(() => {
                this.toastVisibility=false
              }, 3500);
            }
        },
        error: error => {
            console.error('There was an error while updating!', error);
            this.errorMessage='There was an error while adding item to the cart!';
            this.showError=true;
            setTimeout(() => {
              this.showError = false;
            }, 3000);
        }
      });
    }
    }
    if(productOff!== undefined){
      this.eventMessage.emitAddedCartItem(productOff as cartProduct);
    }

    if(this.cartSelection==true){
      this.cartSelection=false;
      this.check_char=false;
      this.check_terms=false;
      this.check_prices=false;
      this.selected_chars=[];
      this.selected_price={};
      this.selected_terms=false;
      this.cdr.detectChanges();
    }
    this.cdr.detectChanges();
  } */


  async addProductToCart(productOff: Product | undefined, options: boolean) {
    if (!productOff || !productOff.productOfferingPrice) return;

    const prodOptions = this.createProdOptions(productOff, options);
    this.lastAddedProd = prodOptions;

    try {
      // Añadir el producto al carrito
      await this.cartService.addItemShoppingCart(prodOptions);
      console.log('Update successful');
      this.showToast();

      // Emitir evento de producto añadido
      this.eventMessage.emitAddedCartItem(productOff as cartProduct);
    } catch (error) {
      this.handleError(error, 'There was an error while adding item to the cart!');
    }
    this.cdr.markForCheck();

    // Restablecer selecciones si es necesario
    if (this.cartSelection) {
      this.resetSelections();
    }
  }

  private createProdOptions(productOff: Product, options: boolean) {
    return {
      id: productOff.id,
      name: productOff.name,
      image: this.getProductImage(),
      href: productOff.href,
      options: {
        characteristics: this.selected_chars,
        pricing: this.selected_price,
      },
      termsAccepted: options ? this.selected_terms : true,
    };
  }

  private showToast() {
    this.toastVisibility = true;
    this.cdr.detectChanges();

    const element = document.getElementById('progress-bar');
    const parent = document.getElementById('toast-add-cart');
    if (element && parent) {
      element.style.width = '0%'; // Reset width
      void element.offsetWidth; // Trigger reflow
      element.style.width = '100%'; // Fill progress bar
      setTimeout(() => {
        this.toastVisibility = false; // Hide the toast after 3.5 seconds
        this.cdr.markForCheck();
      }, 3500);
    }
  }

  private handleError(error: unknown, defaultMessage: string) {
    console.error(defaultMessage, error);
    const errorText = (error as { error?: { error?: string } } | undefined)?.error?.error;
    this.errorMessage = errorText ? `Error: ${errorText}` : defaultMessage;
    this.showError = true;
    this.cdr.markForCheck();
    setTimeout(() => {
      this.showError = false;
      this.cdr.markForCheck();
    }, 3000);
  }

  private resetSelections() {
    this.cartSelection = false;
    this.check_char = false;
    this.check_terms = false;
    this.check_prices = false;
    this.selected_chars = [];
    this.selected_price = {};
    this.selected_terms = false;
    this.cdr.markForCheck();
  }


  async deleteProduct(product: Product | undefined) {
    if (product !== undefined) {
      //this.localStorage.removeCartItem(product);
      await this.cartService.removeItemShoppingCart(product.id);
      console.log('removed');
      this.eventMessage.emitRemovedCartItem(product as Product);
    }
    this.toastVisibility = false;
    this.cdr.markForCheck();
  }

  hideCartSelection() {
    this.cartSelection = false;
    this.check_char = false;
    this.check_terms = false;
    this.check_prices = false;
    this.selected_chars = [];
    this.selected_price = {};
    this.selected_terms = false;
    this.cdr.markForCheck();
  }

  goTo(path: string) {
    this.router.navigate([path]);
  }

  back() {
    this.location.back();
  }

  getProductImage() {
    return this.images.length > 0 ? this.images?.at(0)?.url : 'https://placehold.co/600x400/svg';
  }

  selectedImageIndex = 0;

  /** The gallery's hero image — the selected thumbnail when there's more than one
   * picture, otherwise the same single image getProductImage() returns. Kept
   * separate from getProductImage() since that one is also used to snapshot the
   * offer's cover image into the cart payload, which should stay the first/profile
   * picture regardless of what the buyer is currently browsing in the gallery. */
  getSelectedImage() {
    return this.images.length > 0
      ? (this.images.at(this.selectedImageIndex) ?? this.images.at(0))?.url
      : 'https://placehold.co/600x400/svg';
  }

  selectImage(index: number) {
    this.selectedImageIndex = index;
  }

  removeClass(elem: HTMLElement, cls: string) {
    const str = " " + elem.className + " ";
    elem.className = str.replace(" " + cls + " ", " ").replace(/^\s+|\s+$/g, "");
  }

  addClass(elem: HTMLElement, cls: string) {
    elem.className += (" " + cls);
  }

  goToDetails() {
    this.activeTab = 'overview';
  }

  goToChars() {
    this.activeTab = 'features';
  }

  goToAttach() {
    this.activeTab = 'overview';
  }

  goToAgreements() {
    this.activeTab = 'compliance';
  }

  goToRelationships() {
    this.activeTab = 'overview';
  }

  setActiveTab(tab: string): void {
    this.activeTab = tab;
  }

  toggleTermsReadMore() {
    this.showTermsMore = !this.showTermsMore;
  }

  /** The API a service specification defines, when it is one. */
  apiOf(service: ServiceSpecification): ApiDefinition | null {
    return isApiSpec(service) ? readApiDefinition(service) : null;
  }

  /** What the product sells that is read at an address (a dataset or an API), with the label to show. */
  get soldAddress(): { label: string; url: string; format?: string; openApiUrl?: string } | null {
    const access = soldAccessOf(this.serviceSpecs, this.resourceSpecs);
    return access ? { label: access.kind === 'api' ? 'PRODUCT_DETAILS._api_address' : 'PRODUCT_DETAILS._dataset_address', url: access.url, format: access.format ? datasetFormatLabel(access.format) : undefined, openApiUrl: access.openApiUrl } : null;
  }

  async copyDatasetAddress(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.notificationService.showSuccess('PRODUCT_DETAILS._dataset_address_copied');
    } catch {
      this.notificationService.showError('PRODUCT_DETAILS._dataset_address_copy_error');
    }
  }

  goToLink(url: unknown) {
    window.open(url as string, "_blank");
  }

  private setOfferingTerms(terms: ProductOffering['productOfferingTerm']): void {
    this.licenseTerm = licenseTermOf(terms);
    this.termsFileAttachments = termsFilesOf(terms);
    this.showTermsMore = false;
    this.showReadMoreButton = false;
  }

  /** Awaited from ngOnInit/applyPreviewOffer so it's covered by pageLoading like
   * every other fetch — no more standalone loading flag needed for it. */
  async getOwner(): Promise<void> {
    const sellerParty = this.prodSpec?.relatedParty?.find(
      (party) => party.role == environment.SELLER_ROLE && party.id?.includes('organization')
    );
    if (!sellerParty) {
      return;
    }

    this.orgInfo = await this.accService.getOrgInfo(sellerParty.id);
    this.cdr.markForCheck();
    if (!this.isPreviewMode) this.loadMoreFromProvider(sellerParty.id);
  }

  /** Other public offers by the same provider, for the "discover more" carousel. Not awaited:
   * it isn't needed to show the offer itself. */
  private async loadMoreFromProvider(partyId: string): Promise<void> {
    const offerId = this.id;
    try {
      const page = await this.api.getOfferingsPaged({ limit: 10, offset: 0, partyId, visibility: 'public' });
      const others = page.items.filter((offer) => offer?.id !== offerId).slice(0, 9);
      const enriched = others.length > 0 ? await this.api.getProductsDetails(others) : [];
      if (this.id !== offerId) return; // navigated to another offer meanwhile
      this.updateMoreVisibleItems();
      this.moreOfferings = enriched;
      this.cdr.markForCheck();
    } catch (error) {
      console.error('Could not load more offers from this provider', error);
    }
  }

  @HostListener('window:resize')
  updateMoreVisibleItems(): void {
    const width = window.innerWidth;
    this.moreVisibleItems = width < 768 ? 1 : width < 1024 ? 2 : 3;
    this.cdr.markForCheck();
  }

  goToOrgDetails(id: string) {
    //document.querySelector("body > div[modal-backdrop]")?.remove()
    this.router.navigate(['/org-details', id]);
  }

  isDrawerOpen = false;
  openDrawer(): void {
    this.isDrawerOpen = true;
  }

  closeDrawer(): void {
    this.isDrawerOpen = false;
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

  getCharacteristicValueLabel(valueSpec: CharacteristicValueSpecification | undefined): string {
    const valueLabel = this.formatCharacteristicScalar(valueSpec?.value);
    const unitLabel = this.getUnitLabel(valueSpec?.unitOfMeasure);

    return unitLabel ? `${valueLabel} (${unitLabel})` : valueLabel;
  }

  getCharacteristicValuePreview(valueSpec: CharacteristicValueSpecification | undefined): string {
    return this.truncateCharacteristicLabel(this.getCharacteristicValueLabel(valueSpec));
  }

  getCharacteristicRangeLabel(valueSpec: CharacteristicValueSpecification | undefined): string {
    const fromLabel = this.formatCharacteristicScalar(valueSpec?.valueFrom);
    const toLabel = this.formatCharacteristicScalar(valueSpec?.valueTo);
    const unitLabel = this.getUnitLabel(valueSpec?.unitOfMeasure);
    const rangeLabel = `${fromLabel} - ${toLabel}`;

    return unitLabel ? `${rangeLabel} (${unitLabel})` : rangeLabel;
  }

  getCharacteristicRangePreview(valueSpec: CharacteristicValueSpecification | undefined): string {
    return this.truncateCharacteristicLabel(this.getCharacteristicRangeLabel(valueSpec));
  }

  /** Picks the scalar-value or range preview/title depending on the value spec's
   * shape, so the template doesn't need to branch on it just to style the
   * default-value badge differently from the rest. */
  getCharacteristicValueDisplay(valueSpec: CharacteristicValueSpecification | undefined): string {
    return valueSpec?.value !== undefined && valueSpec?.value !== null
      ? this.getCharacteristicValuePreview(valueSpec)
      : this.getCharacteristicRangePreview(valueSpec);
  }

  getCharacteristicValueTitle(valueSpec: CharacteristicValueSpecification | undefined): string {
    return valueSpec?.value !== undefined && valueSpec?.value !== null
      ? this.getCharacteristicValueLabel(valueSpec)
      : this.getCharacteristicRangeLabel(valueSpec);
  }

  /** A price plan's own prodSpecCharValueUse — the fixed characteristics that come
   * with picking THIS plan specifically (e.g. "Storage: 200GB" on the plan that
   * includes more storage), fetched already but never shown on this page before.
   * Same shape price-plan-drawer reads as the plan's "profile". */
  getIncludedCharacteristics(price: ProductOfferingPrice | undefined): { name: string | undefined; value: string }[] {
    return (price?.prodSpecCharValueUse ?? []).map((charUse) => ({
      name: charUse.name,
      value: this.getCharacteristicValueDisplay(charUse.productSpecCharacteristicValue?.[0]),
    }));
  }


  isOptionalCharacteristic(characteristic: { name?: string } | undefined): boolean {
    const baseName = (characteristic?.name ?? '').toString().trim();
    if (!baseName || !this.prodSpec?.productSpecCharacteristic) {
      return false;
    }

    const expectedOptionalName = `${baseName} - enabled`.toLowerCase();
    return this.prodSpec.productSpecCharacteristic.some((char) =>
      (char?.name ?? '').toString().trim().toLowerCase() === expectedOptionalName
    );
  }

  isBooleanCharacteristic(characteristic: ProductSpecificationCharacteristic | undefined): boolean {
    const values = characteristic?.productSpecCharacteristicValue;
    if (!Array.isArray(values) || values.length === 0) {
      return false;
    }

    return values.every((valueSpec) => typeof valueSpec?.value === 'boolean');
  }

  getBooleanDefaultValue(characteristic: ProductSpecificationCharacteristic | undefined): boolean {
    const values = characteristic?.productSpecCharacteristicValue;
    if (!Array.isArray(values) || values.length === 0) {
      return false;
    }

    const defaultValueSpec = values.find((valueSpec) => valueSpec?.isDefault === true) ?? values[0];
    return defaultValueSpec?.value === true;
  }

  private formatCharacteristicScalar(value: unknown): string {
    if (value === undefined || value === null) {
      return '';
    }

    if (typeof value === 'object') {
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }

    return String(value);
  }

  private getUnitLabel(unitOfMeasure: string | { units?: unknown } | null | undefined): string {
    if (!unitOfMeasure) {
      return '';
    }

    if (typeof unitOfMeasure === 'string') {
      return unitOfMeasure;
    }

    if (typeof unitOfMeasure?.units === 'string') {
      return unitOfMeasure.units;
    }

    return '';
  }

  private truncateCharacteristicLabel(label: string, maxLength = 120): string {
    if (!label) {
      return '';
    }

    return label.length > maxLength ? `${label.slice(0, maxLength)}...` : label;
  }

  normalizeName(name?: string): string {
    return name?.replace(/compliance:/i, '').trim() ?? '';
  }

}
