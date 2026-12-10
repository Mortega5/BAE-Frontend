import type { ProductOfferingPrice } from 'src/app/models/tmf/product-catalog';
import type { PriceLine } from 'src/app/shared/price-plan-drawer/price-plan-drawer.component';
import type { RelatedParty } from 'src/app/models/product.model';
import type { PaymentConfirmationParams } from 'src/app/services/payment.service';
import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import {firstValueFrom, lastValueFrom} from 'rxjs';
import { TranslatePipe } from "@ngx-translate/core";
import {LocalStorageService} from "../../services/local-storage.service";
import {EventMessageService} from "../../services/event-message.service";
import {NotificationService} from "../../services/notification.service";
import {PriceServiceService} from "../../services/price-service.service";
import {ShoppingCartServiceService} from "../../services/shopping-cart-service.service";
import {ApiServiceService} from "../../services/product-service.service";
import {ActivatedRoute, Router} from "@angular/router";
import { ProductOrdersPaths } from 'src/app/pages/product-orders/product-orders.paths';
import {billingAccountCart, cartProduct, LoginInfo} from "../../models/interfaces";
import { faCartShopping } from "@fortawesome/sharp-solid-svg-icons";
import {environment} from "../../../environments/environment";
import {TYPES} from "../../models/types.const";
import {AccountServiceService} from "../../services/account-service.service";
import { NgClass } from "@angular/common";
import moment from 'moment';
import {ProductOrderService} from "../../services/product-order-service.service";
import {BillingAddressComponent} from "./billing-address/billing-address.component";
import {BillingAccountFormComponent} from "../../shared/billing-account-form/billing-account-form.component";
import { PaymentService } from 'src/app/services/payment.service';
import { v4 as uuidv4 } from 'uuid';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ContentCardComponent } from '../../shared/content-card/content-card.component';
import { ButtonComponent } from '../../shared/button/button.component';
import { FormsModule } from '@angular/forms';
import { LoadingSpinnerComponent } from '../../shared/loading-spinner/loading-spinner.component';
import { ItemCardComponent } from '../../shared/item-card/item-card.component';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { ModalComponent } from '../../shared/modal/modal.component';
import { ConfirmModalComponent } from '../../shared/confirm-modal/confirm-modal.component';
import { ErrorMessageComponent } from '../../shared/error-message/error-message.component';

/** The pricing of a cart item: the plan the buyer picked, or, once the price has been calculated or when it comes from the price-plan drawer, the list of price lines (hence the list members). */
type CartPricing = ProductOfferingPrice & PriceLine[];

/** A cart item as the cart API returns it, with the provider of its offer (`relatedParty`) filled in by `getProviderInfo`. */
interface CheckoutItem extends Omit<cartProduct, 'options'> {
  options: { characteristics?: cartProduct['options']['characteristics']; pricing?: CartPricing };
  relatedParty?: RelatedParty[];
}

/** One line of the total: the prices of the same type, unit and text added up. */
interface TotalPriceLine {
  priceType?: string;
  price?: number;
  unit?: string;
  text?: string;
}

interface OrderItemPayload {
  id?: string;
  action: string;
  productOffering: { id?: string; href?: string };
  itemTotalPrice: { productOfferingPrice: { id?: string; href?: string } }[];
  product: { productCharacteristic?: unknown[] };
}

@Component({
    selector: 'app-checkout',
    templateUrl: './checkout.component.html',
    styleUrl: './checkout.component.css',
    imports: [ContentCardComponent, ButtonComponent, BillingAddressComponent, BillingAccountFormComponent, FormsModule, LoadingSpinnerComponent, ItemCardComponent, NgClass, FaIconComponent, ModalComponent, ConfirmModalComponent, ErrorMessageComponent, TranslatePipe]
})
export class CheckoutComponent implements OnInit, OnDestroy {
  private localStorage = inject(LocalStorageService);
  private account = inject(AccountServiceService);
  private orderService = inject(ProductOrderService);
  private eventMessage = inject(EventMessageService);
  private priceService = inject(PriceServiceService);
  private cartService = inject(ShoppingCartServiceService);
  private paymentService = inject(PaymentService);
  private api = inject(ApiServiceService);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private notificationService = inject(NotificationService);

