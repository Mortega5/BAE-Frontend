import type { ResourceSpecification } from 'src/app/models/tmf/resource-catalog';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { NotificationService } from 'src/app/services/notification.service';
import { ResourceSpecServiceService, ResourceSpecType } from 'src/app/services/resource-spec-service.service';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';
import { errorDetail } from '../../seller-product-spec/spec-error';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';

/** What can be done to a resource specification: publish it (a draft) and delete it, and edit it in a new tab, for the actions slot of its
 * dock or, compact, for a row of the list. */
@Component({
    selector: 'app-resource-spec-actions',
    imports: [LifecycleActionsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <app-lifecycle-actions [editPath]="spec ? editPath(spec.id ?? '') : undefined" textKey="UPDATE_RES_SPEC" [itemId]="spec?.id" [busy]="acting" [compact]="compact"
      [canPublish]="spec?.lifecycleStatus === 'Active'"
      [canDelete]="spec?.lifecycleStatus === 'Active' || spec?.lifecycleStatus === 'Launched'"
      (publish)="publish()" (delete)="remove()"></app-lifecycle-actions>
  `
})
export class ResourceSpecActionsComponent {
  private specs = inject(ResourceSpecServiceService);
  private cdr = inject(ChangeDetectorRef);
  private notifications = inject(NotificationService);

  @Input() spec?: ResourceSpecification;
  /** Only the three dots menu, for a row of a table. */
  @Input() compact = false;
  /** The specification was published or deleted from here: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  acting = false;

  editPath = (id: string) => SellerOfferingsPaths.resourceSpecs.edit(id);

  /** The kind of resource (a plain one, a software one...) the TM Forum has the specification under. */
  private get type(): ResourceSpecType {
    return this.spec?.['@type'] as ResourceSpecType;
  }

  async publish(): Promise<void> {
    await this.run(
      () => lastValueFrom(this.specs.updateResSpec({ lifecycleStatus: 'Launched' }, this.spec?.id ?? '', this.type)),
      'UPDATE_RES_SPEC._publish_success', 'UPDATE_RES_SPEC._publish_error');
  }

  async remove(): Promise<void> {
    await this.run(
      () => lastValueFrom(this.specs.deleteResSpec(this.spec?.id ?? '', this.type)),
      'UPDATE_RES_SPEC._delete_success', 'UPDATE_RES_SPEC._delete_error');
  }

  private async run(action: () => Promise<unknown>, successKey: string, errorKey: string): Promise<void> {
    if (!this.spec) return;
    this.acting = true;
    try {
      await action();
      this.notifications.showSuccess(successKey);
      this.changed.emit();
    } catch (error) {
      console.error('There was an error while changing the resource specification!', error);
      this.notifications.showError(errorKey, { details: errorDetail(error) });
    } finally {
      this.acting = false;
      // After an await, outside any event of this view
      this.cdr.markForCheck();
    }
  }
}
