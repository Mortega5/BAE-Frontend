import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { lastValueFrom } from 'rxjs';
import { NotificationService } from 'src/app/services/notification.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { UsageServiceService, UsageSpecification } from 'src/app/services/usage-service.service';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';

const DELETED_STATUSES = ['Retired', 'Obsolete'];

/** What can be done to a pay per use metric (usage specification): publish it (a draft) and delete it, and edit it in a new tab, for the actions
 * slot of its dock or, compact, for a row of the list. Deleting is retiring it, and only once no offer uses it (the same check the edit page makes). */
@Component({
    selector: 'app-usage-spec-actions',
    imports: [LifecycleActionsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <app-lifecycle-actions [editPath]="spec ? editPath(spec.id ?? '') : undefined" textKey="USAGE_SPECS" [itemId]="spec?.id" [busy]="acting" [compact]="compact"
      [canPublish]="isDraft" [canDelete]="isDraft || isPublished"
      [deleteMessage]="deleteMessage" [deleteDisabled]="deleteCheck !== 'ok'"
      (publish)="publish()" (deleteOpened)="checkDeletable()" (delete)="remove()"></app-lifecycle-actions>
  `
})
export class UsageSpecActionsComponent {
  private usage = inject(UsageServiceService);
  private cdr = inject(ChangeDetectorRef);
  private api = inject(ApiServiceService);
  private notifications = inject(NotificationService);
  private translate = inject(TranslateService);

  @Input() spec?: UsageSpecification;
  /** Only the three dots menu, for a row of a table. */
  @Input() compact = false;
  /** The usage specification was published or deleted from here: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  acting = false;
  deleteCheck: 'idle' | 'checking' | 'ok' | 'blocked' | 'error' = 'idle';
  private blockingOfferNames = '';

  editPath = (id: string) => SellerOfferingsPaths.usageSpecs.edit(id);

  /** Specs created before lifecycle management have no status; they behave as drafts. */
  get isDraft(): boolean {
    return !!this.spec && (!this.spec.lifecycleStatus || this.spec?.lifecycleStatus === 'Active');
  }

  get isPublished(): boolean {
    return this.spec?.lifecycleStatus === 'Launched';
  }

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
      const offers = await this.api.getOfferingsUsingUsageSpec(id!);
      const blocking = offers.filter(offer => !DELETED_STATUSES.includes(offer?.lifecycleStatus ?? ''));
      if (this.spec?.id !== id) return;
      this.blockingOfferNames = blocking.map(offer => offer.name || offer.id).join(', ');
      this.deleteCheck = blocking.length > 0 ? 'blocked' : 'ok';
    } catch (error) {
      console.error('Could not check which offerings use this usage spec', error);
      if (this.spec?.id === id) this.deleteCheck = 'error';
    } finally {
      // After an await, outside any event of this view
      this.cdr.markForCheck();
    }
  }

  async publish(): Promise<void> {
    await this.change('Launched', 'USAGE_SPECS._publish_success', 'USAGE_SPECS._publish_error');
  }

  async remove(): Promise<void> {
    if (this.deleteCheck !== 'ok') return;
    // Usage specs are never removed: prices may still reference them, so they are retired instead.
    await this.change(this.spec?.lifecycleStatus === 'Launched' ? 'Retired' : 'Obsolete', 'USAGE_SPECS._delete_success', 'USAGE_SPECS._delete_error');
  }

  private async change(lifecycleStatus: string, successKey: string, errorKey: string): Promise<void> {
    if (!this.spec) return;
    this.acting = true;
    try {
      await lastValueFrom(this.usage.updateUsageSpec({ lifecycleStatus }, this.spec.id!));
      this.notifications.showSuccess(successKey);
      this.changed.emit();
    } catch (error: unknown) {
      console.error('There was an error while changing the usage specification!', error);
      const e = error as { error?: { error?: string; message?: string }; message?: string } | undefined;
      this.notifications.showError(errorKey, { details: e?.error?.error || e?.error?.message || e?.message });
    } finally {
      this.acting = false;
      // After an await, outside any event of this view
      this.cdr.markForCheck();
    }
  }
}
