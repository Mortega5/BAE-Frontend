import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, lastValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import { cartProduct } from '../models/interfaces';

@Injectable({
  providedIn: 'root'
})
export class ShoppingCartServiceService {
  private http = inject(HttpClient);

  public static BASE_URL: string = environment.BASE_URL;
  public static API_CART: string = environment.SHOPPING_CART;

  private cartSubject = new BehaviorSubject<cartProduct[]>([]); // Contiene los productos del carrito
  cart$ = this.cartSubject.asObservable();

  /** Every bae-off-card on a listing page checks the cart independently on mount/on
   * every cart event, all within the same tick - dedup concurrent calls into a single
   * HTTP request. Cleared as soon as it settles, so the next call (e.g. after an add/
   * remove) always refetches fresh. */
  private pendingCartRequest: Promise<cartProduct[]> | null = null;

  async getShoppingCart(){
    if (this.pendingCartRequest) return this.pendingCartRequest;

    const url = `${ShoppingCartServiceService.BASE_URL}${ShoppingCartServiceService.API_CART}/item/`;
    this.pendingCartRequest = lastValueFrom(this.http.get<cartProduct[]>(url))
      .then(cart => {
        this.cartSubject.next(cart); // updates the Subject with the received cart
        return cart;
      })
      .finally(() => this.pendingCartRequest = null);

    return this.pendingCartRequest;
  }
  async addItemShoppingCart(item: object){
    console.log('adding to cart')
    console.log(item)
    //POST - El item va en el body de la petición
    const url = `${ShoppingCartServiceService.BASE_URL}${ShoppingCartServiceService.API_CART}/item/`;

    await lastValueFrom(this.http.post<unknown>(url, item));
    await this.refreshCart(); // Updates cart after operation
    // return this.http.post<any>(url, item);
  }

  async removeItemShoppingCart(id: string | undefined){
    //DELETE
    const url = `${ShoppingCartServiceService.BASE_URL}${ShoppingCartServiceService.API_CART}/item/${id}`;
    await lastValueFrom(this.http.delete<unknown>(url));
    await this.refreshCart(); // Actualiza el carrito tras la operación

    //return this.http.delete<any>(url);
  }

  async emptyShoppingCart(){
    console.log('removing cart')
    //POST - El item va en el body de la petición
    const url = `${ShoppingCartServiceService.BASE_URL}${ShoppingCartServiceService.API_CART}/empty/`;
    await lastValueFrom(this.http.post<unknown>(url, {}));
    await this.refreshCart(); // Actualiza el carrito tras la operación
    //return this.http.post<any>(url, {});
  }

  // Refreshes the shopping cart from the API
  private async refreshCart(): Promise<void> {
    const cart = await this.getShoppingCart();
    this.cartSubject.next(cart); // Emits the new cart state
  }
}
