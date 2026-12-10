import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import { applySort, PageRequest, PageResult } from '../models/pagination.model';
import { LocalStorageService } from "./local-storage.service";

/** An invoice (customer bill): the TMForum fields the portal reads, and whatever else the API sends. */
export interface Invoice {
  id?: string;
  href?: string;
  state?: string;
  [field: string]: unknown;
}

/** One rate that was applied to a customer bill. */
export interface AppliedCustomerBillingRate {
  id?: string;
  [field: string]: unknown;
}

@Injectable({
  providedIn: 'root'
})
export class InvoicesService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);


  public static BASE_URL: string = environment.BASE_URL;
  public static BASE_PATCH: string = environment.BILLING;
  public static API_ORDERING: string = environment.CUSTOMER_BILLING;

  public static ORDER_LIMIT: number = environment.ORDER_LIMIT;

  async getInvoicesPaged(params: PageRequest, partyId: string, role: string): Promise<PageResult<Invoice>> {
    const queryParams: Record<string, string | number> = {
      limit: params.limit,
      offset: params.offset,
      'relatedParty.id': partyId,
      'relatedParty.role': role,
      state: 'settled',
    };

    applySort(params, queryParams);

    const url = `${InvoicesService.BASE_URL}${InvoicesService.BASE_PATCH}${InvoicesService.API_ORDERING}`;
    const response = await lastValueFrom(this.http.get<Invoice[]>(url, { params: queryParams, observe: 'response' }));
    const items = response.body ?? [];
    const total = Number(response.headers.get('X-Total-Count') ?? items.length);
    return { items, total };
  }

  updateInvoice(patchData: object, invoiceId: string) {
    console.log('updatingInvoice...');
    console.log(invoiceId);
    console.log(patchData);
    const url = `${InvoicesService.BASE_URL}${InvoicesService.BASE_PATCH}${InvoicesService.API_ORDERING}/${invoiceId}`;
    return this.http.patch(url, patchData)
  }

  getAppliedCustomerBillingRates(billId: string) {
    console.log('Reading applied customer billing rates for bill:', billId);
    const url = `${InvoicesService.BASE_URL}${InvoicesService.BASE_PATCH}/appliedCustomerBillingRate?bill.id=${billId}`;
    console.log(url);
    return lastValueFrom(this.http.get<AppliedCustomerBillingRate[]>(url));
  }
}
