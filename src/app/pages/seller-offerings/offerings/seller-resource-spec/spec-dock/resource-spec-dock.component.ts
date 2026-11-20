import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { lastValueFrom } from 'rxjs';
import { NotificationService } from 'src/app/services/notification.service';
import { ResourceSpecServiceService, ResourceSpecType } from 'src/app/services/resource-spec-service.service';
import { BadgeComponent, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';
import { ResourceSpecDetailComponent } from './resource-spec-detail.component';

/** The dock of the list of resource specifications: the one open in it, with its detail and the actions to publish or delete it. The list
 * owns which one is open (see DockSelectionState). */
@Component({
  selector: 'app-resource-spec-dock',
  standalone: true,
  imports: [TranslateModule, BadgeComponent, DockComponent, LifecycleActionsComponent, ResourceSpecDetailComponent],
  template: `
    <app-dock [isOpen]="!!spec" (closed)="closed.emit()">
      <div dockHeader class="flex min-w-0 items-center gap-3">
        @if (spec; as s) {
          <h3 class="truncate text-lg font-bold text-content">{{ s.name }}</h3>
          <bae-badge class="shrink-0" variant="status" [status]="statusVariant(s)" [label]="statusLabel(s) | translate"></bae-badge>
        }
      </div>

      <div dockActions>
        <app-lifecycle-actions [editPath]="spec ? editPath(spec.id) : undefined" textKey="UPDATE_RES_SPEC" [itemId]="spec?.id" [busy]="acting"
          [canPublish]="spec?.lifecycleStatus === 'Active'"
          [canDelete]="spec?.lifecycleStatus === 'Active' || spec?.lifecycleStatus === 'Launched'"
          (publish)="publish()" (delete)="remove()"></app-lifecycle-actions>
      </div>

      <app-resource-spec-detail [spec]="spec"></app-resource-spec-detail>
    </app-dock>
  `,
})
export class ResourceSpecDockComponent {
  /** The specification to show; the dock is closed without one. */
  @Input() spec?: any;
  @Output() closed = new EventEmitter<void>();
  /** The specification was published or deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  acting = false;

  constructor(
    private specs: ResourceSpecServiceService,
    private notifications: NotificationService,
  ) { }

  editPath = (id: string) => SellerOfferingsPaths.resourceSpecs.edit(id);
  statusVariant = (spec: any) => lifecycleStatusBadgeVariant(spec?.lifecycleStatus ?? '');
  statusLabel = (spec: any) => lifecycleStatusLabel(spec?.lifecycleStatus ?? '');

  /** The kind of resource (a plain one, a software one...) the TM Forum has the specification under. */
  private get type(): ResourceSpecType {
    return this.spec?.['@type'] as ResourceSpecType;
  }

  async publish(): Promise<void> {
    await this.run(
      () => lastValueFrom(this.specs.updateResSpec({ lifecycleStatus: 'Launched' }, this.spec.id, this.type)),
      'UPDATE_RES_SPEC._publish_success', 'UPDATE_RES_SPEC._publish_error');
  }

  async remove(): Promise<void> {
    await this.run(
      () => lastValueFrom(this.specs.deleteResSpec(this.spec.id, this.type)),
      'UPDATE_RES_SPEC._delete_success', 'UPDATE_RES_SPEC._delete_error');
  }

  private async run(action: () => Promise<unknown>, successKey: string, errorKey: string): Promise<void> {
    if (!this.spec) return;
    this.acting = true;
    try {
      await action();
      this.notifications.showSuccess(successKey);
      this.changed.emit();
    } catch (error: any) {
      console.error('There was an error while changing the resource specification!', error);
      this.notifications.showError(errorKey, { details: error?.error?.error || error?.error?.message || error?.message });
    } finally {
      this.acting = false;
    }
  }
}
