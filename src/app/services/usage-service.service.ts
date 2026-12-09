import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { lastValueFrom, map, Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { components } from "../models/product-catalog";
import { applySort, fetchAllPages, nameEqualsPattern, PageRequest, PageResult } from '../models/pagination.model';
import { LocalStorageService } from "./local-storage.service";
type ProductOffering = components["schemas"]["ProductOffering"];

@Injectable({
  providedIn: 'root'
})
export class UsageServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);


  public static BASE_URL: string = environment.BASE_URL;
  public static USAGE_SPEC_LIMIT: number = environment.USAGE_SPEC_LIMIT;

  getUsageSpec(id: string, partyId?: string) {

    let url = `${UsageServiceService.BASE_URL}/usage/usageSpecification/${id}`;
    if (partyId) {
      url += `?relatedParty.id=${partyId}`
    }

    return lastValueFrom(this.http.get<any>(url));
  }

  async getUsageSpecByUserPaged(params: PageRequest, filter: Record<string, string> | undefined, status: string[], partyId: any): Promise<PageResult<any>> {
    if (status.length === 0) {
      return this.getUsageSpecPage(params, filter, partyId);
    }
    // The usage API honours a lifecycleStatus filter on the items but its X-Total-Count still
    // counts every status, so a filtered page/total can't be trusted. A provider has few usage
    // specs: load them all and filter and page here instead.
    const matching = await this.getAllUsageSpecsOfParty(partyId, status, params, filter);
    return { items: matching.slice(params.offset, params.offset + params.limit), total: matching.length };
  }

  /** Whether the provider already has a draft or a published usage spec with this name (ignoring case). A deleted one
   * does not count, and neither does the spec being edited, when `currentSpecId` is given. It asks for one or two
   * specs only, so it costs the same however many the provider has. */
  isUsageSpecNameTaken(name: string, partyId: string, currentSpecId?: string): Observable<boolean> {
    const params = new HttpParams()
      .set('name*', nameEqualsPattern(name))
      .set('relatedParty.id', partyId)
      .set('lifecycleStatus', 'Active,Launched')
      .set('limit', currentSpecId ? 2 : 1);
    const url = `${UsageServiceService.BASE_URL}/usage/usageSpecification`;
    return this.http.get<{ id?: string }[]>(url, { params }).pipe(
      map(items => items.some(item => !currentSpecId || item.id !== currentSpecId))
    );
  }

  /** Every usage spec of the provider in the given statuses (any status when empty). */
  async getAllUsageSpecsOfParty(partyId: any, status: string[] = [], sort?: PageRequest, filter?: Record<string, string>): Promise<any[]> {
    const all = await fetchAllPages(params =>
      this.getUsageSpecPage({ ...params, orderBy: sort?.orderBy, orderDirection: sort?.orderDirection }, filter, partyId));
    return status.length > 0 ? all.filter(spec => status.includes(spec?.lifecycleStatus)) : all;
  }

  private async getUsageSpecPage(params: PageRequest, filter: Record<string, string> | undefined, partyId: any): Promise<PageResult<any>> {
    const codeParams: Record<string, any> = {
      limit: params.limit,
      offset: params.offset,
      'relatedParty.id': partyId,
    };
    applySort(params, codeParams);

    const queryParams = { ...filter, ...codeParams };

    const url = `${UsageServiceService.BASE_URL}/usage/usageSpecification`;
    const response = await lastValueFrom(this.http.get<any[]>(url, { params: queryParams, observe: 'response' }));
    const items = response.body ?? [];
    const total = Number(response.headers.get('X-Total-Count') ?? items.length);
    return { items, total };
  }


  postUsageSpec(usageSpec: any) {
    const url = `${UsageServiceService.BASE_URL}/usage/usageSpecification`;

    return this.http.post<any>(url, usageSpec);
  }

  updateUsageSpec(usageSpec: any, id: any) {
    const url = `${UsageServiceService.BASE_URL}/usage/usageSpecification/${id}`;

    return this.http.patch<any>(url, usageSpec);
  }
}
