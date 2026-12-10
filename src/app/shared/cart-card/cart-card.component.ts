import { Component, Input, OnInit, ElementRef, ChangeDetectorRef, HostListener, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiServiceService } from 'src/app/services/product-service.service';
import type { AttachmentRefOrValue, ProductOffering, ProductOfferingPrice, ProductOfferingTerm, ProductSpecification, CharacteristicValueSpecification } from 'src/app/models/tmf/product-catalog';
import { PriceServiceService } from 'src/app/services/price-service.service';
type Product = ProductOffering;
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { cartProduct, productSpecCharacteristicValueCart } from '../../models/interfaces';
import { ShoppingCartServiceService } from 'src/app/services/shopping-cart-service.service';
import {EventMessageService} from "../../services/event-message.service";
import { NotificationService } from '../../services/notification.service';
import { ModalComponent } from '../modal/modal.component';
import { ButtonComponent } from '../button/button.component';
import { MarkdownComponent } from 'ngx-markdown';
import { NgClass } from '@angular/common';
import { AlertComponent } from '../alert/alert.component';
import { TranslatePipe } from '@ngx-translate/core';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
@Component({
    selector: 'cart-card',
    templateUrl: './cart-card.component.html',
    styleUrl: './cart-card.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ActivateDirective, ModalComponent, ButtonComponent, MarkdownComponent, NgClass, AlertComponent, TranslatePipe]
})
export class CartCardComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);
  private api = inject(ApiServiceService);
  private priceService = inject(PriceServiceService);
  private router = inject(Router);
  private elementRef = inject(ElementRef);
  private localStorage = inject(LocalStorageService);
  private cartService = inject(ShoppingCartServiceService);
  private eventMessage = inject(EventMessageService);
  private notificationService = inject(NotificationService);


  @Input() productOff: ProductOffering | undefined;
  @Input() prodSpec: ProductSpecification | undefined;
  @Input() images: AttachmentRefOrValue[]  = [];
  @Input() cartSelection  = true;

  check_prices=false;
  selected_price: ProductOfferingPrice | undefined;
  check_char=false;
  check_terms=false;
  selected_terms=false;
  selected_chars:productSpecCharacteristicValueCart[]=[];
  formattedPrices: unknown[]=[];
  lastAddedProd:cartProduct | undefined;

  @HostListener('document:click')
  onClick() {
    this.hideCartSelection();
  }

  ngOnInit() {
    this.toggleCartSelection();
  }

  toggleCartSelection(){
    console.log('Add to cart...')
    console.log(this.productOff)
    if (this.productOff?.productOfferingPrice != undefined){
      if(this.productOff?.productOfferingPrice.length > 1){
        this.check_prices=true;
        this.selected_price=this.productOff?.productOfferingPrice[this.productOff?.productOfferingPrice.length-1]
      } else if(this.productOff?.productOfferingPrice.length == 1){
        this.check_prices=true;
        this.selected_price=this.productOff?.productOfferingPrice[0]
      }

      this.cdr.detectChanges();
    }

    if(this.productOff?.productOfferingTerm != undefined){
      console.log('terms')
      console.log(this.productOff?.productOfferingTerm)
      this.check_terms=true;
      this.cdr.detectChanges();
      /*if(this.productOff.productOfferingTerm.length == 1 && this.productOff.productOfferingTerm[0].name == undefined){
        this.check_terms=false;
      } else {
        this.check_terms=true;
      }*/
    }

    if(this.prodSpec?.productSpecCharacteristic != undefined){
      for (const entry of this.prodSpec.productSpecCharacteristic) {
        const charvalue = entry.productSpecCharacteristicValue;
        if(charvalue != undefined){
          if(charvalue?.length>1){
            this.check_char = true;
          }
          for (const item of charvalue) {
            if(item?.isDefault == true){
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
  }

  async addProductToCart(productOff: Product | undefined, options: boolean) {
    if (!productOff || !productOff.productOfferingPrice) return;

    try {
      // Crear objeto prodOptions
      const prodOptions = this.createProdOptions(productOff, options);
      this.lastAddedProd = prodOptions;

      // Añadir el producto al carrito
      await this.cartService.addItemShoppingCart(prodOptions);
      console.log('Update successful');

      // Emitir eventos
      this.eventMessage.emitAddedCartItem(productOff as cartProduct);
      this.eventMessage.emitCloseCartCard(productOff as cartProduct);

      this.notificationService.showSuccess('CARD._added_card');

      // Resetear las selecciones
      this.resetSelections();
    } catch (error: unknown) {
      console.error('There was an error while adding item to the cart!', error);
      const err = error as { error?: { error?: string; message?: string }; message?: string } | undefined;
      const detail = err?.error?.error || err?.error?.message || err?.message;
      this.notificationService.showError('CARD._add_cart_error', detail ? { details: detail } : undefined);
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
    this.check_char = false;
    this.check_terms = false;
    this.check_prices = false;
    this.selected_chars = [];
    this.selected_price = {};
    this.selected_terms = false;
    this.cdr.detectChanges();
  }


  hideCartSelection(){
    this.eventMessage.emitCloseCartCard(undefined);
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

  getProductImage() {
    return this.images.length > 0 ? this.images?.at(0)?.url : 'https://placehold.co/600x400/svg';
  }

  onPriceChange(price: ProductOfferingPrice){
    this.selected_price=price;
    console.log('change price')
    console.log(this.selected_price)
    this.cdr.detectChanges();
  }

  onCharChange(idx:number,validx:number,char: CharacteristicValueSpecification){
    const defaultChar = { "isDefault": true, "value": char.value}
    this.selected_chars[idx].value=defaultChar;
    const prodcharval = this.selected_chars[idx]['characteristic'].productSpecCharacteristicValue
    if( prodcharval != undefined){
      for(let i=0; i<prodcharval.length; i++){
        if(i==validx){
          prodcharval[i].isDefault=true;
        } else {
          prodcharval[i].isDefault=false;
        }
      }
    }

    console.log('change char')
    console.log(this.selected_chars)
    this.cdr.detectChanges();
  }

  removeClass(elem: HTMLElement, cls:string) {
    const str = " " + elem.className + " ";
    elem.className = str.replace(" " + cls + " ", " ").replace(/^\s+|\s+$/g, "");
  }

  addClass(elem: HTMLElement, cls:string) {
      elem.className += (" " + cls);
  }

  unselectTag(elem:HTMLElement | null,cls:string){
    if(elem != null){
      if(elem.className.match(cls)){
        this.removeClass(elem,cls)
      } else {
        console.log('already unselected')
      }
    }
  }

  selectTag(elem:HTMLElement| null,cls:string){
    if(elem != null){
      if(elem.className.match(cls)){
        console.log('already selected')
      } else {
        this.addClass(elem,cls)
      }
    }
  }

  //STEPS CSS EFFECTS:
  selectStep(step:string,stepCircle:string, stepText:string){

    this.unselectTag(document.getElementById(step),'text-content-muted after:border-line-input');
    this.selectTag(document.getElementById(step),'text-on-primary after:border-primary-100');

    this.unselectTag(document.getElementById(stepCircle),'bg-surface border-2 border-line-input');
    this.selectTag(document.getElementById(stepCircle),'bg-primary-100');

    this.unselectTag(document.getElementById(stepText),'text-content-muted');
    this.selectTag(document.getElementById(stepText),'text-primary-100');
  }

  unselectStep(step:string,stepCircle:string, stepText:string){

    this.selectTag(document.getElementById(step),'text-content-muted after:border-line-input');
    this.unselectTag(document.getElementById(step),'text-on-primary after:border-primary-100');

    this.selectTag(document.getElementById(stepCircle),'bg-surface border-2 border-line-input');
    this.unselectTag(document.getElementById(stepCircle),'bg-primary-100');

    this.selectTag(document.getElementById(stepText),'text-content-muted');
    this.unselectTag(document.getElementById(stepText),'text-primary-100');
  }

  clickShowPrice(back:boolean){
    this.selectStep('step-price','circle-price','text-price')
    const price_elem = document.getElementById('price')
    const char_elem = document.getElementById('char')
    const terms_elem = document.getElementById('terms')

    this.unselectTag(price_elem,'hidden')
    this.selectTag(char_elem,'hidden')
    this.selectTag(terms_elem,'hidden')
    if(back){
      this.selectStep('step-char','circle-char','text-char')
      this.unselectStep('step-terms','circle-terms','text-terms');
    }
  }

  clickShowChar(back:boolean){
    this.selectStep('step-char','circle-char','text-char')
    const price_elem = document.getElementById('price')
    const char_elem = document.getElementById('char')
    const terms_elem = document.getElementById('terms')

    this.unselectTag(char_elem,'hidden')
    this.selectTag(price_elem,'hidden')
    this.selectTag(terms_elem,'hidden')
    if(back){
      this.unselectStep('step-price','circle-price','text-price');
      this.unselectStep('step-terms','circle-terms','text-terms');
    }
  }

  clickShowTerms(back:boolean){
    this.selectStep('step-terms','circle-terms','text-terms')
    const price_elem = document.getElementById('price')
    const char_elem = document.getElementById('char')
    const terms_elem = document.getElementById('terms')

    this.unselectTag(terms_elem,'hidden')
    this.selectTag(price_elem,'hidden')
    this.selectTag(char_elem,'hidden')
    if(back){
      this.selectStep('step-price','circle-price','text-price');
      this.selectStep('step-char','circle-char','text-char');
    }

  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

  isTermsFile(term: ProductOfferingTerm | undefined): boolean {
    return String(term?.name || '').toLowerCase() === 'terms-file';
  }

  fileNameFromUrl(value: string): string {
    const last = value.split('/').pop() || value;
    let decoded = last;
    try { decoded = decodeURIComponent(last); } catch { /* malformed escape: keep the raw value */ }
    const underscore = decoded.indexOf('_');
    return underscore > -1 ? decoded.slice(underscore + 1) : decoded;
  }

}
