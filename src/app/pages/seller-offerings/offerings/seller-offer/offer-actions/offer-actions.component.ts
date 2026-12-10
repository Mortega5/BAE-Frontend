
import { Component, ChangeDetectorRef, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, ChangeDetectionStrategy, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faArrowUpRightFromSquare, faPenToSquare, faRocketLaunch, faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { offerKindOf, OFFER_KIND_API, OFFER_KIND_DATASET } from 'src/app/models/offer-kind.model';
import { NotificationService } from 'src/app/services/notification.service';
import { OfferLifecycleService } from 'src/app/services/offer-lifecycle.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { placeFixedMenu } from 'src/app/shared/dropdown-panel/fixed-menu-placement';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { DropdownPanelComponent } from 'src/app/shared/dropdown-panel/dropdown-panel.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import type { ProductOffering } from 'src/app/models/tmf/product-catalog';
import { environment } from 'src/environments/environment';

/** What can be done to the offer open in the dock of the offers list: publish it (a draft), see it in the marketplace (once
 * published) and delete it, the last two behind an overflow menu so that deleting is not one stray click away. Meant for the actions slot of the dock header, so it is always in view. */
@Component({
    selector: 'app-offer-actions',
    imports: [RouterLink, TranslatePipe, FaIconComponent, ButtonComponent, ConfirmModalComponent, DropdownPanelComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './offer-actions.component.html'
})
export class OfferActionsComponent implements OnChanges, OnDestroy {
  private api = inject(ApiServiceService);
  private lifecycle = inject(OfferLifecycleService);
  private notifications = inject(NotificationService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private cdr = inject(ChangeDetectorRef);

  @Input() offer?: ProductOffering;
  /** Only the three dots menu, with the publish action inside it too, for a row of a table: no button beside it, and the menu is fixed to the
   * window. The launch check is made when the menu is opened, not for every row. */
  @Input() compact = false;
  /** The offer was published or deleted from here: the list has to reload and the dock to close. */
  @Output() changed = new EventEmitter<'published' | 'deleted'>();

  acting = false;
  showPublishConfirm = false;
  showDeleteConfirm = false;
  menuOpen = false;
  /** With launch validation on, what the proxy says about publishing this draft; the button waits for `allowed`. */
  launchCheck: 'idle' | 'checking' | 'allowed' | 'blocked' = 'idle';
  protected readonly faTrash = faTrash;
  protected readonly faEdit = faPenToSquare;
  protected readonly faPublish = faRocketLaunch;
  /** Where the fixed menu goes (compact): under the dots, or above them when there is no room below. */
  protected menuTop: number | null = null;
  protected menuBottom: number | null = null;
  protected menuRight = 0;
  protected readonly faMarketplace = faArrowUpRightFromSquare;

  get editPath(): string {
    return SellerOfferingsPaths.offers.edit(this.offer!.id!);
  }

  get isDraft(): boolean {
    return this.offer?.lifecycleStatus === 'Active';
  }

  get isPublished(): boolean {
    return this.offer?.lifecycleStatus === 'Launched';
  }

  get canPublish(): boolean {
    return !this.acting && (!environment.LAUNCH_VALIDATION_ENABLED || this.launchCheck === 'allowed');
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['offer']) return;
    this.menuOpen = false;
    this.showPublishConfirm = false;
    this.showDeleteConfirm = false;
    if (!this.compact) this.checkLaunch();
  }

  private async checkLaunch(): Promise<void> {
    const id = this.offer?.id;
    if (!environment.LAUNCH_VALIDATION_ENABLED || !id || !this.isDraft) {
      this.launchCheck = 'idle';
      return;
    }
    this.launchCheck = 'checking';
    const allowed = await this.lifecycle.canBeLaunched(id);
    // The open offer may have changed while the proxy was answering
    if (this.offer?.id === id) this.launchCheck = allowed ? 'allowed' : 'blocked';
    this.cdr.markForCheck();
  }

  toggleMenu(event: Event) {
    // In a table the click has to reach the other menus, which close when it does
    if (!this.compact) event.stopPropagation();
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen && this.compact) {
      const place = placeFixedMenu(event.currentTarget as HTMLElement);
      this.menuTop = place.top;
      this.menuBottom = place.bottom;
      this.menuRight = place.right;
      this.checkLaunch();
      document.addEventListener('scroll', this.closeOnScroll, true);
    }
  }

  /** A fixed menu would stay behind when the table scrolls under it. */
  private readonly closeOnScroll = (): void => {
    this.menuOpen = false;
    document.removeEventListener('scroll', this.closeOnScroll, true);
    this.cdr.markForCheck();
  };

  askDelete() {
    this.menuOpen = false;
    this.showDeleteConfirm = true;
  }

  ngOnDestroy(): void {
    document.removeEventListener('scroll', this.closeOnScroll, true);
  }

  /** Escape closes the menu (the dock leaves it that Escape). */
  @HostListener('document:keydown.escape')
  protected onEscape() {
    this.menuOpen = false;
  }

  /** A click anywhere else closes the menu. */
  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: Event) {
    if (this.menuOpen && !this.host.nativeElement.contains(event.target as Node)) this.menuOpen = false;
  }

  async onPublishResolved(confirmed: boolean) {
    this.showPublishConfirm = false;
    if (!confirmed || !this.offer) return;
    this.acting = true;
    try {
      // A dataset or an API publishes what it sells too, which needs its product specification
      const kind = offerKindOf(this.offer);
      const specId = this.offer.productSpecification?.id;
      const spec = (kind === OFFER_KIND_DATASET || kind === OFFER_KIND_API) && specId
        ? await this.api.getProductSpecification(specId) : undefined;
      await this.lifecycle.publish(this.offer, spec);
      this.notifications.showSuccess('UPDATE_OFFER._publish_success');
      this.changed.emit('published');
    } catch (error: unknown) {
      console.error('There was an error while publishing the offer!', error);
      this.notifications.showError('UPDATE_OFFER._publish_error', { details: this.errorDetail(error) });
    } finally {
      this.acting = false;
      this.cdr.markForCheck();
    }
  }

  async onDeleteResolved(confirmed: boolean) {
    this.showDeleteConfirm = false;
    if (!confirmed || !this.offer) return;
    this.acting = true;
    try {
      await this.lifecycle.delete(this.offer.id!);
      this.notifications.showSuccess('UPDATE_OFFER._delete_success');
      this.changed.emit('deleted');
    } catch (error: unknown) {
      console.error('There was an error while deleting the offer!', error);
      this.notifications.showError('UPDATE_OFFER._delete_error', { details: this.errorDetail(error) });
    } finally {
      this.acting = false;
      this.cdr.markForCheck();
    }
  }

  /** The raw backend detail the toast offers under "view details". */
  private errorDetail(error: unknown): string | undefined {
    const e = error as { error?: { error?: string; message?: string }; message?: string } | undefined;
    return e?.error?.error || e?.error?.message || e?.message || undefined;
  }
}
