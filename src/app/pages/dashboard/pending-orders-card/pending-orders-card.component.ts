import { Component, Input, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { faCircleCheck, faStickyNote } from '@fortawesome/pro-solid-svg-icons';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LoginInfo } from 'src/app/models/interfaces';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ProductOrderService } from 'src/app/services/product-order-service.service';
import { orderStateBadgeVariant, orderStateLabel } from 'src/app/shared/badge/badge.component';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';
import { OrderDetailsComponent } from 'src/app/shared/order-details/order-details.component';
import { ProductOrdersPaths } from '../../product-orders/product-orders.paths';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { ButtonComponent } from '../../../shared/button/button.component';
import { LoadingSpinnerComponent } from '../../../shared/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/empty-state/empty-state.component';
import type { ProductOrder } from 'src/app/models/tmf/product-order';
import { PaginatedTableComponent as PaginatedTableComponent_1 } from '../../../shared/forms/paginated-table/paginated-table.component';
import { OrderDetailsComponent as OrderDetailsComponent_1 } from '../../../shared/order-details/order-details.component';
import { TranslatePipe } from '@ngx-translate/core';

/** The states of the orders that still have something to do: received and not started, or being treated. The others
 * (completed, failed...) are final. A new order comes without any state at all, which is the most pending of all. */
const ATTENTION_STATES = ['acknowledged', 'inProgress'];
const needsAttention = (order: ProductOrder): boolean => !order.state || ATTENTION_STATES.includes(order.state);

/** How many of the latest orders are looked through. The server cannot be asked for the orders that have no state, so
 * they are told apart here; the ones that are pending are, by nature, among the latest. */
const ORDERS_LOOKED_THROUGH = 100;

/** The orders of the user that are still pending, as the provider who receives them or as the customer who made them
 * (`role`): a table of them, the latest first, each opening its detail in a modal and its conversation in a drawer. */
@Component({
    selector: 'app-pending-orders-card',
    templateUrl: './pending-orders-card.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, ButtonComponent, LoadingSpinnerComponent, EmptyStateComponent, PaginatedTableComponent_1, OrderDetailsComponent_1, TranslatePipe]
})
export class PendingOrdersCardComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private orderService = inject(ProductOrderService);

  /** The role the user acts as in these orders (the configured seller or buyer role). */
  @Input({ required: true }) role!: string;
  /** i18n keys of the texts of the card. */
  @Input() title = 'WORKSPACE._pending_orders';
  @Input() subtitle = 'WORKSPACE._pending_orders_subtitle';
  @Input() emptyHeading = 'WORKSPACE._pending_all_clear';
  @Input() emptyDescription = 'WORKSPACE._pending_all_clear_desc';
  @Input() allOrdersLabel = 'WORKSPACE._view_all_orders';

  partyId = '';
  /** The orders that are pending, the latest first; null until read. */
  private pendingOrders: ProductOrder[] | null = null;
  /** How many are pending; null until read. */
  pending: number | null = null;
  /** Reading them again, from the refresh button. */
  refreshing = false;

  readonly checkIcon = faCircleCheck;
  readonly pageSizeOptions = [5];

  @ViewChild('ordersTable') private ordersTable?: PaginatedTableComponent<ProductOrder>;
  @ViewChild(OrderDetailsComponent) private orderDetails?: OrderDetailsComponent;

  private destroy$ = new Subject<void>();

  readonly orderColumns: TableColumn<ProductOrder>[] = [
    { header: 'PRODUCT_INVENTORY._order_id', getValue: item => item.id!.slice(-36), hideOnMobile: true },
    {
      header: 'PRODUCT_INVENTORY._status', type: 'status-badge', getValue: item => orderStateLabel(item.state),
      getStatus: item => orderStateBadgeVariant(item.state!), width: 'w-[180px]',
    },
    { header: 'PRODUCT_ORDERS._date', type: 'date', getValue: item => item.orderDate },
    {
      header: 'PRODUCT_ORDERS._actions', type: 'actions', width: 'w-[100px]',
      actions: [{ icon: faStickyNote, tooltip: 'PRODUCT_ORDERS._show_notes', dataCy: 'orderNotesButton', onClick: item => this.orderDetails?.openNotes(item) }],
    },
  ];

  constructor() {
    this.eventMessage.messages$.pipe(takeUntil(this.destroy$)).subscribe(ev => {
      if (ev.type === 'ChangedSession') {
        this.init();
      }
    });
  }

  ngOnInit(): void {
    this.init();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get countsLoaded(): boolean {
    return this.pending !== null;
  }

  private init(): void {
    const aux = this.localStorage.getObject('login_items') as LoginInfo;
    this.partyId = aux.logged_as == aux.id
      ? aux.partyId
      : aux.organizations?.find(element => element.id == aux.logged_as)?.partyId as string;
    this.pending = null;
    this.cdr.markForCheck();
    void this.loadPending().then(() => this.ordersTable?.refresh(true));
  }

  /** Reads the latest orders once and keeps the ones that are pending, in the order they were read: the latest first. The
   * table pages through what is kept. */
  private async loadPending(): Promise<void> {
    try {
      const page = await this.orderService.getProductOrdersPaged(
        { limit: ORDERS_LOOKED_THROUGH, offset: 0, orderBy: 'orderDate', orderDirection: 'desc' }, undefined, [], this.partyId, this.role);
      this.pendingOrders = page.items.filter(needsAttention);
    } catch (error) {
      console.error('Error reading the pending orders:', error);
      this.pendingOrders = [];
    }
    this.pending = this.pendingOrders.length;
    this.cdr.markForCheck();
  }

  fetchOrders = async (params: PageRequest): Promise<PageResult<ProductOrder>> => {
    const orders = this.pendingOrders ?? [];
    return { items: orders.slice(params.offset, params.offset + params.limit), total: orders.length };
  };

  /** Reads the orders again. The card keeps its content, dimmed under a spinner, so it does not change size. */
  async refresh(): Promise<void> {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      await this.loadPending();
      this.ordersTable?.refresh(true);
    } finally {
      this.refreshing = false;
      this.cdr.markForCheck();
    }
  }

  /** The order in its modal, right here. */
  openOrder(order: ProductOrder): void {
    this.orderDetails?.openDetails(order);
  }

  /** An order moved along from its modal: the orders are read again, and the table with them. */
  async onOrderUpdated(): Promise<void> {
    await this.loadPending();
    this.ordersTable?.refresh();
  }

  goToOrders(): void {
    this.router.navigate([ProductOrdersPaths.orders()], { queryParams: { role: this.role } });
  }
}
