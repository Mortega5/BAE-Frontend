import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { faBoxOpen, faSwatchbook } from "@fortawesome/pro-solid-svg-icons";
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { Subject, firstValueFrom } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { billingAccountCart } from 'src/app/models/interfaces';
import { FormField } from 'src/app/models/formFields/form-field.model';
import type { AttachmentRefOrValue, ProductOffering, ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { HttpErrorResponse } from '@angular/common/http';
import { InventoryProduct } from '../../inventory-product.model';
import { ProductInventoryPaths } from 'src/app/pages/product-inventory/product-inventory.paths';
import { ProductOrdersPaths } from 'src/app/pages/product-orders/product-orders.paths';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { EventMessageService } from "src/app/services/event-message.service";
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { PaginationService } from 'src/app/services/pagination.service';
import { ProductOrderService } from 'src/app/services/product-order-service.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { BadgeStatus, inventoryStatusBadgeVariant, inventoryStatusLabel } from 'src/app/shared/badge/badge.component';
import { environment } from 'src/environments/environment';
import { ContentCardComponent } from '../../../../shared/content-card/content-card.component';
import { InventoryTabsComponent } from '../../inventory-tabs/inventory-tabs.component';
import { FilterBarComponent } from '../../../../shared/forms/filter-bar/filter-bar.component';
import { LoadingSpinnerComponent } from '../../../../shared/loading-spinner/loading-spinner.component';
import { TileCardComponent } from '../../../../shared/tile-card/tile-card.component';
import { BadgeComponent } from '../../../../shared/badge/badge.component';
import { DropdownPanelComponent } from '../../../../shared/dropdown-panel/dropdown-panel.component';
import { MarkdownComponent } from 'ngx-markdown';
import { EmptyStateComponent } from '../../../../shared/empty-state/empty-state.component';
import { ButtonComponent } from '../../../../shared/button/button.component';
import { ConfirmModalComponent } from '../../../../shared/confirm-modal/confirm-modal.component';
import { PricePlanDrawerComponent } from '../../../../shared/price-plan-drawer/price-plan-drawer.component';
import { ModalComponent } from '../../../../shared/modal/modal.component';
import { BillingAddressComponent } from '../../../checkout/billing-address/billing-address.component';

/** The order item that asks to modify or cancel a product of the inventory. */
interface ModifyOrderItem {
  id: string;
  action: string;
  productOffering: { id: string; href: string };
  product: { id?: string; productCharacteristic: unknown[] };
}

/** The states a product of the inventory can be filtered by. */
const INVENTORY_STATUSES = ['created', 'active', 'suspended', 'terminated'];

@Component({
    selector: 'inventory-products',
    templateUrl: './inventory-products.component.html',
    styleUrl: './inventory-products.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, InventoryTabsComponent, FilterBarComponent, LoadingSpinnerComponent, TileCardComponent, BadgeComponent, DropdownPanelComponent, MarkdownComponent, EmptyStateComponent, ButtonComponent, ConfirmModalComponent, PricePlanDrawerComponent, ModalComponent, BillingAddressComponent, TranslatePipe]
})
export class InventoryProductsComponent implements OnInit, OnDestroy {
  private localStorage = inject(LocalStorageService);
  private api = inject(ApiServiceService);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private orderService = inject(ProductOrderService);
  private eventMessage = inject(EventMessageService);
  private paginationService = inject(PaginationService);
  private accountService = inject(AccountServiceService);
  private translate = inject(TranslateService);
  private notificationService = inject(NotificationService);



  inventory: InventoryProduct[] = [];
  partyId = '';
  loading = false;
  unsubscribeModal = false;
  prodToUnsubscribe: InventoryProduct | undefined;
  filters: string[] = ['active', 'created'];
  protected readonly faBoxOpen = faBoxOpen;

  productFilters: FormField[] = [
    {
      name: 'status',
      label: 'OFFERINGS._filter_state',
      type: 'select',
      icon: faSwatchbook,
      multiple: true,
      defaultValue: [...this.filters],
      options: [
        { value: 'created', label: 'PRODUCT_INVENTORY._created' },
        { value: 'active', label: 'PRODUCT_INVENTORY._active' },
        { value: 'suspended', label: 'PRODUCT_INVENTORY._suspended' },
        { value: 'terminated', label: 'PRODUCT_INVENTORY._terminated' },
      ],
    },
  ];
  loading_more = false;
  /** 5 per page, not 6, so a 6th grid cell is free for the "load more" tile when there's more. */
  pageSize = 5;
  total = 0;

  get hasMore(): boolean {
    return this.inventory.length < this.total;
  }
  /** Populated by loadModifyData() right before opening the "modify" price-plan drawer. */
  selectedProduct: InventoryProduct | undefined;
  productOff: ProductOffering | undefined;

  private destroy$ = new Subject<void>();

  isModifyDrawerOpen = false;
  selectedProdSpec: ProductSpecification | undefined;
  billingAddresses: billingAccountCart[] = [];
  selectedBillingAddress: billingAccountCart | null = null;
  showBillingSelector = false;
  pendingModifyPayload: ModifyOrderItem | null = null;

  constructor() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initInventory();
        }
      })
  }

  ngOnInit() {
    // The filter of the state travels in the address (`?status=active,created`), so coming back from a detail keeps it
    const status = this.route.snapshot.queryParamMap.get('status');
    if (status !== null) {
      this.filters = status.split(',').filter(value => INVENTORY_STATUSES.includes(value));
      this.productFilters[0].defaultValue = [...this.filters];
    }
    this.initInventory();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  initInventory() {
    this.loading = true;

    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find(element => element.id == aux.logged_as)!
        this.partyId = loggedOrg.partyId
      }
      this.getInventory(false);
    }
  }

  @HostListener('document:click')
  onClick() {
    if (this.unsubscribeModal == true) {
      this.unsubscribeModal = false;
      this.cdr.detectChanges();
    }
    if (this.openCardMenuIdx !== null) {
      this.openCardMenuIdx = null;
      this.cdr.detectChanges();
    }
  }

  openCardMenuIdx: number | null = null;

  toggleCardMenu(idx: number, event: Event): void {
    event.stopPropagation();
    this.openCardMenuIdx = this.openCardMenuIdx === idx ? null : idx;
  }

  statusBadgeVariant(status: string): BadgeStatus {
    return inventoryStatusBadgeVariant(status);
  }

  statusLabel(status: string): string {
    return inventoryStatusLabel(status);
  }

  getProductImage(prod: InventoryProduct['product']) {
    let images: AttachmentRefOrValue[] = []
    if (prod?.attachment) {
      const profile = prod?.attachment?.filter(item => item.name === 'Profile Picture') ?? [];
      images = prod.attachment?.filter(item => item.attachmentType === 'Picture') ?? [];
      if (profile.length != 0) {
        images = profile;
      }
    }
    return images.length > 0 ? images?.at(0)?.url : 'https://placehold.co/600x400/svg';
  }

  /** Where the card of a product goes: its own address. The card carries the item it already has, so it is not read again. */
  detailPath(inv: InventoryProduct): string {
    return ProductInventoryPaths.detail(inv.id!);
  }

  async getInventory(next: boolean) {
    if (next == false) {
      this.loading = true;
      this.inventory = [];
    }

    const offset = next ? this.inventory.length : 0;

    const data = await this.paginationService.getInventoryPaged(
      { limit: this.pageSize, offset },
      undefined,
      this.filters,
      this.partyId
    );

    const items = data.items as InventoryProduct[];
    this.inventory = next ? [...this.inventory, ...items] : items;
    this.total = data.total;
    this.loading = false;
    this.loading_more = false;
    this.cdr.markForCheck();
  }

  goToMarketplace(): void {
    this.router.navigate(['/search']);
  }

  onFiltersChange(filters: Record<string, unknown>) {
    const status = (filters['status'] as string[] | undefined) ?? [];
    // filter-bar also emits its defaults on init, which initInventory() already loaded.
    if (status.length === this.filters.length && status.every(s => this.filters.includes(s))) return;
    this.filters = [...status];
    this.router.navigate([], { relativeTo: this.route, queryParams: { status: status.length > 0 ? status.join(',') : null }, queryParamsHandling: 'merge', replaceUrl: true });
    this.getInventory(false);
  }

  async next() {
    this.loading_more = true;
    try {
      await this.getInventory(true);
    } finally {
      this.loading_more = false;
      this.cdr.markForCheck();
    }
  }

  onUnsubscribeConfirmResolved(confirmed: boolean) {
    if (confirmed) {
      void this.unsubscribeProduct();
    } else {
      this.unsubscribeModal = false;
    }
  }

  async unsubscribeProduct() {
    const inv = this.prodToUnsubscribe!;
    const orderItem: ModifyOrderItem = {
      id: inv.productOffering!.id,
      action: 'delete',
      productOffering: {
        id: inv.productOffering!.id,
        href: inv.productOffering!.id
      },
      product: {
        id: inv.id,
        productCharacteristic: []
      }
    };
    this.unsubscribeModal = false;
    await this.onModifySubmit(orderItem);
  }

  showUnsubscribeModal(inv: InventoryProduct) {
    this.unsubscribeModal = true;
    this.prodToUnsubscribe = inv;
  }

  get unsubscribeConfirmMessage(): string {
    return this.translate.instant('PRODUCT_INVENTORY._cancel_sub', { name: this.prodToUnsubscribe?.product?.name ?? '' });
  }

  /** Fetches the product spec + offering data needed by the "modify" price-plan drawer. */
  private async loadModifyData(prod: InventoryProduct) {
    this.selectedProduct = prod;

    const spec = await this.api.getProductSpecification(prod.product!.productSpecification!.id!)
    this.selectedProdSpec = spec;

    const prodOff = await this.api.getProductById(prod.productOffering!.id);
    const prodPrices = prodOff.productOfferingPrice;
    const prices: Awaited<ReturnType<ApiServiceService['getProductPrice']>>[] = [];
    if (prodPrices !== undefined) {
      for (const entry of prodPrices) {
        const price = await this.api.getProductPrice(entry.id!);
        prices.push(price);
      }
    }

    this.productOff = {
      id: prodOff.id,
      name: prodOff.name,
      category: prodOff.category,
      description: prodOff.description,
      lastUpdate: prodOff.lastUpdate,
      attachment: spec.attachment,
      productOfferingPrice: prices,
      productSpecification: prodOff.productSpecification,
      productOfferingTerm: prodOff.productOfferingTerm,
      serviceLevelAgreement: prodOff.serviceLevelAgreement,
      version: prodOff.version
    }
  }

  async openModifyFromCard(inv: InventoryProduct) {
    await this.loadModifyData(inv);
    this.isModifyDrawerOpen = true;
    this.cdr.markForCheck();
  }

  async onModifySubmit(orderItem: ModifyOrderItem) {
    this.pendingModifyPayload = orderItem;
    await this.getBilling();
    this.showBillingSelector = true;
    this.cdr.markForCheck();
  }

  async getBilling() {
    this.selectedBillingAddress = null;
    this.billingAddresses = [];
    const data = await this.accountService.getBillingAccount();
    for (const element of data) {
      let isBillSelected = false;
      let email = '';
      let phone = '';
      let phoneType = '';
      let address = {
        city: '',
        country: '',
        postCode: '',
        stateOrProvince: '',
        street: ''
      };
      if (element.contact) {
        for (const item of element.contact[0].contactMedium) {
          if (item.mediumType == 'Email') {
            email = item.characteristic.emailAddress;
          } else if (item.mediumType == 'PostalAddress') {
            address = {
              city: item.characteristic.city,
              country: item.characteristic.country,
              postCode: item.characteristic.postCode,
              stateOrProvince: item.characteristic.stateOrProvince,
              street: item.characteristic.street1
            };
          } else if (item.mediumType == 'TelephoneNumber') {
            phone = item.characteristic.phoneNumber;
            phoneType = item.characteristic.contactType;
          }
          if (item.preferred == true) {
            isBillSelected = true;
          }
        }
      }
      const baddr: billingAccountCart = {
        id: element.id,
        href: element.href,
        name: element.name,
        email: email ?? '',
        postalAddress: address ?? {},
        telephoneNumber: phone ?? '',
        telephoneType: phoneType ?? '',
        selected: isBillSelected
      };
      this.billingAddresses.push(baddr);
      if (isBillSelected) {
        this.selectedBillingAddress = baddr;
      }
    }
    this.cdr.detectChanges();
  }

  onBillingSelected(baddr: billingAccountCart) {
    this.selectedBillingAddress = baddr;
  }

  async confirmModify() {
    if (!this.pendingModifyPayload || !this.selectedBillingAddress) return;

    const productOrder = {
      productOrderItem: [this.pendingModifyPayload],
      relatedParty: [{ id: this.partyId, href: this.partyId, role: environment.BUYER_ROLE }],
      billingAccount: { id: this.selectedBillingAddress.id, href: this.selectedBillingAddress.id },
      priority: '4',
      notificationContact: this.selectedBillingAddress.email
    };

    try {
      const response = await firstValueFrom(this.orderService.postProductOrder(productOrder));
      const redirectUrl = response.headers.get('X-Redirect-URL');

      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else {
        this.showBillingSelector = false;
        this.pendingModifyPayload = null;
        this.notificationService.showSuccess('PRODUCT_INVENTORY._modify_success');
        this.router.navigate([ProductOrdersPaths.root()]);
      }
    } catch (error: unknown) {
      console.error('Error submitting modify order:', error);
      const err = error as HttpErrorResponse;
      const details = err?.error?.error || err?.error?.message || err?.message;
      this.notificationService.showError('PRODUCT_INVENTORY._modify_error', details ? { details } : undefined);
    }
    this.showBillingSelector = false;
    this.cdr.markForCheck();
  }

}
