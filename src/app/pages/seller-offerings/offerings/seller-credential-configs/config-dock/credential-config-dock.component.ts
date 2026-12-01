import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { CredentialConfigActionsComponent } from './credential-config-actions.component';
import { CredentialConfigDetailComponent } from './credential-config-detail.component';

/** The dock of the list of saved credential configurations: the one open in it, with its preview and the actions to edit or delete it. The list owns
 * which one is open (see DockSelectionState). */
@Component({
  selector: 'app-credential-config-dock',
  standalone: true,
  imports: [DockComponent, CredentialConfigActionsComponent, CredentialConfigDetailComponent],
  template: `
    <app-dock [isOpen]="!!config" (closed)="closed.emit()">
      <div dockHeader class="flex min-w-0 items-center gap-3">
        @if (config; as c) {
          <h3 class="truncate text-lg font-bold text-content">{{ c.name }}</h3>
        }
      </div>

      <div dockActions>
        <app-credential-config-actions [config]="config" (changed)="changed.emit()"></app-credential-config-actions>
      </div>

      <app-credential-config-detail [config]="config"></app-credential-config-detail>
    </app-dock>
  `,
})
export class CredentialConfigDockComponent {
  /** The configuration to show; the dock is closed without one. */
  @Input() config?: CredentialConfigTemplate;
  @Output() closed = new EventEmitter<void>();
  /** The configuration was deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();
}
