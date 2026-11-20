import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { lastValueFrom } from 'rxjs';
import { NotificationService } from 'src/app/services/notification.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { UsageServiceService } from 'src/app/services/usage-service.service';
import { BadgeComponent, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';
import { UsageSpecDetailComponent } from './usage-spec-detail.component';

const DELETED_STATUSES = ['Retired', 'Obsolete'];

/** The dock of the list of pay per use metrics (usage specifications): the one open in it, with its detail and the actions to publish or
 * delete it. Deleting is retiring it, and only once no offer uses it (the same check the edit page makes). The list owns which one is open
 * (see DockSelectionState). */
@Component({
  selector: 'app-usage-spec-dock',
  standalone: true,
  imports: [TranslateModule, BadgeComponent, DockComponent, LifecycleActionsComponent, UsageSpecDetailComponent],
  template: `
    <app-dock [isOpen]="!!spec" (closed)="closed.emit()">
      <div dockHeader class="flex min-w-0 items-center gap-3">
        @if (spec; as s) {
          <h3 class="truncate text-lg font-bold text-content">{{ s.name }}</h3>
          <bae-badge class="shrink-0" variant="status" [status]="statusVariant(s)" [label]="statusLabel(s) | translate"></bae-badge>
        }
      </div>

      <div dockActions>
        <app-lifecycle-actions [editPath]="spec ? editPath(spec.id) : undefined" textKey="USAGE_SPECS" [itemId]="spec?.id" [busy]="acting"
          [canPublish]="isDraft" [canDelete]="isDraft || isPublished"
          [deleteMessage]="deleteMessage" [deleteDisabled]="deleteCheck !== 'ok'"
          (publish)="publish()" (deleteOpened)="checkDeletable()" (delete)="remove()"></app-lifecycle-actions>
      </div>

      <app-usage-spec-detail [spec]="spec"></app-usage-spec-detail>
    </app-dock>
  `,
})
export class UsageSpecDockComponent {
  /** The usage specification to show; the dock is closed without one. */
  @Input() spec?: any;
  @Output() closed = new EventEmitter<void>();
  /** The usage specification was published or deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  acting = false;
  deleteCheck: 'idle' | 'checking' | 'ok' | 'blocked' | 'error' = 'idle';
  private blockingOfferNames = '';

  constructor(
    private usage: UsageServiceService,
    private api: ApiServiceService,
    private notifications: NotificationService,
    private translate: TranslateService,
  ) { }

  /** Specs created before lifecycle management have no status; they behave as drafts. */
  get isDraft(): boolean {
    return !!this.spec && (!this.spec.lifecycleStatus || this.spec.lifecycleStatus === 'Active');
  }

  get isPublished(): boolean {
    return this.spec?.lifecycleStatus === 'Launched';
  }

  editPath = (id: string) => SellerOfferingsPaths.usageSpecs.edit(id);
  statusVariant = (spec: any) => lifecycleStatusBadgeVariant(spec?.lifecycleStatus || 'Active');
  statusLabel = (spec: any) => lifecycleStatusLabel(spec?.lifecycleStatus || 'Active');

  get deleteMessage(): string {
    switch (this.deleteCheck) {
      case 'checking': return 'USAGE_SPECS._delete_checking';
      case 'error': return 'USAGE_SPECS._delete_check_error';
      case 'blocked': return this.translate.instant('USAGE_SPECS._delete_blocked', { offers: this.blockingOfferNames });
      default: return this.translate.instant('USAGE_SPECS._delete_confirm_message', { name: this.spec?.name ?? '' });
    }
  }

  async checkDeletable(): Promise<void> {
    const id = this.spec?.id;
    this.deleteCheck = 'checking';
    try {
      const offers = await this.api.getOfferingsUsingUsageSpec(id);
      const blocking = offers.filter(offer => !DELETED_STATUSES.includes(offer?.lifecycleStatus));
      if (this.spec?.id !== id) return;
      this.blockingOfferNames = blocking.map(offer => offer.name || offer.id).join(', ');
      this.deleteCheck = blocking.length > 0 ? 'blocked' : 'ok';
    } catch (error) {
      console.error('Could not check which offerings use this usage spec', error);
      if (this.spec?.id === id) this.deleteCheck = 'error';
    }
  }

  async publish(): Promise<void> {
    await this.change('Launched', 'USAGE_SPECS._publish_success', 'USAGE_SPECS._publish_error');
  }

  async remove(): Promise<void> {
    if (this.deleteCheck !== 'ok') return;
    // Usage specs are never removed: prices may still reference them, so they are retired instead.
    await this.change(this.spec.lifecycleStatus === 'Launched' ? 'Retired' : 'Obsolete', 'USAGE_SPECS._delete_success', 'USAGE_SPECS._delete_error');
  }

  private async change(lifecycleStatus: string, successKey: string, errorKey: string): Promise<void> {
    if (!this.spec) return;
    this.acting = true;
    try {
      await lastValueFrom(this.usage.updateUsageSpec({ lifecycleStatus }, this.spec.id));
      this.notifications.showSuccess(successKey);
      this.changed.emit();
    } catch (error: any) {
      console.error('There was an error while changing the usage specification!', error);
      this.notifications.showError(errorKey, { details: error?.error?.error || error?.error?.message || error?.message });
    } finally {
      this.acting = false;
    }
  }
}
