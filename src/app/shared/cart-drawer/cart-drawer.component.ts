import { Component, Input, OnChanges, OnInit, SimpleChanges, ChangeDetectorRef, OnDestroy, ChangeDetectionStrategy, inject } from '@angular/core';
import {
  faCartShopping
} from "@fortawesome/sharp-solid-svg-icons";
import {LocalStorageService} from "../../services/local-storage.service";
import { ShoppingCartServiceService } from 'src/app/services/shopping-cart-service.service';
import {EventMessageService} from "../../services/event-message.service";
import { NotificationService } from '../../services/notification.service';
import { PriceServiceService } from 'src/app/services/price-service.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { cartProduct } from '../../models/interfaces';
import type { PriceLine } from '../price-plan-drawer/price-plan-drawer.component';
import type { RelatedParty } from 'src/app/models/product.model';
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

/** A cart item as the cart API returns it. The stored `pricing` is iterated by the template as a list of prices; the provider (`relatedParty`) is filled in by `getProviderInfo`. */
interface CartItem extends Omit<cartProduct, 'options'> {
  options: { characteristics?: cartProduct['options']['characteristics']; pricing?: PriceLine[] };
  relatedParty?: RelatedParty[];
}

@Component({
    selector: 'app-cart-drawer',
    templateUrl: './cart-drawer.component.html',
    styleUrl: './cart-drawer.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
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
  items: CartItem[] = [];
  groupedItems: CartItem[][] = [];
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
      // Raised by the header or the cart service, outside this view
      this.cdr.markForCheck();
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
        this.items=data as unknown as CartItem[];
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

  hasKey(obj: object, key: string): boolean {
    return key in obj;
  }

  async deleteProduct(product: CartItem){
    try {
      await this.cartService.removeItemShoppingCart(product.id);
      console.log('deleted');
      this.eventMessage.emitRemovedCartItem(product);
      this.notificationService.showSuccess('SHOPPING_CART._remove_item_success');
    } catch (error: unknown) {
      console.error('There was an error while removing the item from the cart:', error);
      const err = error as { error?: { error?: string; message?: string }; message?: string } | undefined;
      const detail = err?.error?.error || err?.error?.message || err?.message;
      this.notificationService.showError('SHOPPING_CART._remove_item_error', detail ? { details: detail } : undefined);
    }
  }

  goToProdDetails(product: CartItem){
    this.hideCart();
    this.router.navigate(['/search/', product.id]);
  }

  hideCart(){
    this.eventMessage.emitToggleDrawer(false);
  }

  getSellerId(providerItem: CartItem | undefined) {
    const partyRef = providerItem!.relatedParty!.find((party) => {
      return party.role === environment.SELLER_ROLE
    });
    return partyRef!.id;
  }

  goToShoppingCart(id: string) {
    this.hideCart();
    this.router.navigate(['/checkout',id]);
  }

  async getProviderInfo(){
    for (const entry of this.items) {
      try {  
        const offer = await this.api.getProductById(entry.id!);      
        const product = await this.api.getProductSpecification(offer.productSpecification!.id!)
        entry.relatedParty=product.relatedParty
      } catch (error) {
        console.log('--- not found?')
        console.log(error)
        if((error as { status?: number }).status==404){
          await this.cartService.removeItemShoppingCart(entry.id);
          console.log('deleted');
          this.eventMessage.emitRemovedCartItem(entry);
        }
        this.loading=false;
        this.handleError(error, "There was an error while retrieving cart's product information!");
      }      
      
    }
  }

  groupItemsByOwner(){
    const groupedByOwner: CartItem[][] = Object.values(
      this.items.reduce((groups: Record<string, CartItem[]>, item) => {
        const owner = item.relatedParty
          ?.find((rp) => rp.role === environment.SELLER_ROLE)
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
    this.groupedItems=groupedByOwner;    
  }

  isArray(value: unknown): value is unknown[] {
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
