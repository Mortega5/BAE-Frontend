import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import { applySort, PageRequest, PageResult } from '../models/pagination.model';
import { LocalStorageService } from "./local-storage.service";
import type { ProductOrder } from '../models/tmf/product-order';

@Injectable({
  providedIn: 'root'
})
export class ProductOrderService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);

  public static BASE_URL: string = environment.BASE_URL;
  public static API_ORDERING: string = environment.PRODUCT_ORDER;
  public static ORDER_LIMIT: number = environment.ORDER_LIMIT;

  postProductOrder(prod: object) {
    //POST - El item va en el body de la petición
    const url = `${ProductOrderService.BASE_URL}${ProductOrderService.API_ORDERING}/productOrder`;
    return this.http.post<ProductOrder>(url, prod, { observe: 'response' });
  }

  getProductOrders(partyId: string, page: number, filters: unknown[], role: string, actionFilters: string[] = []) {
    console.log('getProductOrders');
    let url = `${ProductOrderService.BASE_URL}${ProductOrderService.API_ORDERING}/productOrder?limit=${ProductOrderService.ORDER_LIMIT}&offset=${page}&relatedParty.id=${partyId}&relatedParty.role=${role}`;

    //let url = `${ProductOrderService.BASE_URL}${ProductOrderService.API_ORDERING}/productOrder?limit=${ProductOrderService.ORDER_LIMIT}&offset=${page}&relatedParty.id=${partyId}&relatedParty.role=Seller`;
    let status = ''
    if (filters.length > 0) {
      for (let i = 0; i < filters.length; i++) {
        if (i == filters.length - 1) {
          status = `${status}${filters[i]}`
        } else {
          status = `${status}${filters[i]},`
        }
      }
      url = url + '&state=' + status;
    }
    if (actionFilters.length > 0) {
      url = url + '&productOrderItem.action=' + actionFilters.join(',');
    }
    return lastValueFrom(this.http.get<ProductOrder[]>(url));
  }

  async getProductOrdersPaged(params: PageRequest, filter: Record<string, string> | undefined, status: string[], partyId: string, role: string, actionFilters: string[] = []): Promise<PageResult<ProductOrder>> {
    const codeParams: Record<string, string | number> = {
      limit: params.limit,
      offset: params.offset,
      'relatedParty.id': partyId,
      'relatedParty.role': role,
    };
    if (status && status.length > 0) {
      codeParams['state'] = status.join(',');
    }
    if (actionFilters && actionFilters.length > 0) {
      codeParams['productOrderItem.action'] = actionFilters.join(',');
    }
    applySort(params, codeParams);
    const queryParams = { ...filter, ...codeParams };

    const url = `${ProductOrderService.BASE_URL}${ProductOrderService.API_ORDERING}/productOrder`;
    const response = await lastValueFrom(this.http.get<ProductOrder[]>(url, { params: queryParams, observe: 'response' }));
    const items = response.body ?? [];
    const total = Number(response.headers.get('X-Total-Count') ?? items.length);
    return { items, total };
  }

  /** The order as the server has it now. */
  getProductOrderById(orderId: string) {
    const url = `${ProductOrderService.BASE_URL}${ProductOrderService.API_ORDERING}/productOrder/${orderId}`;
    return lastValueFrom(this.http.get<ProductOrder>(url));
  }

  updateOrder(orderId: string, patchData: object) {
    console.log('updatingOrder...');
    console.log(orderId);
    console.log(patchData);

    const url = `${ProductOrderService.BASE_URL}${ProductOrderService.API_ORDERING}/productOrder/${orderId}`;
    return lastValueFrom(this.http.patch(url, patchData))
  }

}
