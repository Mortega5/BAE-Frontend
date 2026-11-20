import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { lastValueFrom } from 'rxjs';
import { DatasetService } from 'src/app/services/dataset.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { BadgeComponent, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';
import { serviceSpecKind } from '../service-spec-type';
import { ServiceSpecDetailComponent } from './service-spec-detail.component';

/** The dock of the list of service specifications: the one open in it, with its detail and the actions to publish or delete it. The list
 * owns which one is open (see DockSelectionState). */
@Component({
  selector: 'app-service-spec-dock',
  standalone: true,
  imports: [TranslateModule, BadgeComponent, DockComponent, LifecycleActionsComponent, ServiceSpecDetailComponent],
  template: `
    <app-dock [isOpen]="!!spec" (closed)="closed.emit()">
      <div dockHeader class="flex min-w-0 items-center gap-3">
        @if (spec; as s) {
          <h3 class="truncate text-lg font-bold text-content">{{ s.name }}</h3>
          <bae-badge class="shrink-0" variant="status" [status]="statusVariant(s)" [label]="statusLabel(s) | translate"></bae-badge>
        }
      </div>

      <div dockActions>
        <app-lifecycle-actions [editPath]="spec ? editPath(spec.id) : undefined" textKey="UPDATE_SERV_SPEC" [itemId]="spec?.id" [busy]="acting"
          [canPublish]="spec?.lifecycleStatus === 'Active'"
          [canDelete]="spec?.lifecycleStatus === 'Active' || spec?.lifecycleStatus === 'Launched'"
          (publish)="publish()" (delete)="remove()"></app-lifecycle-actions>
      </div>

      <app-service-spec-detail [spec]="spec"></app-service-spec-detail>
    </app-dock>
  `,
})
export class ServiceSpecDockComponent {
  /** The specification to show; the dock is closed without one. */
  @Input() spec?: any;
  @Output() closed = new EventEmitter<void>();
  /** The specification was published or deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  acting = false;

  constructor(
    private specs: ServiceSpecServiceService,
    private datasets: DatasetService,
    private notifications: NotificationService,
  ) { }

  editPath = (id: string) => SellerOfferingsPaths.serviceSpecs.edit(id);
  statusVariant = (spec: any) => lifecycleStatusBadgeVariant(spec?.lifecycleStatus ?? '');
  statusLabel = (spec: any) => lifecycleStatusLabel(spec?.lifecycleStatus ?? '');

  async publish(): Promise<void> {
    await this.run(
      () => lastValueFrom(this.specs.updateServSpec({ lifecycleStatus: 'Launched' }, this.spec.id)),
      'UPDATE_SERV_SPEC._publish_success', 'UPDATE_SERV_SPEC._publish_error');
  }

  async remove(): Promise<void> {
    // A dataset is deleted through the dataset API, which refuses it while a product still sells it
    const isDataset = serviceSpecKind(this.spec) === 'dataset';
    await this.run(
      () => lastValueFrom(isDataset ? this.datasets.remove(this.spec.id) : this.specs.deleteServSpec(this.spec.id)),
      'UPDATE_SERV_SPEC._delete_success', 'UPDATE_SERV_SPEC._delete_error');
  }

  private async run(action: () => Promise<unknown>, successKey: string, errorKey: string): Promise<void> {
    if (!this.spec) return;
    this.acting = true;
    try {
      await action();
      this.notifications.showSuccess(successKey);
      this.changed.emit();
    } catch (error: any) {
      console.error('There was an error while changing the service specification!', error);
      this.notifications.showError(errorKey, { details: error?.error?.error || error?.error?.message || error?.message });
    } finally {
      this.acting = false;
    }
  }
}
