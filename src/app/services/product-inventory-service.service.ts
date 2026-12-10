import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import {LocalStorageService} from "./local-storage.service";
import { applySort, PageRequest, PageResult } from '../models/pagination.model';

/** An entry of an inventory (product, service or resource): the TMForum fields the portal reads, and whatever else the API sends. */
export interface InventoryItem {
  id?: string;
  href?: string;
  name?: string;
  description?: string;
  status?: string;
  state?: string;
  resourceStatus?: string;
  startDate?: string;
  [field: string]: unknown;
}

@Injectable({
  providedIn: 'root'
})
export class ProductInventoryServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);

  public static BASE_URL: string = environment.BASE_URL;
  public static API_INVENTORY: string = environment.INVENTORY;
  public static INVENTORY_LIMIT: number = environment.INVENTORY_LIMIT;

  getInventory(page: number, id: string, filters: unknown[], keywords?: string) {
    let url = `${ProductInventoryServiceService.BASE_URL}${ProductInventoryServiceService.API_INVENTORY}/product?limit=${ProductInventoryServiceService.INVENTORY_LIMIT}&offset=${page}&relatedParty.id=${id}`
    let status=''
    if(filters.length>0){
      for(let i=0; i < filters.length; i++){
        if(i==filters.length-1){
          status=`${status}${filters[i]}`
        } else {
          status=`${status}${filters[i]},`
        }    
      }
      url=url+'&status='+status;
    }
    if(keywords!=undefined){
      url=url+'&body='+keywords
    }
    return lastValueFrom(this.http.get<InventoryItem[]>(url));
  }

  /** Single-request, real limit/offset pagination — reads the total item count from
   * X-Total-Count instead of the old two-request "fetch this page + peek the next one"
   * workaround, which only existed because the proxy used to mishandle limit/offset. */
  async getInventoryPaged(params: PageRequest, id: string, filters: string[], keywords?: string): Promise<PageResult<InventoryItem>> {
    let url = `${ProductInventoryServiceService.BASE_URL}${ProductInventoryServiceService.API_INVENTORY}/product?limit=${params.limit}&offset=${params.offset}&relatedParty.id=${id}`
    if(filters.length>0){
      url = url + '&status=' + filters.join(',');
    }
    if(keywords!=undefined){
      url = url + '&body=' + keywords
    }
    const sort: Record<string, string> = {};
    applySort(params, sort);
    if (sort['sort']) {
      url = url + '&sort=' + sort['sort'];
    }
    const response = await lastValueFrom(this.http.get<InventoryItem[]>(url, { observe: 'response' }));
    const items = response.body ?? [];
    const total = Number(response.headers.get('X-Total-Count') ?? items.length);
    return { items, total };
  }

  updateProduct(product: object, id: string){
    const url = `${ProductInventoryServiceService.BASE_URL}${ProductInventoryServiceService.API_INVENTORY}/product/${id}`;   
    return this.http.patch<InventoryItem>(url, product);
  }

  getProduct(id: string, partyId?: string){
    let url = `${ProductInventoryServiceService.BASE_URL}${ProductInventoryServiceService.API_INVENTORY}/product/${id}`;
    if(partyId){
      url += `?relatedParty.id=${partyId}`;
    }
    return lastValueFrom(this.http.get<InventoryItem>(url));
  }


  /** One service of the inventory. The proxy only answers it to the customer it belongs to. */
  getServiceItem(id: string): Promise<InventoryItem> {
    return lastValueFrom(this.http.get<InventoryItem>(`${ProductInventoryServiceService.BASE_URL}/serviceInventory/service/${encodeURIComponent(id)}`));
  }

  /** One resource of the inventory. The proxy only answers it to the customer it belongs to. */
  getResourceItem(id: string): Promise<InventoryItem> {
    return lastValueFrom(this.http.get<InventoryItem>(`${ProductInventoryServiceService.BASE_URL}/resourceInventory/resource/${encodeURIComponent(id)}`));
  }

  getResourceInventoryPaged(params: PageRequest, status: string[], partyId: string): Promise<PageResult<InventoryItem>> {
    const url = `${ProductInventoryServiceService.BASE_URL}/resourceInventory/resource`;
    return this.getInventoryPage(url, params, partyId, status.length > 0 ? { resourceStatus: status.join(',') } : {});
  }

  getServiceInventoryPaged(params: PageRequest, status: string[], partyId: string): Promise<PageResult<InventoryItem>> {
    const url = `${ProductInventoryServiceService.BASE_URL}/serviceInventory/service`;
    return this.getInventoryPage(url, params, partyId, status.length > 0 ? { state: status.join(',') } : {});
  }

  /** The service inventory API doesn't send X-Total-Count; without it, a full page is
   * assumed to have at least one more item after it so the table keeps "next" enabled. */
  private async getInventoryPage(url: string, params: PageRequest, partyId: string, filters: Record<string, string>): Promise<PageResult<InventoryItem>> {
    const queryParams = { limit: params.limit, offset: params.offset, 'relatedParty.id': partyId, ...filters };
    const response = await lastValueFrom(this.http.get<InventoryItem[]>(url, { params: queryParams, observe: 'response' }));
    const items = response.body ?? [];
    const header = response.headers.get('X-Total-Count');
    const total = header != null
      ? Number(header)
      : params.offset + items.length + (items.length === params.limit ? 1 : 0);
    return { items, total };
  }

}
