import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from 'src/environments/environment';

/** What the payment provider sends back to the portal: the confirmation fields, plus whatever else the provider adds. */
export interface PaymentConfirmationParams {
  action: string;
  ref: string;
  sig: string;
  client: string;
  [providerParam: string]: unknown;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private http = inject(HttpClient);

  public static BASE_URL: string = environment.BASE_URL;
  public static CHARGING: string = environment.CHARGING;
  public static ORDER_LIMIT: number = environment.ORDER_LIMIT;

  completePayment(params: PaymentConfirmationParams) {
    const {
      action,
      ref,
      sig,
      client,
      ...providerParams
    } = params;

    const body = {
      ...providerParams,
      confirm_action: action,
      reference: ref,
      client,
      signature: sig
    }

    const url = `${PaymentService.BASE_URL}${PaymentService.CHARGING}/api/orderManagement/orders/confirm/`;
    return this.http.post<unknown>(url, body, { observe: 'response' });
  }

}
