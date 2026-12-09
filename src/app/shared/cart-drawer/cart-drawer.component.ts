import { Component, Input, OnChanges, OnInit, SimpleChanges, ChangeDetectorRef, HostListener, OnDestroy, ChangeDetectionStrategy, inject } from '@angular/core';
import {
  faCartShopping
} from "@fortawesome/sharp-solid-svg-icons";
import {components} from "../../models/product-catalog";
import {LocalStorageService} from "../../services/local-storage.service";
import { ShoppingCartServiceService } from 'src/app/services/shopping-cart-service.service';
import {EventMessageService} from "../../services/event-message.service";
import { NotificationService } from '../../services/notification.service';
import { Drawer } from 'flowbite';
import { PriceServiceService } from 'src/app/services/price-service.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { AccountServiceService } from 'src/app/services/account-service.service'
import { cartProduct } from '../../models/interfaces';
import { TYPES } from 'src/app/models/types.const';
import { Router } from '@angular/router';
import { environment } from 'src/environments/environment';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { DrawerComponent } from '../drawer/drawer.component';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { ButtonComponent } from '../button/button.component';
import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';
import { NgClass } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'app-cart-drawer',
    templateUrl: './cart-drawer.component.html',
    styleUrl: './cart-drawer.component.css',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [DrawerComponent, FaIconComponent, ButtonComponent, LoadingSpinnerComponent, NgClass, TranslatePipe]
})
export class CartDrawerComponent implements OnInit, OnChanges, OnDestroy {
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private priceService = inject(PriceServiceService);
  private cartService = inject(ShoppingCartServiceService);
  private api = inject(ApiServiceService);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private notificationService = inject(NotificationService);

  /** Kept mounted permanently by the header (so its translate-x transition can play),
   * so the cart needs to be refetched every time it's opened, not just once on init. */
  @Input() isOpen = false;

  protected readonly faCartShopping = faCartShopping;
  items: any[] = [];
  totalPrice:any;
  showBackDrop=true;
  check_custom=false;
  loading=false;
  errorMessage='';
  showError=false;

  private destroy$ = new Subject<void>();

  /*@HostListener('document:click')
  onClick() {
    document.querySelector("body > div[drawer-backdrop]")?.remove()
  }*/

  ngOnInit(): void {
    this.loading=true;
    this.showBackDrop=true;
    this.getCart();

    this.eventMessage.messages$
    .pipe(takeUntil(this.destroy$))
    .subscribe(ev => {
      if(ev.type === 'AddedCartItem') {
        console.log('Elemento añadido')
        this.loading=true;
        this.getCart();
      } else if(ev.type === 'RemovedCartItem') {
        this.loading=true;
        this.getCart();
      }
    })
    console.log('Elementos en el carrito....')
    console.log(this.items)
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen'] && !changes['isOpen'].firstChange && this.isOpen) {
      this.loading = true;
      this.getCart();
    }
  }

  ngOnDestroy(){
    this.destroy$.next();
    this.destroy$.complete();
  }

  get objectKeys() {
    return Object.keys;
  }

  getCart(){
    try {
      this.cartService.getShoppingCart().then(async data => {
        console.log('---CARRITO API---')
        console.log(data)
        this.items=data;
        await this.getProviderInfo();
        this.groupItemsByOwner();
        this.loading=false;
        this.cdr.detectChanges();
        console.log('------------------')
      })
    } catch (error) {
      this.loading=false;
      this.handleError(error, 'There was an error while retrieving the cart!');
    }
  }

  private handleError(error: any, defaultMessage: string) {
    console.error(defaultMessage, error);
    this.errorMessage = error?.error?.error ? `Error: ${error.error.error}` : defaultMessage;
    this.showError = true;
    setTimeout(() => (this.showError = false), 3000);
  }

  hasKey(obj: any, key: string): boolean {
    return key in obj;
  }

  async deleteProduct(product: cartProduct){
    try {
      await this.cartService.removeItemShoppingCart(product.id);
      console.log('deleted');
      this.eventMessage.emitRemovedCartItem(product as cartProduct);
      this.notificationService.showSuccess('SHOPPING_CART._remove_item_success');
    } catch (error: any) {
      console.error('There was an error while removing the item from the cart:', error);
      const detail = error?.error?.error || error?.error?.message || error?.message;
      this.notificationService.showError('SHOPPING_CART._remove_item_error', detail ? { details: detail } : undefined);
    }
  }

  goToProdDetails(product: cartProduct){
    this.hideCart();
    this.router.navigate(['/search/', product.id]);
  }

  hideCart(){
    this.eventMessage.emitToggleDrawer(false);
  }

  getSellerId(providerItem: any) {
    const partyRef = providerItem.relatedParty.find((party: any) => {
      return party.role === environment.SELLER_ROLE
    });
    return partyRef.id;
  }

  goToShoppingCart(id:any) {
    this.hideCart();
    this.router.navigate(['/checkout',id]);
  }

  async getProviderInfo(){
    for(let i=0; i < this.items.length; i++){
      try {  
        const offer = await this.api.getProductById(this.items[i].id);      
        const product = await this.api.getProductSpecification(offer.productSpecification.id)
        this.items[i]['relatedParty']=product.relatedParty
      } catch (error) {
        console.log('--- not found?')
        console.log(error)
        if((error as any).status==404){
          await this.cartService.removeItemShoppingCart(this.items[i].id);
          console.log('deleted');
          this.eventMessage.emitRemovedCartItem(this.items[i] as cartProduct);
        }
        this.loading=false;
        this.handleError(error, "There was an error while retrieving cart's product information!");
      }      
      
    }
  }

  groupItemsByOwner(){
    const groupedByOwner: any[][] = Object.values(
      this.items.reduce((groups: any, item: any) => {
        const owner = item.relatedParty
          ?.find((rp: any) => rp.role === environment.SELLER_ROLE)
          ?.id;
    
        if (owner) {
          if (!groups[owner]) {
            groups[owner] = [];
          }
          groups[owner].push(item);
        }
        return groups;
      }, {})
    );
    console.log(groupedByOwner)
    this.items=groupedByOwner;    
  }

  isArray(value: any): value is any[] {
    return Array.isArray(value);
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }   
  }
  
}