  protected readonly faCartShopping = faCartShopping;
  public static BASE_URL: string = environment.BASE_URL;
  PURCHASE_ENABLED: boolean = environment.PURCHASE_ENABLED;
  TAX_RATE: number = environment.TAX_RATE;
  items: CheckoutItem[] = [];
  totalPrice: TotalPriceLine[] = [];
  showBackDrop = true;
  billingAddresses: billingAccountCart[] = [];
  selectedBillingAddress: billingAccountCart | null | undefined;
  loading = false;
  loading_baddrs = false;
  addBill = false;
  showDiscardConfirm = false;
  @ViewChild('billingAccountForm') billingAccountFormRef?: BillingAccountFormComponent;
  relatedParty = '';
  contact = {email: '', username: ''};
  formatter?: Intl.NumberFormat;
  preferred = false;
  loading_purchase = false;
  check_custom = false;
  validBillAddr = true;
  errorMessage = '';
  showError = false;
  providerId: string | null = null;
  loadingItems=false;
  orderNote = '';
  private destroy$ = new Subject<void>();

  constructor() {
    // Bind the method to preserve context
    this.orderProduct = this.orderProduct.bind(this);
    this.eventMessage.messages$
    .pipe(takeUntil(this.destroy$))
    .subscribe(async ev => {
      if (ev.type === 'BillAccChanged') {
        this.getBilling();
      }
      if (ev.value == true) {
        this.addBill = false;
        this.cdr.markForCheck();
      }
      if (ev.type === 'ChangedSession') {
        console.log('changing session...')
        await this.initCheckoutData();
      }
      if(ev.type === 'AddedCartItem') {
        this.loadingItems=true;
        this.cdr.markForCheck();
        console.log('Elemento añadido')
        this.cartService.getShoppingCart().then(async data => {
          console.log('---CARRITO API---')
          console.log(data)
          this.items=data as CheckoutItem[];
          if(this.providerId){
            await this.getProviderInfo();
            this.groupItemsByOwner(this.providerId);
          }
          this.cdr.markForCheck();
          this.getTotalPrice();
          this.loadingItems=false;
          this.cdr.markForCheck();
          console.log('------------------')
        })
      }
      if(ev.type === 'RemovedCartItem') {
        this.loadingItems=true;
        this.cdr.markForCheck();
        this.cartService.getShoppingCart().then(async data => {
          console.log('---CARRITO API---')
          console.log(data)
          this.items=data as CheckoutItem[];
          if(this.providerId){
            await this.getProviderInfo();
            this.groupItemsByOwner(this.providerId);
          }
          this.cdr.markForCheck();
          this.getTotalPrice();
          this.loadingItems=false;
          this.cdr.markForCheck();
          console.log('------------------')
        })
      }
    })
  }

  @HostListener('document:click')
  onClick() {
    if (this.addBill == true) {
      this.requestCloseAddBill();
      this.cdr.markForCheck();
    }
  }

  /** Closes the add-billing modal directly when nothing was touched, otherwise asks for confirmation first. */
  requestCloseAddBill(): void {
    if (this.showDiscardConfirm) return;
    if (this.billingAccountFormRef?.billingForm.dirty) {
      this.showDiscardConfirm = true;
      return;
    }
    this.addBill = false;
  }

  confirmDiscardAddBill(): void {
    this.showDiscardConfirm = false;
    this.addBill = false;
  }

  cancelDiscardAddBill(): void {
    this.showDiscardConfirm = false;
  }

  hasKey(obj: object, key: string): boolean {
    return key in obj;
  }

