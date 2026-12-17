import { Location, NgClass } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CharacteristicLike, CharacteristicRow, characteristicValueText } from 'src/app/models/product-characteristics';
import { InventoryItem, ProductInventoryServiceService } from 'src/app/services/product-inventory-service.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { NotificationService } from 'src/app/services/notification.service';
import { Subject, takeUntil } from 'rxjs';
import { InventoryState, RESOURCE_STATES, SERVICE_STATES } from '../inventory-states';
import { ProductInventoryPaths } from '../product-inventory.paths';
import { ButtonComponent } from '../../../shared/button/button.component';
import { LoadingSpinnerComponent } from '../../../shared/loading-spinner/loading-spinner.component';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { EmptyStateComponent } from '../../../shared/empty-state/empty-state.component';
import { BadgeComponent } from '../../../shared/badge/badge.component';
import { MarkdownComponent } from 'ngx-markdown';
import { TranslatePipe } from '@ngx-translate/core';
import { LocaleDatePipe } from '../../../shared/pipes/locale-date.pipe';

export type InventoryItemKind = 'service' | 'resource';

/** The detail of a service or a resource of the inventory, at its own address (`services/:id`, `resources/:id`): the route
 * says which of the two it is. Coming from the list, the item it already has goes along, so it is not read again; opened by
 * its address, it is read by its id. */
@Component({
    selector: 'app-inventory-item-detail',
    templateUrl: './inventory-item-detail.component.html',
    styleUrl: './inventory-item-detail.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ButtonComponent, LoadingSpinnerComponent, ContentCardComponent, EmptyStateComponent, BadgeComponent, MarkdownComponent, NgClass, TranslatePipe, LocaleDatePipe]
})
export class InventoryItemDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private cdr = inject(ChangeDetectorRef);
  private inventoryService = inject(ProductInventoryServiceService);
  private notificationService = inject(NotificationService);
  private eventMessage = inject(EventMessageService);

  kind: InventoryItemKind = 'service';
  id = '';
  item: InventoryItem | undefined;
  loading = true;
  notFound = false;
  idCopied = false;

  constructor() {
    // The item belongs to the organization the user was acting as: with another one it is no longer theirs to see
    this.eventMessage.messages$.pipe(takeUntil(this.destroy$)).subscribe(event => {
      if (event.type === 'ChangedSession') this.router.navigate([this.listPath]);
    });
  }

  private destroy$ = new Subject<void>();

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** The list of its kind. */
  private get listPath(): string {
    return this.kind === 'resource' ? ProductInventoryPaths.resources() : ProductInventoryPaths.services();
  }

  async ngOnInit(): Promise<void> {
    this.kind = this.route.snapshot.data['kind'] === 'resource' ? 'resource' : 'service';
    this.id = this.route.snapshot.paramMap.get('id') ?? '';
    const handedOver = history.state?.item as InventoryItem | undefined;
    const usingHandedOver = !!handedOver && String(handedOver.id) === this.id;
    try {
      this.item = usingHandedOver ? handedOver : await this.read();
    } catch (error) {
      console.error(`Error reading the ${this.kind} of the inventory:`, error);
      this.notFound = true;
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
    // What was handed over is a copy that may be old (the browser keeps it when the page is reloaded): it is what is shown
    // first, and the item is read again meanwhile
    if (usingHandedOver) {
      try {
        const fresh = await this.read();
        if (fresh?.id && String(fresh.id) === this.id) {
          this.item = fresh;
          this.cdr.detectChanges();
        }
      } catch { /* the copy stays */ }
    }
  }

  private read(): Promise<InventoryItem> {
    return this.kind === 'resource' ? this.inventoryService.getResourceItem(this.id) : this.inventoryService.getServiceItem(this.id);
  }

  /** The state of the item, as the lists show it. */
  get state(): InventoryState | undefined {
    const states = this.kind === 'resource' ? RESOURCE_STATES : SERVICE_STATES;
    const value = this.kind === 'resource' ? this.item?.resourceStatus : this.item?.state;
    return states.find(state => state.value === value);
  }

  get stateValue(): string | undefined {
    return this.kind === 'resource' ? this.item?.resourceStatus : this.item?.state;
  }

  get startDate(): string | undefined {
    return (this.kind === 'resource' ? this.item?.['startOperatingDate'] : this.item?.startDate) as string | undefined;
  }

  /** Its characteristics, each with its value and unit. */
  get characteristics(): CharacteristicRow[] {
    const chars = ((this.kind === 'resource' ? this.item?.['resourceCharacteristic'] : this.item?.['serviceCharacteristic']) ?? []) as CharacteristicLike[];
    return chars
      .filter(char => char?.name)
      .map(char => {
        const text = characteristicValueText(char);
        return { name: char.name!, description: char.description, values: text === '' ? [] : [text] };
      });
  }

  get titleKey(): string {
    return this.kind === 'resource' ? 'PRODUCT_INVENTORY._res_details' : 'PRODUCT_INVENTORY._serv_details';
  }

  hasLongWord(str: string | undefined, threshold = 20): boolean {
    return !!str && str.split(/\s+/).some(word => word.length > threshold);
  }

  /** Back to where the user came from; with no previous page in the app (opened by its address) to the list of its kind. */
  back(): void {
    if (this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
    } else {
      this.router.navigate([this.listPath]);
    }
  }

  async copyId(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.item?.id ?? this.id);
      this.idCopied = true;
      setTimeout(() => { this.idCopied = false; this.cdr.markForCheck(); }, 2000);
    } catch {
      this.notificationService.showError('PRODUCT_INVENTORY._id_copy_error');
    }
  }
}
