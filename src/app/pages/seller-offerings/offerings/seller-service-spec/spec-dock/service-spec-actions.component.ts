import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { DatasetService } from 'src/app/services/dataset.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';
import { errorDetail } from '../../seller-product-spec/spec-error';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { serviceSpecKind } from '../service-spec-type';

/** What can be done to a service specification: publish it (a draft) and delete it, and edit it in a new tab, for the actions slot of its
 * dock or, compact, for a row of the list. */
@Component({
    selector: 'app-service-spec-actions',
    imports: [LifecycleActionsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <app-lifecycle-actions [editPath]="spec ? editPath(spec.id ?? '') : undefined" textKey="UPDATE_SERV_SPEC" [itemId]="spec?.id" [busy]="acting" [compact]="compact"
      [canPublish]="spec?.lifecycleStatus === 'Active'"
      [canDelete]="spec?.lifecycleStatus === 'Active' || spec?.lifecycleStatus === 'Launched'"
      (publish)="publish()" (delete)="remove()"></app-lifecycle-actions>
  `
})
export class ServiceSpecActionsComponent {
  private specs = inject(ServiceSpecServiceService);
  private cdr = inject(ChangeDetectorRef);
  private datasets = inject(DatasetService);
  private notifications = inject(NotificationService);

  @Input() spec?: ServiceSpecification;
  /** Only the three dots menu, for a row of a table. */
  @Input() compact = false;
  /** The specification was published or deleted from here: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  acting = false;

  editPath = (id: string) => SellerOfferingsPaths.serviceSpecs.edit(id);

  async publish(): Promise<void> {
    await this.run(
      () => lastValueFrom(this.specs.updateServSpec({ lifecycleStatus: 'Launched' }, this.spec?.id ?? '')),
      'UPDATE_SERV_SPEC._publish_success', 'UPDATE_SERV_SPEC._publish_error');
  }

  async remove(): Promise<void> {
    // A dataset is deleted through the dataset API, which refuses it while a product still sells it
    const isDataset = serviceSpecKind(this.spec) === 'dataset';
    await this.run(
      () => lastValueFrom(isDataset ? this.datasets.remove(this.spec?.id ?? '') : this.specs.deleteServSpec(this.spec?.id ?? '')),
      'UPDATE_SERV_SPEC._delete_success', 'UPDATE_SERV_SPEC._delete_error');
  }

  private async run(action: () => Promise<unknown>, successKey: string, errorKey: string): Promise<void> {
    if (!this.spec) return;
    this.acting = true;
    try {
      await action();
      this.notifications.showSuccess(successKey);
      this.changed.emit();
    } catch (error) {
      console.error('There was an error while changing the service specification!', error);
      this.notifications.showError(errorKey, { details: errorDetail(error) });
    } finally {
      this.acting = false;
      // After an await, outside any event of this view
      this.cdr.markForCheck();
    }
  }
}