  getPrice(item: CheckoutItem): TotalPriceLine | null {
    if (item.options.pricing != undefined) {
      if (item.options.pricing.priceType == 'custom') {
        this.check_custom = true;
        return null
      } else {
        return {
          'priceType': item.options.pricing.priceType,
          'price': item.options.pricing.price?.value,
          'unit': item.options.pricing.price?.unit,
          'text': item.options.pricing.priceType?.toLocaleLowerCase() == TYPES.PRICE.RECURRING ? item.options.pricing.recurringChargePeriodType : item.options.pricing.priceType?.toLocaleLowerCase() == TYPES.PRICE.USAGE ? '/ ' + item.options.pricing?.unitOfMeasure?.units : ''
        }
      }
    } else {
      return null
    }
  }

  getTotalPrice() {
    this.totalPrice = [];
    let insertCheck: boolean;
    this.check_custom = false;
    this.cdr.markForCheck();
    let priceInfo: TotalPriceLine | null = {};
    for (const element of this.items) {
      console.log('totalprice')
      console.log(element)
      insertCheck = false;
      if (this.totalPrice.length == 0) {
        priceInfo = this.getPrice(element);
        if (priceInfo != null) {
          this.totalPrice.push(priceInfo);
          console.log('Añade primero')
        }
      } else {
        for (const entry of this.totalPrice) {
          priceInfo = this.getPrice(element);
          if (priceInfo != null) {
            if (priceInfo.priceType == entry.priceType && priceInfo.unit == entry.unit && priceInfo.text == entry.text) {
              entry.price = entry.price! + priceInfo.price!;
              insertCheck = true;
              console.log('suma')
            }
            console.log('precio segundo')
            console.log(priceInfo)
          }
        }
        if (insertCheck == false && priceInfo != null) {
          this.totalPrice.push(priceInfo);
          console.log('añade segundo')
        }
      }
    }
    console.log(this.totalPrice)
  }

  goToInventory() {
    //this.router.navigate(['/product-inventory']);
    this.router.navigate([ProductOrdersPaths.root()]);
  }

  async orderProduct() {
    console.log('buying');
    console.log(moment().utc());

    this.loading_purchase = true;
    this.cdr.markForCheck();

    const products = this.items
      .filter(item => item.options.pricing)
      .map(item => this.createProductPayload(item));

    console.log('Productos creados:', products);

    try {
      const productOrder = this.createProductOrder(products);
      console.log('--- order ---');
      console.log(productOrder);

      const response = await firstValueFrom(this.orderService.postProductOrder(productOrder));
      const redirectUrl = response.headers.get('X-Redirect-URL');

      console.log(response.headers)
      console.log(redirectUrl);
      console.log('PROD ORDER DONE');

      if (redirectUrl) {
        console.log('redirectURL')
        // Going to the payment gateway
        window.location.href = redirectUrl;
      } else {
        console.log('non-redirectURL')
        // we clear the shopping cart only if no redirection is applied
        await this.emptyShoppingCart();
        this.notificationService.showSuccess('SHOPPING_CART._order_success');
        this.goToInventory();
      }
    } catch (error: unknown) {
      console.error('There was an error during purchase!', error);
      const err = error as { error?: { error?: string; message?: string }; message?: string } | undefined;
      const detail = err?.error?.error || err?.error?.message || err?.message;
      this.notificationService.showError('SHOPPING_CART._order_error', detail ? { details: detail } : undefined);
    } finally {
      this.loading_purchase = false;
      this.cdr.markForCheck();
    }
  }

  private createProductPayload(item: CheckoutItem): OrderItemPayload {
    let itemTotalPrice: OrderItemPayload['itemTotalPrice'] = [];
    if (item.options.pricing!.length! > 0) {
      itemTotalPrice = [{
        productOfferingPrice: {
          id: item.options.pricing![0]!.id,
          href: item.options.pricing![0]!.id
        }
      }]
    }

    return {
      id: item.id,
      action: 'add',
      productOffering: {
        id: item.id,
        href: item.id
      },
      itemTotalPrice: itemTotalPrice,
      product: {
        productCharacteristic: item.options.characteristics
      }
    };
  }

