import { Component, Input, OnInit, ChangeDetectorRef, HostListener, ElementRef, ViewChild, AfterViewInit, OnDestroy, ChangeDetectionStrategy, inject } from '@angular/core';
import type { AttachmentRefOrValue, ProductOffering, ProductOfferingPrice, ProductSpecification } from 'src/app/models/tmf/product-catalog';
import type { Organization } from 'src/app/models/tmf/party-catalog';
import type { CharacteristicChange } from '../characteristic/characteristic.component';
import { faAtom, faClose, faEllipsis } from "@fortawesome/pro-solid-svg-icons";
type Product = ProductOffering;
import {LocalStorageService} from "../../services/local-storage.service";
import {EventMessageService} from "../../services/event-message.service";
import { ApiServiceService } from 'src/app/services/product-service.service';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { Modal } from 'flowbite';
import { Router } from '@angular/router';
import { PriceServiceService } from 'src/app/services/price-service.service';
import { initFlowbite } from 'flowbite';
import { cartProduct,productSpecCharacteristicValueCart } from '../../models/interfaces';
import { ShoppingCartServiceService } from 'src/app/services/shopping-cart-service.service';
import { certifications } from 'src/app/models/certification-standards.const';
import { environment } from 'src/environments/environment';
import {ThemeConfig} from "../../themes";
import {Subscription} from "rxjs";
import {ThemeService} from "../../services/theme.service";
import { NotificationService } from '../../services/notification.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { getShortOfferDescription, getVisibleOfferDescription } from './offer-card-text.util';
import { NgClass, DecimalPipe } from '@angular/common';
import { PricePlanDrawerComponent } from '../price-plan-drawer/price-plan-drawer.component';
import { ButtonComponent } from '../button/button.component';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { BadgeComponent } from '../badge/badge.component';
import { MarkdownComponent } from 'ngx-markdown';
import { CartCardComponent } from '../cart-card/cart-card.component';
import { QuoteRequestModalComponent } from '../quote-request-modal/quote-request-modal.component';
import { TranslatePipe } from '@ngx-translate/core';
import { LocaleDatePipe } from '../pipes/locale-date.pipe';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
@Component({
    selector: 'bae-off-card',
    templateUrl: './card.component.html',
    styleUrl: './card.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ActivateDirective, NgClass, PricePlanDrawerComponent, ButtonComponent, FaIconComponent, BadgeComponent, MarkdownComponent, CartCardComponent, QuoteRequestModalComponent, DecimalPipe, TranslatePipe, LocaleDatePipe]
})
export class CardComponent implements OnInit, OnDestroy, AfterViewInit {
  private cdr = inject(ChangeDetectorRef);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private api = inject(ApiServiceService);
  private priceService = inject(PriceServiceService);
  private cartService = inject(ShoppingCartServiceService);
  private accService = inject(AccountServiceService);
  private themeService = inject(ThemeService);
  private router = inject(Router);
  private notificationService = inject(NotificationService);


  @Input() productOff: Product | undefined;
  @Input() prodSpecInput: ProductSpecification | undefined;
  @Input() cardId: number;
  @Input() viewMode: 'grid' | 'list' = 'grid';

  providerThemeName = environment.providerThemeName;
  quotesEnabled = environment.QUOTES_ENABLED;
  category = 'none';
  categories: ProductOffering['category']  = [];
  categoriesMore: ProductOffering['category']  = [];
  price = {price:0,priceType:'X'};
  images: AttachmentRefOrValue[]  = [];
  bgColor = '';
  detailsModalVisibility = false;
  targetModal: HTMLElement | null;
  modal: Modal;
  prodSpec:ProductSpecification = {};
  complianceProf = certifications;
  complianceLevel = 'NL';
  showModal=false;
  cartSelection=false;
  check_prices=false;
  selected_price: ProductOfferingPrice | undefined;
  check_char=false;
  check_terms=false;
  selected_terms=false;
  selected_chars:productSpecCharacteristicValueCart[]=[];
  formattedPrices: unknown[]=[];
  @ViewChild('myProdImage') myProdImage!: ElementRef<HTMLImageElement>;
  @ViewChild('descWrapper') descWrapper?: ElementRef<HTMLElement>;
  @ViewChild('descWrapperList') descWrapperList?: ElementRef<HTMLElement>;
  descLineClamp = 2;
  descLineClampList = 2;
  private descResizeObserver?: ResizeObserver;
  check_logged=false;
  protected readonly faAtom = faAtom;
  protected readonly faClose = faClose;
  protected readonly faEllipsis = faEllipsis;
  PURCHASE_ENABLED: boolean = environment.PURCHASE_ENABLED;
  checkMoreCats=false;
  closeCats=false;
  loadMoreCats=false;

