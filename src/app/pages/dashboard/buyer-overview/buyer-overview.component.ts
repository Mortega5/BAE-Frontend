import { Component, OnDestroy, OnInit, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LoginInfo } from 'src/app/models/interfaces';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { PaginationService } from 'src/app/services/pagination.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { inventoryStatusBadgeVariant, inventoryStatusLabel } from 'src/app/shared/badge/badge.component';
import { environment } from 'src/environments/environment';
import { ProductInventoryPaths } from '../../product-inventory/product-inventory.paths';
import { InventoryProduct } from '../../product-inventory/inventory-product.model';
import type { ProductOffering } from 'src/app/models/tmf/product-catalog';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { ButtonComponent } from '../../../shared/button/button.component';
import { LoadingSpinnerComponent } from '../../../shared/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/empty-state/empty-state.component';
import { TileCardComponent } from '../../../shared/tile-card/tile-card.component';
import { BadgeComponent } from '../../../shared/badge/badge.component';
import { PendingOrdersCardComponent } from '../pending-orders-card/pending-orders-card.component';
import { CardComponent } from '../../../shared/card/card.component';
import { TranslatePipe } from '@ngx-translate/core';
import { LocaleDatePipe } from '../../../shared/pipes/locale-date.pipe';

/** How many latest offers and acquired products the overview shows. */
const NEW_OFFERS = 4;
const ACQUIRED_PRODUCTS = 3;

/** The overview of a user who buys: the marketplace to get new products from, what they have acquired, and their orders
 * that are still pending. */
@Component({
    selector: 'app-buyer-overview',
    templateUrl: './buyer-overview.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, ButtonComponent, LoadingSpinnerComponent, EmptyStateComponent, TileCardComponent, BadgeComponent, PendingOrdersCardComponent, CardComponent, TranslatePipe, LocaleDatePipe]
})
export class BuyerOverviewComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private api = inject(ApiServiceService);
  private paginationService = inject(PaginationService);

  readonly buyerRole = environment.BUYER_ROLE;
  readonly inventoryStatusBadgeVariant = inventoryStatusBadgeVariant;
  readonly inventoryStatusLabel = inventoryStatusLabel;

  partyId = '';
  newOffers: ProductOffering[] = [];
  loadingOffers = true;
  acquired: InventoryProduct[] = [];
  loadingAcquired = true;
  /** Reading the acquired products again, from the refresh button. */
  refreshingAcquired = false;

  private destroy$ = new Subject<void>();

  constructor() {
    this.eventMessage.messages$.pipe(takeUntil(this.destroy$)).subscribe(ev => {
      if (ev.type === 'ChangedSession') {
        this.initPartyInfo();
        void this.loadAcquired();
      }
    });
  }

  ngOnInit(): void {
    this.initPartyInfo();
    void this.loadNewOffers();
    void this.loadAcquired();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initPartyInfo(): void {
    const aux = this.localStorage.getObject('login_items') as LoginInfo;
    this.partyId = aux.logged_as == aux.id
      ? aux.partyId
      : aux.organizations?.find(element => element.id == aux.logged_as)?.partyId as string;
  }

  /** The latest offers of the marketplace. */
  private async loadNewOffers(): Promise<void> {
    this.loadingOffers = true;
    try {
      const page = await this.api.getOfferingsPaged({
        limit: NEW_OFFERS, offset: 0, visibility: 'public', orderBy: 'lastUpdate', orderDirection: 'desc',
      });
      this.newOffers = await this.api.getProductsDetails(page.items);
    } catch (error) {
      console.error('Error reading the latest offers:', error);
      this.newOffers = [];
    } finally {
      this.loadingOffers = false;
      this.cdr.markForCheck();
    }
  }

  /** What the user has acquired and still has: the latest products of their inventory. */
  private async loadAcquired(): Promise<void> {
    this.loadingAcquired = true;
    try {
      this.acquired = await this.readAcquired();
    } finally {
      this.loadingAcquired = false;
      this.cdr.markForCheck();
    }
  }

  private async readAcquired(): Promise<InventoryProduct[]> {
    try {
      const page = await this.paginationService.getInventoryPaged(
        { limit: ACQUIRED_PRODUCTS, offset: 0, orderBy: 'startDate', orderDirection: 'desc' }, undefined, ['active', 'created'], this.partyId);
      return page.items as InventoryProduct[];
    } catch (error) {
      console.error('Error reading the inventory:', error);
      return [];
    }
  }

  /** Reads the acquired products again. The card keeps its content, dimmed under a spinner, so it does not change size. */
  async refreshAcquired(): Promise<void> {
    if (this.refreshingAcquired) return;
    this.refreshingAcquired = true;
    try {
      this.acquired = await this.readAcquired();
    } finally {
      this.refreshingAcquired = false;
      this.cdr.markForCheck();
    }
  }

  getProductImage(prod: InventoryProduct['product']): string {
    const pictures = prod?.attachment?.filter(item => item.attachmentType === 'Picture') ?? [];
    const profile = prod?.attachment?.filter(item => item.name === 'Profile Picture') ?? [];
    const images = profile.length > 0 ? profile : pictures;
    return images.length > 0 ? images[0].url! : 'https://placehold.co/600x400/svg';
  }

  goToMarketplace(): void {
    this.router.navigate(['/search']);
  }

  /** Where the card of an acquired product goes: its own address, with the item it already has so it is not read again. */
  acquiredPath(inv: InventoryProduct): string {
    return ProductInventoryPaths.detail(inv.id!);
  }

  goToInventory(): void {
    this.router.navigate([ProductInventoryPaths.root()]);
  }
}