  private createProductOrder(products: OrderItemPayload[]) {

      const po: Record<string, unknown> = {
        productOrderItem: products,
        relatedParty: [
          {
            id: this.relatedParty,
            href: this.relatedParty,
            role: environment.BUYER_ROLE
          }
        ],
        priority: '4',
        billingAccount: {
          id: this.selectedBillingAddress!.id,
          href: this.selectedBillingAddress!.id
        },
        notificationContact: this.selectedBillingAddress!.email
      };

      if(this.orderNote!=''){
        const newNote = {
          text: this.orderNote,
          id: `urn:ngsi-ld:note:${uuidv4()}`,
          author: this.relatedParty,
          date: new Date().toISOString()
        };
        po['note']=[newNote]
      }

    return po
  }

  private async emptyShoppingCart() {
    try {
      const response = await this.cartService.emptyShoppingCart();
      console.log(response);
      console.log('EMPTY');
    } catch (error) {
      this.handleError(error, 'There was an error while emptying the cart!');
    }
  }

  private handleError(error: unknown, defaultMessage: string) {
    console.error(defaultMessage, error);
    const errorText = (error as { error?: { error?: string } } | undefined)?.error?.error;
    this.errorMessage = errorText
      ? `Error: ${errorText}`
      : defaultMessage;
    this.showError = true;
    this.cdr.markForCheck();
    setTimeout(() => {
      this.showError = false;
      this.cdr.markForCheck();
    }, 3000);
  }


