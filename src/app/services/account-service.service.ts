import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { lastValueFrom, tap } from 'rxjs';
import { environment } from 'src/environments/environment';
import {LocalStorageService} from "./local-storage.service";
import type { Characteristic as PartyCharacteristic, ContactMedium, Individual, Organization } from 'src/app/models/tmf/party-catalog';

/** A billing account as the account API returns it (shape not covered by a generated type). */
export interface BillingContactMedium {
  mediumType?: string;
  preferred?: boolean;
  characteristic: {
    emailAddress: string;
    city: string;
    country: string;
    postCode: string;
    stateOrProvince: string;
    street1: string;
    phoneNumber: string;
    contactType: string;
  };
}

export interface BillingAccount {
  id: string;
  href: string;
  name: string;
  contact?: { contactMedium: BillingContactMedium[] }[];
  [key: string]: unknown;
}

interface OrgPatch { partyCharacteristic?: PartyCharacteristic[]; contactMedium?: ContactMedium[] }

@Injectable({
  providedIn: 'root'
})
export class AccountServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);

  public static BASE_URL: string = environment.BASE_URL;
  public static API_ACCOUNT: string = environment.ACCOUNT;

  getBillingAccount(){
    const url = `${AccountServiceService.BASE_URL}${AccountServiceService.API_ACCOUNT}/billingAccount/`;
    return lastValueFrom(this.http.get<BillingAccount[]>(url));
  }

  /** A list of orders points to the same billing account over and over, and each order of a page asks for its own:
   * the calls for one account that are in flight are collapsed into a single HTTP request (same idea as
   * `pendingOrgInfoRequests`). */
  private pendingBillingAccountRequests = new Map<string, Promise<BillingAccount>>();

  /** Short-lived cache on top of that, for the pages of a list that are read a moment apart. An account edited or
   * deleted from this app is dropped from it right away; one changed elsewhere is picked up when it expires. */
  private billingAccountCache = new Map<string, { value: BillingAccount; expiresAt: number }>();
  private static BILLING_ACCOUNT_CACHE_TTL_MS = 60_000;

  getBillingAccountById(id: string | number): Promise<BillingAccount>{
    const key = String(id);
    const cached = this.billingAccountCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.value);
    }

    const existing = this.pendingBillingAccountRequests.get(key);
    if (existing) return existing;

    const url = `${AccountServiceService.BASE_URL}${AccountServiceService.API_ACCOUNT}/billingAccount/${id}`;
    const request = lastValueFrom(this.http.get<BillingAccount>(url))
      .then(account => {
        this.billingAccountCache.set(key, { value: account, expiresAt: Date.now() + AccountServiceService.BILLING_ACCOUNT_CACHE_TTL_MS });
        return account;
      })
      .finally(() => this.pendingBillingAccountRequests.delete(key));

    this.pendingBillingAccountRequests.set(key, request);
    return request;
  }

  postBillingAccount(item: Record<string, unknown>){
    const url = `${AccountServiceService.BASE_URL}${AccountServiceService.API_ACCOUNT}/billingAccount/`;
    return this.http.post<BillingAccount>(url, item);
  }

  updateBillingAccount(id: string | number, item: Record<string, unknown>){
    const url = `${AccountServiceService.BASE_URL}${AccountServiceService.API_ACCOUNT}/billingAccount/${id}`;
    return this.http.patch<BillingAccount>(url, item).pipe(tap(() => this.billingAccountCache.delete(String(id))));
  }

  deleteBillingAccount(id: string | number){
    const url = `${AccountServiceService.BASE_URL}${AccountServiceService.API_ACCOUNT}/billingAccount/${id}`;
    return this.http.delete<unknown>(url).pipe(tap(() => this.billingAccountCache.delete(String(id))));
  }

  getUserInfo(partyId: string): Promise<Individual>{
    const url = `${AccountServiceService.BASE_URL}/party/individual/${partyId}`;
    return lastValueFrom(this.http.get<Individual>(url));
  }

  /** Sibling bae-off-card instances in the same offer list often share a seller
   * org and mount within the same tick, each calling this independently — dedup
   * concurrent calls for the same request into a single HTTP request. Cleared as
   * soon as it settles (success or failure). Keyed by the full URL (not just
   * partyId) so a future variant with query params (e.g. `fields=`) never collides
   * with a plain lookup. */
  private pendingOrgInfoRequests = new Map<string, Promise<Organization>>();

  /** Short-lived cache on top of the in-flight dedup above - covers the same "same
   * org, several offers" case when the calls don't land in the same tick (e.g. the
   * public and private offer sections on /search resolve at different times).
   * Kept intentionally short so an org edit elsewhere is picked up again almost
   * immediately - it's here purely to collapse near-duplicate reads, not to serve
   * as a source of truth. */
  private orgInfoCache = new Map<string, { value: Organization; expiresAt: number }>();
  private static ORG_INFO_CACHE_TTL_MS = 10_000;

  getOrgInfo(partyId: string): Promise<Organization>{
    const url = `${AccountServiceService.BASE_URL}/party/organization/${partyId}`;

    const cached = this.orgInfoCache.get(url);
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.value);
    }

    const existing = this.pendingOrgInfoRequests.get(url);
    if (existing) return existing;

    const request = lastValueFrom(this.http.get<Organization>(url))
      .then(org => {
        this.orgInfoCache.set(url, { value: org, expiresAt: Date.now() + AccountServiceService.ORG_INFO_CACHE_TTL_MS });
        return org;
      })
      .finally(() => this.pendingOrgInfoRequests.delete(url));

    this.pendingOrgInfoRequests.set(url, request);
    return request;
  }

  getOrgList(){
    const url = `${AccountServiceService.BASE_URL}/party/organization`;
    return lastValueFrom(this.http.get<Organization[]>(url));
  }

  updateUserInfo(partyId: string, profile: Partial<Individual>){
    const url = `${AccountServiceService.BASE_URL}/party/individual/${partyId}`;   
    return this.http.patch<Individual>(url, profile);
  }

  updateOrgInfo(partyId: string, profile: Partial<Organization>){
    const url = `${AccountServiceService.BASE_URL}/party/organization/${partyId}`;
    this.orgInfoCache.delete(url);
    return this.http.patch<Organization>(url, profile);
  }

  /** The org's country lives as a `partyCharacteristic` entry (see org-info.component.ts),
   * not a top-level field. */
  async getOrgCountry(partyId: string): Promise<string | null> {
    const profile = await this.getOrgInfo(partyId);
    const chars = Array.isArray(profile?.partyCharacteristic) ? profile.partyCharacteristic : [];
    return (chars.find(c => c?.name === 'country')?.value as string | undefined) || null;
  }

  /** Sets the org's country and/or adds a contact email in ONE patch. Both live in arrays the
   * backend replaces wholesale (partyCharacteristic / contactMedium), so they are rebuilt from a
   * fresh read, keeping every other entry (logo, description, website, contractManagement, the
   * other contact mediums) untouched — PATCHing just the new entry alone would wipe the rest.
   * The country is set or replaced; the email is only added when the org has none yet. */
  async completeOrgProfile(partyId: string, changes: { country?: string; email?: string }): Promise<Organization | undefined> {
    const profile = await this.getOrgInfo(partyId);
    const patch: OrgPatch = {};

    if (changes.country) {
      const chars = Array.isArray(profile?.partyCharacteristic) ? [...profile.partyCharacteristic] : [];
      const index = chars.findIndex(c => c?.name === 'country');
      if (index !== -1) {
        chars[index] = { ...chars[index], value: changes.country };
      } else {
        chars.push({ name: 'country', value: changes.country });
      }
      patch.partyCharacteristic = chars;
    }

    if (changes.email) {
      const mediums = Array.isArray(profile?.contactMedium) ? profile.contactMedium : [];
      if (!mediums.some(m => m?.mediumType?.toLowerCase() === 'email')) {
        patch.contactMedium = [...mediums, {
          mediumType: 'Email',
          preferred: true,
          characteristic: { contactType: 'Email', emailAddress: changes.email }
        }];
      }
    }

    return Object.keys(patch).length > 0
      ? lastValueFrom(this.updateOrgInfo(partyId, patch))
      : undefined;
  }

  async updateOrgCountry(partyId: string, countryCode: string): Promise<Organization | undefined> {
    return this.completeOrgProfile(partyId, { country: countryCode });
  }

  /** The seller's payment gateway info: how many gateways it has and the link to its dashboard. */
  getPaymentInfo(): Promise<{ gatewaysCount?: number | string | null; providerUrl?: string | null }> {
    return lastValueFrom(this.http.get<{ gatewaysCount?: number | string | null; providerUrl?: string | null }>(`${environment.BASE_URL}/paymentInfo`));
  }
}
