import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { UsageSpecification } from 'src/app/services/usage-service.service';
import { TranslatePipe } from '@ngx-translate/core';
import { BadgeComponent, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { UsageSpecActionsComponent } from './usage-spec-actions.component';
import { UsageSpecDetailComponent } from './usage-spec-detail.component';

/** The dock of the list of pay per use metrics (usage specifications): the one open in it, with its detail and the actions to publish or
 * delete it. The list owns which one is open (see DockSelectionState). */
@Component({
    selector: 'app-usage-spec-dock',
    imports: [TranslatePipe, BadgeComponent, DockComponent, UsageSpecActionsComponent, UsageSpecDetailComponent],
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
        <app-usage-spec-actions [spec]="spec" (changed)="changed.emit()"></app-usage-spec-actions>
      </div>

      <app-usage-spec-detail [spec]="spec"></app-usage-spec-detail>
    </app-dock>
  `
})
export class UsageSpecDockComponent {
  /** The usage specification to show; the dock is closed without one. */
  @Input() spec?: UsageSpecification;
  @Output() closed = new EventEmitter<void>();
  /** The usage specification was published or deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  statusVariant = (spec?: UsageSpecification) => lifecycleStatusBadgeVariant(spec?.lifecycleStatus || 'Active');
  statusLabel = (spec?: UsageSpecification) => lifecycleStatusLabel(spec?.lifecycleStatus || 'Active');
}
