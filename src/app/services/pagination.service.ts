import { Injectable, inject } from '@angular/core';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { ProductInventoryServiceService } from 'src/app/services/product-inventory-service.service';
import { ProductOrderService } from 'src/app/services/product-order-service.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { environment } from 'src/environments/environment';
import { Category } from '../models/interfaces';
import { PageRequest, PageResult } from '../models/pagination.model';
import type { ProductOffering } from 'src/app/models/tmf/product-catalog';
import type { ProductOrder } from 'src/app/models/tmf/product-order';
import type { BillingAccount } from 'src/app/services/account-service.service';
import type { InventoryItem } from 'src/app/services/product-inventory-service.service';

type ProductOrderItem = NonNullable<ProductOrder['productOrderItem']>[number];

/** An order item resolved to the offering that was bought (or flagged `unavailable` when it cannot be read). */
export interface EnrichedOrderItem {
  id?: string;
  name?: string;
  unavailable?: boolean;
  productOrderItem: ProductOrderItem;
  [field: string]: unknown;
}

/** An order with its billing account resolved and, once enriched, its items resolved to offerings. */
export type EnrichedOrder = Omit<ProductOrder, 'billingAccount'> & {
  billingAccount: BillingAccount;
  productOrderItems?: EnrichedOrderItem[];
};


@Injectable({
  providedIn: 'root'
})
export class PaginationService {
  private api = inject(ApiServiceService);
  private accountService = inject(AccountServiceService);
  private orderService = inject(ProductOrderService);
  private inventoryService = inject(ProductInventoryServiceService);

  PRODUCT_LIMIT: number = environment.PRODUCT_LIMIT;
  CATALOG_LIMIT: number = environment.CATALOG_LIMIT;

  async getItemsPaginated<T, P extends unknown[]>(page: number, pageSize: number, next: boolean, items: T[], nextItems: T[], options: object,
    handler: (...params: P) => Promise<T[]>): Promise<{ page: number; items: T[]; nextItems: T[]; page_check: boolean }> {

    console.log('options')
    console.log(options)

    try {
      const params: unknown[] = [page];
      if ("keywords" in options) {
        params.push(options.keywords)
      }

      if ("filters" in options) {
        params.push(options.filters)
      }
      if ("partyId" in options && options.partyId != null) {
        params.push(String(options.partyId))
      }
      if ("catalogId" in options && options.catalogId != null) {
        params.push(String(options.catalogId))
      }
      if ("sort" in options) {
        params.push(options.sort)
      }
      if ("isBundle" in options) {
        params.push(options.isBundle)
      }
      if ("selectedDate" in options) {
        params.push(options.selectedDate)
      }
      if ("orders" in options) {
        params.push(options.orders)
      }
      if ("role" in options) {
        params.push(options.role)
      }
      if ("actionFilters" in options) {
        params.push(options.actionFilters)
      }

      if (next == false) {
        items = [];
        nextItems = [];
        page = 0;
        params[0] = page;

        console.log('------ Calling handler')
        console.log(params)
        const data = await handler(...(params as P))
        items = data;
        page = page + pageSize;

      } else {
        for (const item of nextItems) {
          items.push(item)
        }
      }

      params[0] = page;
      const data = await handler(...(params as P))
      nextItems = data;
      page = page + pageSize;

    } catch (err) {
      console.log(err)
    }

    const page_check = nextItems.some(item => item != null);

    const info = {
      "page": page,
      "items": items,
      "nextItems": nextItems,
      "page_check": page_check
    }

    return info
  }

  async getProducts(page: number, keywords?: string, filters?: Category[], sort?: string): Promise<ProductOffering[]> {
    try {
      console.log('-------------------------- getProducts ----------------------------');
      // Get data from API
      const productOfferings: ProductOffering[] = filters && filters.length > 0
        ? await this.api.getProductsByCategory(filters, page, keywords, sort)
        : await this.api.getProducts(page, keywords, sort);
      return productOfferings

    } catch (error) {
      console.error('Error fetching products:', error);
      return [];
    }
  }

  async getProductsByCatalog(page: number, keywords?: string, filters?: Category[], id?: string): Promise<ProductOffering[]> {
    try {
      console.log('-------------------------- getProductsByCatalog ----------------------------');
      console.log(page)
      // Get data from API
      const productOfferings: ProductOffering[] = filters && filters.length > 0
        ? await this.api.getProductsByCategoryAndCatalog(filters, id!, page)
        : await this.api.getProductsByCatalog(id!, page);
      return productOfferings

    } catch (error) {
      console.error('Error fetching products:', error);
      return []; // Returns [] if error
    }
  }

  async getOrders(page: number, filters: Category[], partyId: string, orders: ProductOrder[], role: string, actionFilters: string[] = []): Promise<EnrichedOrder[]> {
    try {
      orders = await this.orderService.getProductOrders(partyId, page, filters, role, actionFilters);
      return await this.enrichOrders(orders);
    } catch (error) {
      console.error('Error fetching orders:', error);
      return [];
    }
  }

