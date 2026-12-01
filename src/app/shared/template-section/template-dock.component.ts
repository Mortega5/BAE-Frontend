import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TemplateBase } from 'src/app/models/template.model';
import { TemplateRemover } from 'src/app/services/template-http.service';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { TemplateActionsComponent } from './template-actions.component';

/** The dock of the list of saved templates of any kind: the one open in it, with its name, the actions to edit or delete it and, as its content,
 * the preview that the kind gives (`<app-template-dock><my-preview /></app-template-dock>`). The list owns which one is open (see DockSelectionState). */
@Component({
  selector: 'app-template-dock',
  standalone: true,
  imports: [DockComponent, TemplateActionsComponent],
  template: `
    <app-dock [isOpen]="!!template" (closed)="closed.emit()">
      <div dockHeader class="flex min-w-0 items-center gap-3">
        @if (template; as t) {
          <h3 class="truncate text-lg font-bold text-content">{{ t.name }}</h3>
        }
      </div>

      <div dockActions>
        <app-template-actions [template]="template" [service]="service" [textKey]="textKey" [editPath]="editPath"
          (changed)="changed.emit()"></app-template-actions>
      </div>

      <ng-content></ng-content>
    </app-dock>
  `,
})
export class TemplateDockComponent {
  /** The template to show; the dock is closed without one. */
  @Input() template?: TemplateBase;
  @Input({ required: true }) service!: TemplateRemover;
  @Input({ required: true }) textKey!: string;
  @Input({ required: true }) editPath!: (id: string) => string;
  @Output() closed = new EventEmitter<void>();
  /** The template was deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();
}
