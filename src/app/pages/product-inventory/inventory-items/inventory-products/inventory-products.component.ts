import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { faBoxOpen, faSwatchbook } from "@fortawesome/pro-solid-svg-icons";
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { Subject, firstValueFrom } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { billingAccountCart } from 'src/app/models/interfaces';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { components } from "src/app/models/product-catalog";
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
type ProductOffering = components["schemas"]["ProductOffering"];

/** The states a product of the inventory can be filtered by. */
const INVENTORY_STATUSES = ['created', 'active', 'suspended', 'terminated'];

@Component({
    selector: 'inventory-products',
    templateUrl: './inventory-products.component.html',
    styleUrl: './inventory-products.component.css',
    changeDetection: ChangeDetectionStrategy.Eager,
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



  inventory: any[] = [];
  partyId: any = '';
  loading = false;
  unsubscribeModal = false;
  prodToUnsubscribe: any;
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
  selectedProduct: any;
  productOff: any;

  private destroy$ = new Subject<void>();

  isModifyDrawerOpen = false;
  selectedProdSpec: any;
  billingAddresses: billingAccountCart[] = [];
  selectedBillingAddress: any = null;
  showBillingSelector = false;
  pendingModifyPayload: any = null;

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
        const loggedOrg = aux.organizations.find((element: { id: any; }) => element.id == aux.logged_as)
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

  getProductImage(prod: ProductOffering) {
    let images: any[] = []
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
  detailPath(inv: any): string {
    return ProductInventoryPaths.detail(inv.id);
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

    this.inventory = next ? [...this.inventory, ...data.items] : data.items;
    this.total = data.total;
    this.loading = false;
    this.loading_more = false;
  }

  goToMarketplace(): void {
    this.router.navigate(['/search']);
  }

  onFiltersChange(filters: Record<string, any>) {
    const status: string[] = filters['status'] ?? [];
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
    const inv = this.prodToUnsubscribe;
    const orderItem: any = {
      id: inv.productOffering.id,
      action: 'delete',
      productOffering: {
        id: inv.productOffering.id,
        href: inv.productOffering.id
      },
      product: {
        id: inv.id,
        productCharacteristic: []
      }
    };
    this.unsubscribeModal = false;
    await this.onModifySubmit(orderItem);
  }

  showUnsubscribeModal(inv: any) {
    this.unsubscribeModal = true;
    this.prodToUnsubscribe = inv;
  }

  get unsubscribeConfirmMessage(): string {
    return this.translate.instant('PRODUCT_INVENTORY._cancel_sub', { name: this.prodToUnsubscribe?.product?.name ?? '' });
  }

  /** Fetches the product spec + offering data needed by the "modify" price-plan drawer. */
  private async loadModifyData(prod: any) {
    this.selectedProduct = prod;

    const spec = await this.api.getProductSpecification(this.selectedProduct.product.productSpecification.id)
    this.selectedProdSpec = spec;

    const prodOff = await this.api.getProductById(this.selectedProduct.productOffering.id);
    const prodPrices: any[] | undefined = prodOff.productOfferingPrice;
    const prices: any[] = [];
    if (prodPrices !== undefined) {
      for (let j = 0; j < prodPrices.length; j++) {
        const price = await this.api.getProductPrice(prodPrices[j].id);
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

  async openModifyFromCard(inv: any) {
    await this.loadModifyData(inv);
    this.isModifyDrawerOpen = true;
  }

  async onModifySubmit(orderItem: any) {
    this.pendingModifyPayload = orderItem;
    await this.getBilling();
    this.showBillingSelector = true;
  }

  async getBilling() {
    this.selectedBillingAddress = null;
    this.billingAddresses = [];
    const data = await this.accountService.getBillingAccount();
    for (let i = 0; i < data.length; i++) {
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
      if (data[i].contact) {
        for (let j = 0; j < data[i].contact[0].contactMedium.length; j++) {
          if (data[i].contact[0].contactMedium[j].mediumType == 'Email') {
            email = data[i].contact[0].contactMedium[j].characteristic.emailAddress;
          } else if (data[i].contact[0].contactMedium[j].mediumType == 'PostalAddress') {
            address = {
              city: data[i].contact[0].contactMedium[j].characteristic.city,
              country: data[i].contact[0].contactMedium[j].characteristic.country,
              postCode: data[i].contact[0].contactMedium[j].characteristic.postCode,
              stateOrProvince: data[i].contact[0].contactMedium[j].characteristic.stateOrProvince,
              street: data[i].contact[0].contactMedium[j].characteristic.street1
            };
          } else if (data[i].contact[0].contactMedium[j].mediumType == 'TelephoneNumber') {
            phone = data[i].contact[0].contactMedium[j].characteristic.phoneNumber;
            phoneType = data[i].contact[0].contactMedium[j].characteristic.contactType;
          }
          if (data[i].contact[0].contactMedium[j].preferred == true) {
            isBillSelected = true;
          }
        }
      }
      const baddr: billingAccountCart = {
        id: data[i].id,
        href: data[i].href,
        name: data[i].name,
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
    } catch (error: any) {
      console.error('Error submitting modify order:', error);
      const details = error?.error?.error || error?.error?.message || error?.message;
      this.notificationService.showError('PRODUCT_INVENTORY._modify_error', details ? { details } : undefined);
    }
    this.showBillingSelector = false;
  }

}