  async getOrdersPaged(params: PageRequest, status: string[], partyId: string, role: string, actionFilters: string[] = []): Promise<PageResult<EnrichedOrder>> {
    try {
      // The table only needs the billing account (for its name), not the per-item product
      // details, so we enrich just that instead of running the full enrichOrders.
      const { items: orders, total } = await this.orderService.getProductOrdersPaged(params, undefined, status, partyId, role, actionFilters);
      const items = await this.enrichBillingAccounts(orders);
      return { items, total };
    } catch (error) {
      console.error('Error fetching orders:', error);
      return { items: [], total: 0 };
    }
  }

  // The order passed in already went through enrichBillingAccounts as part of the list fetch,
  // so we only need to resolve its product order items here.
  async enrichOrder(order: EnrichedOrder): Promise<EnrichedOrder> {
    return this.enrichOrderItems(order);
  }

  private async enrichBillingAccounts(orders: ProductOrder[]): Promise<EnrichedOrder[]> {
    const billingAccounts = await Promise.all(orders.map(order => this.accountService.getBillingAccountById(order.billingAccount!.id!)));
    return orders.map((order, i) => ({ ...order, billingAccount: billingAccounts[i] }));
  }

  private async enrichOrderItems(order: EnrichedOrder): Promise<EnrichedOrder> {
    const items = await Promise.all((order.productOrderItem ?? []).map(async (productOrderItem): Promise<EnrichedOrderItem> => {
      try {
        const offer = await this.api.getProductById(productOrderItem.productOffering!.id!);
        const spec = await this.api.getProductSpecification(offer.productSpecification!.id!);

        const result: EnrichedOrderItem = {
          id: offer.id,
          name: offer.name,
          category: offer.category,
          description: offer.description,
          lastUpdate: offer.lastUpdate,
          attachment: spec.attachment,
          productSpecification: offer.productSpecification,
          productOfferingTerm: offer.productOfferingTerm,
          version: offer.version,
          productOrderItem
        };

        if (offer.productOfferingPrice?.[0]) {
          const prodprice = await this.api.getProductPrice(offer.productOfferingPrice[0].id!);
          result['productOfferingPrice'] = prodprice
          if (prodprice.priceType) result['priceType'] = prodprice.priceType;
        }
        return result;
      } catch (error) {
        // The order is what was bought: an item whose offering cannot be read stays in it, flagged, with what the order has
        console.error(`Error fetching product details for ${productOrderItem.id}:`, error);
        return { id: productOrderItem.id, name: productOrderItem.productOffering?.name, unavailable: true, productOrderItem };
      }
    }));

    return { ...order, productOrderItems: items };
  }

  private async enrichOrders(orders: ProductOrder[]): Promise<EnrichedOrder[]> {
    const withBillingAccounts = await this.enrichBillingAccounts(orders);
    return Promise.all(withBillingAccounts.map(order => this.enrichOrderItems(order)));
  }

  /**
   * Gives each inventory item the data of its offering. The inventory is what the user owns, the offering is only read to
   * show it: when the offering (or its specification) cannot be read the item is still returned, with what the inventory
   * has and `product.unavailable` set, so the page can show it as incomplete instead of not showing anything.
   */
  async getOffers(inventory: InventoryItem[]): Promise<InventoryItem[]> {
    return Promise.all(
      inventory.map(async (item) => {
        let offering: ProductOffering;
        try {
          offering = await this.api.getProductById((item['productOffering'] as { id: string }).id);
        } catch (error) {
          console.error(`Error fetching the offering of the inventory item ${item.id}:`, error);
          item['product'] = { id: item.id, name: item.name, unavailable: true };
          return item;
        }

        let attachments: unknown[] = [];
        let specUnavailable = false;
        try {
          const productSpec = await this.api.getProductSpecification(offering.productSpecification!.id!);
          attachments = productSpec?.attachment ?? [];
        } catch (error) {
          console.error(`Error fetching the specification of the inventory item ${item.id}:`, error);
          specUnavailable = true;
        }

        item['product'] = {
          id: item.id,
          name: offering.name,
          category: offering.category,
          description: offering.description,
          lastUpdate: offering.lastUpdate,
          attachment: attachments,
          productSpecification: offering.productSpecification,
          productOfferingTerm: offering.productOfferingTerm,
          version: offering.version,
          ...(specUnavailable ? { unavailable: true } : {})
        };
        return item;
      })
    );
  }

  async getInventory(page: number, keywords: string | undefined, filters: Category[], partyId: string): Promise<InventoryItem[]> {
    try {
      console.log('Fetching inventory...');

      // Obtener inventario desde el servicio
      const data = await this.inventoryService.getInventory(page, partyId, filters, keywords);
      console.log('Inventory received:', data);

      // Obtener ofertas del inventario
      return await this.getOffers(data);

    } catch (error) {
      console.error('Error fetching inventory:', error);
      return []; // Retornar un array vacío en caso de error
    }
  }

  async getInventoryPaged(params: PageRequest, keywords: string | undefined, filters: string[], partyId: string): Promise<PageResult<InventoryItem>> {
    const data = await this.inventoryService.getInventoryPaged(params, partyId, filters, keywords);
    return { items: await this.getOffers(data.items), total: data.total };
  }

}
