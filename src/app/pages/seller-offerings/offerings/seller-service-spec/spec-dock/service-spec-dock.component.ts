import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { BadgeComponent, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { ServiceSpecActionsComponent } from './service-spec-actions.component';
import { ServiceSpecDetailComponent } from './service-spec-detail.component';

/** The dock of the list of service specifications: the one open in it, with its detail and the actions to publish or delete it. The list
 * owns which one is open (see DockSelectionState). */
@Component({
    selector: 'app-service-spec-dock',
    imports: [TranslatePipe, BadgeComponent, DockComponent, ServiceSpecActionsComponent, ServiceSpecDetailComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <app-dock [isOpen]="!!spec" (closed)="closed.emit()">
      <div dockHeader class="flex min-w-0 items-center gap-3">
        @if (spec; as s) {
          <h3 class="truncate text-lg font-bold text-content">{{ s.name }}</h3>
          <bae-badge class="shrink-0" variant="status" [status]="statusVariant(s)" [label]="statusLabel(s) | translate"></bae-badge>
        }
      </div>

      <div dockActions>
        <app-service-spec-actions [spec]="spec" (changed)="changed.emit()"></app-service-spec-actions>
      </div>

      <app-service-spec-detail [spec]="spec"></app-service-spec-detail>
    </app-dock>
  `
})
export class ServiceSpecDockComponent {
  /** The specification to show; the dock is closed without one. */
  @Input() spec?: ServiceSpecification;
  @Output() closed = new EventEmitter<void>();
  /** The specification was published or deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  statusVariant = (spec?: ServiceSpecification) => lifecycleStatusBadgeVariant(spec?.lifecycleStatus ?? '');
  statusLabel = (spec?: ServiceSpecification) => lifecycleStatusLabel(spec?.lifecycleStatus ?? '');
}