  orgInfo: Organization | undefined = undefined;

  selectedPricePlanId: string | null = null;
  selectedPricePlan: ProductOfferingPrice | null = null;

  currentTheme: ThemeConfig | null = null;
  private themeSubscription: Subscription = new Subscription();
  private destroy$ = new Subject<void>();


  productAlreadyInCart=false;
  showQuoteModal=false;
  customerId='';
  isCustomPrice = false;
  /** What `formatCheapestPricePlan` answers: the cheapest plan's price, or a `text` telling the card what to show instead. */
  cheapestPrice: { priceType?: string; price?: number; unit?: string; text?: string } | null = null;

  constructor() {
      this.targetModal = document.getElementById('details-modal');
      this.modal = new Modal(this.targetModal);

      this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if(ev.type === 'CloseCartCard') {
          // Note: the success/error toast for this flow is fired by cart-card's own
          // addProductToCart(), which is what emits this event - don't double-toast here.
          this.hideCartSelection();
          this.cdr.detectChanges();
        }
        if(ev.type === 'CloseQuoteRequest'){
          this.showQuoteModal=false;
          this.cdr.detectChanges();
        } else if (ev.type == 'RemovedCartItem'){
          this.cartService.getShoppingCart().then(data => {
            const exists = data.some((item) => item.id === this.productOff?.id);
            if (exists) {
              this.productAlreadyInCart=true;
            } else {
              this.productAlreadyInCart=false;
            }
           this.cdr.markForCheck();
          })
        } else if (ev.type == 'AddedCartItem'){
          this.cartService.getShoppingCart().then(data => {
            const exists = data.some((item) => item.id === this.productOff?.id);
            if (exists) {
              this.productAlreadyInCart=true;
            } else {
              this.productAlreadyInCart=false;
            }
           this.cdr.markForCheck();
          })
        }
      })
    }

  @HostListener('document:click')
  onClick() {
    if(this.showModal==true){
      this.showModal=false;
      if(this.productOff?.category)
      if(this.productOff?.category.length>5){
        this.loadMoreCats=false;
        this.checkMoreCats=true;
        this.closeCats=false;
      }
      this.cdr.detectChanges();
    }
    this.showQuoteModal=false;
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
  }

  ngOnDestroy(): void {
    if (this.themeSubscription) {
      this.themeSubscription.unsubscribe();
    }
    this.descResizeObserver?.disconnect();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupDescriptionClamp(): void {
    if (typeof ResizeObserver === 'undefined') return;
    const target = this.descWrapper?.nativeElement ?? this.descWrapperList?.nativeElement;
    if (!target) return;
    const lineHeightPx = 24;
    this.descResizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const h = entry.contentRect.height;
        const lines = Math.max(1, Math.floor(h / lineHeightPx));
        if (this.viewMode === 'grid' && lines !== this.descLineClamp) {
          this.descLineClamp = lines;
          this.cdr.detectChanges();
        } else if (this.viewMode === 'list' && lines !== this.descLineClampList) {
          this.descLineClampList = lines;
          this.cdr.detectChanges();
        }
      }
    });
    this.descResizeObserver.observe(target);
  }

  async ngOnInit() {
    this.themeSubscription = this.themeService.currentTheme$.subscribe(theme => {
      this.currentTheme = theme;
      this.cdr.markForCheck();
    });
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      this.check_logged=true;
      if(aux.logged_as==aux.id){
        this.customerId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element) => element.id == aux.logged_as)!
        this.customerId = loggedOrg.partyId
      }
      this.cdr.detectChanges();
      const cart = await this.cartService.getShoppingCart();
      const exists = cart.some((item) => item.id === this.productOff?.id);
      this.productAlreadyInCart=exists;
      this.cdr.detectChanges();
    } else {
      this.check_logged=false;
      this.cdr.detectChanges();
    }

    this.category = this.productOff?.category?.at(0)?.name ?? 'none';
    if(this.productOff?.category!=undefined&&this.productOff?.category.length>5){
      this.categories = this.productOff?.category.slice(0, 4);
      this.categoriesMore = this.productOff?.category.slice(4);
      this.checkMoreCats=true;
    } else {
      this.categories = this.productOff?.category;
      this.checkMoreCats=false;
    }

    const profile = this.productOff?.attachment?.filter(item => item.name === 'Profile Picture') ?? [];
    if(profile.length==0){
      this.images = this.productOff?.attachment?.filter(item => item.attachmentType === 'Picture') ?? [];
    } else {
      this.images = profile;
    }
    this.prodSpec = this.productOff?.productSpecification ?? {};
    this.getOwner();
    if(this.prodSpec.productSpecCharacteristic != undefined) {
      this.complianceLevel = this.api.getComplianceLevel(this.prodSpec);
    }

    this.isCustomPrice = await this.priceService.isCustomOffering(this.productOff)
    this.cheapestPrice = await this.priceService.formatCheapestPricePlan(this.productOff);

    this.prepareOffData();

    this.cdr.detectChanges();
  }

  isCustom(): boolean {
    return this.isCustomPrice;
  }

  getProductImage() {
    return this.images.length > 0 ? this.images?.at(0)?.url : 'https://placehold.co/600x400/svg';
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

  getShortDescription(): string {
    return getShortOfferDescription(this.productOff?.description);
  }

  getVisibleDescription(): string {
    return getVisibleOfferDescription(this.productOff?.description);
  }
  

  loadMoreCategories(){
    this.loadMoreCats=!this.loadMoreCats;
    this.checkMoreCats=false;
    this.closeCats=true;
  }

  closeCategories(){
    this.closeCats=false;
    this.checkMoreCats=true;
    if(this.productOff?.category)
    this.categories = this.productOff?.category.slice(0, 4);
    this.loadMoreCats=!this.loadMoreCats;
  }

  ngAfterViewInit() {
    initFlowbite();
    this.setupDescriptionClamp();
    /*const fac = new FastAverageColor();
    fac.getColorAsync(this.myProdImage.nativeElement)
      .then(color => {
        this.bgColor = color.rgba;
      })
      .catch(e => {
        console.error(e);
      });*/
  }

  async addProductToCart(productOff: Product | undefined, options: boolean) {
    if (!productOff || !productOff.productOfferingPrice) return;

    const prodOptions = this.createProdOptions(productOff, options);

    try {
      // Añadir producto al carrito
      await this.cartService.addItemShoppingCart(prodOptions);
      console.log('Update successful');

      this.notificationService.showSuccess('CARD._added_card');

      // Emitir evento de producto añadido
      this.eventMessage.emitAddedCartItem(productOff as cartProduct);
    } catch (error: unknown) {
      console.error('There was an error while adding item to the cart!', error);
      const err = error as { error?: { error?: string; message?: string }; message?: string } | undefined;
      const detail = err?.error?.error || err?.error?.message || err?.message;
      this.notificationService.showError('CARD._add_cart_error', detail ? { details: detail } : undefined);
    }

    // Restablecer selecciones si es necesario
    if (this.cartSelection) {
      this.resetSelections();
    }

    this.cdr.detectChanges();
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

  private resetSelections() {
    this.cartSelection = false;
    this.check_char = false;
    this.check_terms = false;
    this.check_prices = false;
    this.selected_chars = [];
    this.selected_price = {};
    this.selected_terms = false;
    this.cdr.detectChanges();
  }


async deleteProduct(product: Product | undefined){
    if(product !== undefined) {
      try {
        //this.localStorage.removeCartItem(product);
        await this.cartService.removeItemShoppingCart(product.id);
        console.log('removed');
        this.eventMessage.emitRemovedCartItem(product as Product);
        this.notificationService.showSuccess('SHOPPING_CART._remove_item_success');
      } catch (error: unknown) {
        console.error('There was an error while removing the item from the cart!', error);
        const err = error as { error?: { error?: string; message?: string }; message?: string } | undefined;
      const detail = err?.error?.error || err?.error?.message || err?.message;
        this.notificationService.showError('SHOPPING_CART._remove_item_error', detail ? { details: detail } : undefined);
      }
    }
  }

  toggleDetailsModal(){
    this.showModal=true;
    this.cdr.detectChanges();
    /*initFlowbite();
    this.targetModal = document.getElementById('details-modal');
    this.modal = new Modal(this.targetModal);
    this.cdr.detectChanges();
    this.modal.toggle();
    this.cdr.detectChanges();
    initFlowbite();*/
  }

  toggleCartSelection(){
    console.log('Add to cart...')
    if (this.productOff?.productOfferingPrice != undefined){
      if(this.productOff?.productOfferingPrice.length > 1){
        this.check_prices=true;
        this.selected_price=this.productOff?.productOfferingPrice[this.productOff?.productOfferingPrice.length-1]
      } else {
        this.selected_price=this.productOff?.productOfferingPrice[0]
      }
    }

    if(this.productOff?.productOfferingTerm != undefined){
      const licenseTerm = this.productOff.productOfferingTerm.find(
        element => element.name === 'License'
      );
      // A license text OR an uploaded T&C file both require the buyer to accept
      // before checking out — not just inline license text.
      const hasTermsFile = this.productOff.productOfferingTerm.some(
        (term) => String(term?.name || '').toLowerCase() === 'terms-file' && term?.description
      );

      this.check_terms = !!licenseTerm || hasTermsFile;
    }
    //this.prepareOffData();

    if (this.check_prices==false && this.check_char == false && this.check_terms == false){
      this.addProductToCart(this.productOff,false);
    } else {
      this.cartSelection=true;
      this.cdr.detectChanges();
    }
  }

  prepareOffData() {
    if(this.prodSpec.productSpecCharacteristic != undefined){
      for (const current of this.prodSpec.productSpecCharacteristic) {
        const charvalue = current.productSpecCharacteristicValue;
        if(charvalue != undefined){
          if(charvalue?.length>1){
            this.check_char = true;
          }
          for (const entry of charvalue) {
            if(entry?.isDefault == true){
              this.selected_chars.push(
                {
                  "characteristic": current,
                  "value": entry
                });
            }
          }
        }
      }
      console.log('Calculando characteristics...')
      console.log(this.selected_chars)
    }
  }

  hideCartSelection(){
    this.cartSelection=false;
    this.check_char=false;
    this.check_terms=false;
    this.check_prices=false;
    this.formattedPrices=[];
    this.selected_chars=[];
    this.selected_price={};
    this.selected_terms=false;
    this.cdr.detectChanges();
  }

  hideModal() {
    this.showModal=false;
    this.loadMoreCats=false;
    this.checkMoreCats=true;
    this.cdr.detectChanges();
    /*this.targetModal = document.getElementById('details-modal');
    this.modal = new Modal(this.targetModal);
    this.modal.hide();*/
  }

  goToProductDetails(productOff:Product| undefined) {
    document.querySelector("body > div[modal-backdrop]")?.remove()
    this.router.navigate(['/search', productOff?.id]);
  }

  goToOrgDetails(id: string | undefined) {
    document.querySelector("body > div[modal-backdrop]")?.remove()
    this.router.navigate(['/org-details', id]);
  }

  getOwner(){
    const parties = this.prodSpec?.relatedParty;
    if(parties)
    for (const item of parties) {
      if(item.role == environment.SELLER_ROLE){
        if(item.id.includes('organization')){
          this.accService.getOrgInfo(item.id).then(org => {
            this.orgInfo=org;
            this.cdr.markForCheck();
            console.log('orginfo')
            console.log(this.orgInfo)
          })
        }
      }
    }
  }

  onPricePlanSelected(pricePlan: ProductOfferingPrice) {
    console.log(pricePlan.id);
    this.selectedPricePlanId = pricePlan.id!;
    this.selectedPricePlan = pricePlan;
  }

  onValueChange(event: CharacteristicChange): void {
    //this.form.get(event.characteristicId)?.setValue(event.selectedValue);
    console.log('Selected Value:', event);
  }

  isDrawerOpen = false;
  openDrawer(): void {
    if(this.showModal) this.showModal = false;
    this.isDrawerOpen = true;
  }

  closeDrawer(): void {
    this.isDrawerOpen = false;
  }

  toggleQuoteModal(){
    //Hides details modal
    this.showModal=false;
    //Show quote modal
    this.showQuoteModal=true;
  }

  protected readonly JSON = JSON;
}