  ngOnInit(): void {
    this.loadingItems=true;
    this.formatter = new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: 'EUR',

      // These options are needed to round to whole numbers if that's what you want.
      //minimumFractionDigits: 0, // (this suffices for whole numbers, but will print 2500.10 as $2,500.1)
      //maximumFractionDigits: 0, // (causes 2500.99 to be printed as $2,501)
    });

    // Method 1: Get query params once
    console.log('--- Query Params ---');
    console.log(this.route.snapshot.queryParams);

    // Check if we are comming from a purchase
    const qParams = this.route.snapshot.queryParams as PaymentConfirmationParams;
    if (qParams.client && qParams.action && qParams.ref) {
      // All the payment basic params are here

      const params = {...qParams}
      // They are adding the jwt incorrect within the ref, so check for it
      if (params.ref.includes('?jwt')) {
        const ref = params.ref.split('?jwt');
        params.ref = ref[0];
        params['jwt'] = ref[1];
      }

      this.loading_purchase = true;
      firstValueFrom(this.paymentService.completePayment(params)).then((response) => {
        this.loading_purchase = false;
        this.cdr.markForCheck();

        console.log('--- Payment Response ---')
        console.log(response)

        if (qParams.action == 'accept' && response.status == 200) {
          // Success request
          this.emptyShoppingCart().then(() => this.goToInventory());
          // Redirect to the inventory page
        } else {
          // Call the cancel endpoint
          // We had an error, so we reload the checkout page
          this.initCheckoutData();
        }  
      }).catch((error) => {
        this.loading_purchase = true;
        this.cdr.markForCheck();
        console.log('--- Payment Error ---')
        console.log(error)
        this.initCheckoutData();
      });

    } else {
      this.initCheckoutData();
    }
  }

  ngOnDestroy(){
    this.destroy$.next();
    this.destroy$.complete();
  }

  async initCheckoutData() {
    this.providerId = this.route.snapshot.paramMap.get('id');
    const aux = this.localStorage.getObject('login_items') as LoginInfo;
    if (aux) {
      this.contact.email = aux.email;
      this.contact.username = aux.username;
    }
    if (aux.logged_as == aux.id) {
      this.relatedParty = aux.partyId;
    } else {
      const loggedOrg = aux.organizations.find((element) => element.id == aux.logged_as)!
      this.relatedParty = loggedOrg.partyId
    }

    console.log('--- Login Info ---')
    console.log(aux)

    const data = await this.cartService.getShoppingCart();
    //this.cartService.getShoppingCart().then(async data => {
      console.log('---CARRITO API---')
      console.log(data)
      this.items = data as CheckoutItem[];
      if(this.providerId){
        await this.getProviderInfo();
        this.groupItemsByOwner(this.providerId);
      }
      this.loadingItems=false;
      this.cdr.markForCheck();
      this.getTotalPrice();
      console.log('------------------')
    //})
    console.log('--- ITEMS ---')
    console.log(this.items)

    this.loading_baddrs = true;
    this.cdr.markForCheck();
    await this.getBilling();
  }

  async getProviderInfo(){
    for (const item of this.items) {
      const offer = await this.api.getProductById(item.id!);
      const product = await this.api.getProductSpecification(offer.productSpecification!.id!)
      console.log(product)
      item.relatedParty=product.relatedParty
    }
  }

  groupItemsByOwner(ownerId: string | null) {
    const itemsForOwner = this.items.filter((item) => {
      const owner = item.relatedParty?.find((rp) => rp.role === environment.SELLER_ROLE)?.id;
      return owner === ownerId;
    });
  
    console.log(itemsForOwner);
    this.items = itemsForOwner; // replace with only this owner's items
  }
  

  async getBilling() {
    this.selectedBillingAddress=null;
    let isBillSelected: boolean;
    this.billingAddresses = [];
    this.cdr.markForCheck();
    const data = await this.account.getBillingAccount();
    //this.account.getBillingAccount().then(data => {
      for (const current of data) {
        isBillSelected = false;
        let email = ''
        let phone = ''
        let phoneType = ''
        let address = {
          "city": '',
          "country": '',
          "postCode": '',
          "stateOrProvince": '',
          "street": ''
        }
        if (current.contact) {
          for (const entry of current.contact[0].contactMedium) {
            if (entry.mediumType == 'Email') {
              email = entry.characteristic.emailAddress
            } else if (entry.mediumType == 'PostalAddress') {
              address = {
                "city": entry.characteristic.city,
                "country": entry.characteristic.country,
                "postCode": entry.characteristic.postCode,
                "stateOrProvince": entry.characteristic.stateOrProvince,
                "street": entry.characteristic.street1
              }
            } else if (entry.mediumType == 'TelephoneNumber') {
              phone = entry.characteristic.phoneNumber
              phoneType = entry.characteristic.contactType
            }
            if (entry.preferred == true) {
              isBillSelected = true;
            }
          }
        }
        const baddr = {
          "id": current.id,
          "href": current.href,
          "name": current.name,
          "email": email ?? '',
          "postalAddress": address ?? {},
          "telephoneNumber": phone ?? '',
          "telephoneType": phoneType ?? '',
          "selected": isBillSelected
        }
        this.billingAddresses.push(baddr)
        if (isBillSelected) {
          this.selectedBillingAddress = baddr
          this.cdr.markForCheck();
        }
      }
      console.log('billing account...')
      console.log(this.billingAddresses)
      
      this.loading_baddrs = false;
      if (this.billingAddresses.length > 0) {
        this.preferred = false;
      } else {
        this.preferred = true;
      }
    //})
    this.validBillAddr = !!this.selectedBillingAddress?.id;
    this.cdr.markForCheck();
  }

  async onSelected(baddr: billingAccountCart) {
    this.cdr.markForCheck();
    try{
      this.validBillAddr = true
      for (const ba of this.billingAddresses) {
        ba.selected = false;
      }
      this.selectedBillingAddress = baddr;
      console.log('billing addr selected....')
      console.log(this.selectedBillingAddress)
      const updatedItems: CheckoutItem[] = JSON.parse(JSON.stringify(this.items)); // we need a deep clone isntead of shallow clone

      for (const cartItem of updatedItems){
        console.log('---- cart item ----')
        console.log(cartItem)
          const response = await lastValueFrom( this.priceService.calculatePrice({
                "productOrder":{
                    "id": uuidv4(),
                    "productOrderItem":[{
                      action: "add",
                      id: cartItem.id, // product offering id
                      itemTotalPrice: cartItem.options.pricing!.length == 0 ? [] : [{
                        productOfferingPrice:{
                          id: cartItem.options.pricing![0]!.id, //product offering price parent id
                          href: cartItem.options.pricing![0]!.id,
                          name: "" // Not using the pricePlan name in backend, we can discard thiss
                      }}],
                      product: {productCharacteristic:  cartItem.options.characteristics},
                      productOffering: {id: cartItem.id, href: cartItem.id},
                      quantity: "1"
                    }],
                    billingAccount: {
                      id: this.selectedBillingAddress!.id,
                      href: this.selectedBillingAddress!.id
                    }
                },
                "usage": await this.buildUsageFromCartItem(cartItem)
              }));
          const pricing = response.orderTotalPrice.map((data) =>{ return {...data, id: cartItem.options.pricing![0]!.id}});
          cartItem.options.pricing = pricing as CartPricing;
        }

        // If all new prices were successfully collectedd, then we can commit the changes
        await this.emptyShoppingCart();
        this.items = updatedItems;
        for (const cartItem of this.items){
          await this.cartService.addItemShoppingCart(cartItem);
        }
        this.getTotalPrice();
        this.cdr.markForCheck();
    } catch (error) {
      this.validBillAddr = false
      this.cdr.markForCheck();
      this.handleError(error, 'Invalid biling address');
    }
  }

   private async buildUsageFromCartItem(cartItem: CheckoutItem) {
    if (!cartItem.options.pricing || cartItem.options.pricing.length === 0) {
      return [];
    }

    const result: unknown[] = []

    const prodOffPrice = await this.api.getOfferingPrice(cartItem.options.pricing[0]!.id!);
    if(prodOffPrice.isBundle){
      for(const singleRef of prodOffPrice.bundledPopRelationship!){
        const singleOffPrice = await this.api.getOfferingPrice(singleRef.id!);
        if (singleOffPrice.usageSpecId && singleOffPrice.unitOfMeasure) {
          result.push({
            usageSpecification: {
              id: singleOffPrice.usageSpecId
            },
            usageCharacteristic: [{
              name: singleOffPrice.unitOfMeasure.units,
              value: 1
            }]});
        }
      }
    }
    else{
      result.push(prodOffPrice)
    }

    return result;
  }

  onDeleted(_baddr: billingAccountCart) {
    console.log('Deleting billing account')
    /*this.account.deleteBillingAccount(baddr).subscribe({
        next: result => {
          console.log('--- DELETE BILLING ADDRESS ---')
          console.log(baddr.id)
          this.billingAddresses.filter(item => item.id != baddr.id)
        },
        error: error => {
          console.log('--- ERROR WHILE DELETING BILLING ADDRESS ---')
          this.errorMessage='There was an error while deleting the billing addresss!';
          this.showError=true;
          setTimeout(() => {
            this.showError = false;
          }, 3000);
        }
      }
    )*/
  }

  async deleteProduct(product: cartProduct) {
    try {
      await this.cartService.removeItemShoppingCart(product.id)
      this.eventMessage.emitRemovedCartItem(product as cartProduct);
      this.notificationService.showSuccess('SHOPPING_CART._remove_item_success');
      const data = await this.cartService.getShoppingCart();
      this.items = data as CheckoutItem[];
      if(this.providerId){
        await this.getProviderInfo();
        this.groupItemsByOwner(this.providerId);
      }
      this.loadingItems=false;
      this.cdr.markForCheck();
      this.getTotalPrice();
    } catch {
      this.notificationService.showError('SHOPPING_CART._remove_item_error');
    }
  }

  goToProdDetails(product: cartProduct){
    this.router.navigate(['/search/', product.id]);
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }   
  }
}
