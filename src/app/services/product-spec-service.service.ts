import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import { applySort, PageRequest, PageResult } from '../models/pagination.model';
import type { ProductSpecification, ProductSpecification_Create, ProductSpecification_Update } from 'src/app/models/tmf/product-catalog';
import { LocalStorageService } from "./local-storage.service";

@Injectable({
  providedIn: 'root'
})
export class ProductSpecServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);


  public static BASE_URL: string = environment.BASE_URL;
  public static API_PRODUCT_CATALOG: string = environment.PRODUCT_CATALOG;
  public static API_PRODUCT_SPEC: string = environment.PRODUCT_SPEC;
  public static PROD_SPEC_LIMIT: number = environment.PROD_SPEC_LIMIT;

  getProdSpecByUser(page: number, status: string[], partyId: string, sort?: string, isBundle?: boolean) {
    let url = `${ProductSpecServiceService.BASE_URL}${ProductSpecServiceService.API_PRODUCT_CATALOG}${ProductSpecServiceService.API_PRODUCT_SPEC}?limit=${ProductSpecServiceService.PROD_SPEC_LIMIT}&offset=${page}&relatedParty.id=${partyId}`;

    if (sort != undefined) {
      url = url + '&sort=' + sort
    }
    if (isBundle != undefined) {
      url = url + '&isBundle=' + isBundle
    }
    let lifeStatus = ''
    if (status)
      if (status.length > 0) {
        for (let i = 0; i < status.length; i++) {
          if (i == status.length - 1) {
            lifeStatus = lifeStatus + status[i]
          } else {
            lifeStatus = lifeStatus + status[i] + ','
          }
        }
        url = url + '&lifecycleStatus=' + lifeStatus;
      }

    return lastValueFrom(this.http.get<ProductSpecification[]>(url));
  }

  async getProdSpecByUserPaged(params: PageRequest, filter: Record<string, string> | undefined, status: string[], partyId: string, isBundle: boolean | undefined): Promise<PageResult<ProductSpecification>> {
    const codeParams: Record<string, string | number | boolean> = {
      limit: params.limit,
      offset: params.offset,
      'relatedParty.id': partyId,
    };
    applySort(params, codeParams);
    if (isBundle != undefined) {
      codeParams['isBundle'] = isBundle;
    }
    if (status && status.length > 0) {
      codeParams['lifecycleStatus'] = status.join(',');
    }
    const queryParams = { ...filter, ...codeParams };

    const url = `${ProductSpecServiceService.BASE_URL}${ProductSpecServiceService.API_PRODUCT_CATALOG}${ProductSpecServiceService.API_PRODUCT_SPEC}`;
    const response = await lastValueFrom(this.http.get<ProductSpecification[]>(url, { params: queryParams, observe: 'response' }));
    const items = response.body ?? [];
    const total = Number(response.headers.get('X-Total-Count') ?? items.length);
    return { items, total };
  }

  /** The published specs of any seller (what a blueprint picks its components from). Apart from getProdSpecByUserPaged on
   * purpose: that one must never go out without its owner, or a list of the seller's own specs would show everybody's. */
  async getPublishedProdSpecsPaged(params: PageRequest): Promise<PageResult<ProductSpecification>> {
    const queryParams: Record<string, string | number | boolean> = { limit: params.limit, offset: params.offset, lifecycleStatus: 'Launched' };
    applySort(params, queryParams);
    const url = `${ProductSpecServiceService.BASE_URL}${ProductSpecServiceService.API_PRODUCT_CATALOG}${ProductSpecServiceService.API_PRODUCT_SPEC}`;
    const response = await lastValueFrom(this.http.get<ProductSpecification[]>(url, { params: queryParams, observe: 'response' }));
    const items = response.body ?? [];
    const total = Number(response.headers.get('X-Total-Count') ?? items.length);
    return { items, total };
  }

  /** The product specifications of the seller that reference the service (a dataset is one), whatever their state. */
  async getProdSpecsSelling(serviceSpecId: string, partyId: string): Promise<ProductSpecification[]> {
    const url = `${ProductSpecServiceService.BASE_URL}${ProductSpecServiceService.API_PRODUCT_CATALOG}${ProductSpecServiceService.API_PRODUCT_SPEC}`;
    const params = { 'serviceSpecification.id': serviceSpecId, 'relatedParty.id': partyId, fields: 'lifecycleStatus' };
    const response = await lastValueFrom(this.http.get<ProductSpecification[]>(url, { params }));
    return Array.isArray(response) ? response : [];
  }

  getResSpecById(id: string) {
    const url = `${ProductSpecServiceService.BASE_URL}${ProductSpecServiceService.API_PRODUCT_CATALOG}${ProductSpecServiceService.API_PRODUCT_SPEC}/${id}`;

    return lastValueFrom(this.http.get<ProductSpecification>(url));
  }

  postProdSpec(body: ProductSpecification_Create) {
    const url = `${ProductSpecServiceService.BASE_URL}${ProductSpecServiceService.API_PRODUCT_CATALOG}${ProductSpecServiceService.API_PRODUCT_SPEC}`;
    return this.http.post<ProductSpecification>(url, body);
  }

  updateProdSpec(body: ProductSpecification_Update, id: string) {
    const url = `${ProductSpecServiceService.BASE_URL}${ProductSpecServiceService.API_PRODUCT_CATALOG}${ProductSpecServiceService.API_PRODUCT_SPEC}/${id}`;
    return this.http.patch<ProductSpecification>(url, body);
  }

  deleteProdSpec(id: string) {
    const url = `${ProductSpecServiceService.BASE_URL}${ProductSpecServiceService.API_PRODUCT_CATALOG}${ProductSpecServiceService.API_PRODUCT_SPEC}/${id}`;
    return this.http.delete<unknown>(url);
  }

  requestComplianceCertificate(productSpecification: ProductSpecification) {
    const url = `${ProductSpecServiceService.BASE_URL}/compliance/certificate`;
    return this.http.post<unknown>(url, productSpecification);
  }
}
