import { Injectable, inject } from '@angular/core';
import type { ProductOffering, ProductOfferingPrice } from 'src/app/models/tmf/product-catalog';
import {TYPES} from "../models/types.const"
import { delay, of } from "rxjs";
import {HttpClient} from "@angular/common/http";
import { lastValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ApiServiceService } from './product-service.service';


/** What the billing service answers to a price calculation: the total price of the order, as price lines. */
export interface CalculatedPrice {
  orderTotalPrice: Record<string, unknown>[];
}

@Injectable({
  providedIn: 'root'
})
export class PriceServiceService {
  private http = inject(HttpClient);
  private api = inject(ApiServiceService);

  public static BASE_URL: string = environment.BASE_URL;
  public static API_CATALOG: string = environment.PRODUCT_CATALOG;

  async formatCheapestPricePlan(prod:ProductOffering|undefined) {
    let result = {},
    pricePlan = null,
    pricePlans;
    if(prod!= undefined){
      if(prod.productOfferingPrice){
        await this.api.resolveBundledPrices(prod.productOfferingPrice);
        if(prod.productOfferingPrice.length==1 && prod.productOfferingPrice[0].name?.toLocaleLowerCase() == 'open' && prod.productOfferingPrice[0].price?.value == 0){
          result = {
            'priceType': prod.productOfferingPrice[0].priceType,
            'price': prod.productOfferingPrice?.at(0)?.price?.value,
            'unit': prod.productOfferingPrice?.at(0)?.price?.unit,
            'text': 'open'
          }
          return result
        } else if (prod.productOfferingPrice.length > 0){
          pricePlans = prod.productOfferingPrice.filter(p => p.priceType === TYPES.PRICE.ONE_TIME);

          if (pricePlans.length > 0) {
            //One time price plans
              for (const item of pricePlans) {
                  if (pricePlan == null || Number(pricePlan.price?.value) > Number(item.price?.value)){
                    pricePlan = item;
                  }
              }
              result = {
                'priceType': pricePlan?.priceType,
                'price': pricePlan?.price?.value,
                'unit': pricePlan?.price?.unit,
                'text': 'one time'
              }
          } else {
              pricePlans = prod.productOfferingPrice.filter(function(pricePlan) {
                if(pricePlan.priceType !== undefined){
                  return (
                    [TYPES.PRICE.RECURRING, TYPES.PRICE.USAGE].indexOf(
                      pricePlan.priceType?.toLocaleLowerCase()
                    ) !== -1
                  );
                } else {
                  return ''
                }
              });
              if (pricePlans.length > 0) {
                // Recurring/usage plans (online plans: flex or standard-with-profiles)
                // can have several price points, and the cheapest one isn't necessarily
                // representative (each profile targets a different need) - point the
                // user at the plan list instead of a single "from" price.
                result = {
                  'priceType': pricePlans[0]?.priceType,
                  'price': undefined,
                  'unit': undefined,
                  'text': 'consult_plans'
                }
              } else if (prod.productOfferingPrice.some(p => p.isBundle)) {
                // A bundle wrapper that resolveBundledPrices() above couldn't resolve
                // (it bundles more than one price component, so there's no single price
                // to surface) still has no priceType/price of its own.
                result = {
                  'priceType': undefined,
                  'price': undefined,
                  'unit': undefined,
                  'text': 'consult_plans'
                }
              }
          }
        } else {
          result = {
            'priceType': 'Free',
            'price': 0,
            'unit': '',
            'text': ''
          }
        }
      }
    }
    return result;
  }

  getFormattedPriceList(prod:ProductOffering|undefined){
    const result = [];
    if(prod != undefined && prod.productOfferingPrice != undefined) {
      for(let i = 0; i< prod.productOfferingPrice?.length; i++){
        result.push({
          'priceType': prod.productOfferingPrice[i]?.priceType,
          'price': prod.productOfferingPrice[i]?.price?.value,
          'unit': prod.productOfferingPrice[i]?.price?.unit,
          'text': prod.productOfferingPrice[i]?.priceType?.toLocaleLowerCase() == TYPES.PRICE.RECURRING ? prod.productOfferingPrice[i]?.recurringChargePeriodType : prod.productOfferingPrice[i]?.priceType?.toLocaleLowerCase() == TYPES.PRICE.USAGE ? '/ '+ prod.productOfferingPrice[i]?.unitOfMeasure?.units : ''
        })
      }
    }
    return result;
  }

  getProductPrice(id: string) {
    const url = `${PriceServiceService.BASE_URL}${PriceServiceService.API_CATALOG}/productOfferingPrice/${id}`

    return lastValueFrom(this.http.get<ProductOfferingPrice>(url));
  }

  async isCustomOffering(offering: ProductOffering | undefined): Promise<boolean> {
    let isCustom  = false;
    // Check if the first POP is a custom one
    if (offering?.productOfferingPrice && offering?.productOfferingPrice.length > 0) {
      let pop: ProductOfferingPrice = offering.productOfferingPrice[0];
      // A bare {id, href} reference (not enriched yet) has no `isBundle` key - a fully
      // fetched POP always does, even when the field itself is false - so its presence
      // tells us whether we can skip the network round trip entirely.
      if (!('isBundle' in pop)) {
        pop = await this.getProductPrice(pop.id!);
      }
      if (pop?.isBundle) {
        await this.api.resolveBundledPrices([pop]);
      }
      isCustom = pop.priceType?.toLowerCase() === 'custom';
    }

    return isCustom;
  }

  calculatePrice(prod: unknown) {
    console.log('Simulating HTTP call with payload:', prod);
    const url = `${PriceServiceService.BASE_URL}/billing/order/`;

    return this.http.post<CalculatedPrice>(url,prod);

    // Devuelve un JSON tras 1 segundo
    const mockResponse = { orderTotalPrice: [
      { 'priceType': 'Recurring',
        'price': {
          'dutyFreeAmount': {
            'unit': 'Euro',
            'value': '500'
          }
        },
        'recurringChargePeriod': 'MONTH'
      },
      { 'priceType': 'One Time',
        'price': {
          'dutyFreeAmount': {
            'unit': 'Euro',
            'value': '30000'
          }
        },
      },
    ]};
    return of(mockResponse).pipe(delay(1000));
  }
}
