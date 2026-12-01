import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { TemplateBase } from 'src/app/models/template.model';
import { NotificationService } from 'src/app/services/notification.service';
import { TemplateRemover } from 'src/app/services/template-http.service';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';

/** What can be done to a saved template of any kind: edit it in a new tab and delete it, for the actions slot of its dock or, compact, for a row
 * of the list. Deleting does not touch what was already copied from it. The texts are the ones of the kind: `textKey` is its namespace, which has
 * `_delete`, `_delete_confirm_title`/`_message` (with the name), `_delete_success` and `_delete_error`. */
@Component({
  selector: 'app-template-actions',
  standalone: true,
  imports: [LifecycleActionsComponent],
  template: `
    <app-lifecycle-actions [textKey]="textKey" [itemId]="template?.id" [editPath]="template ? editPath(template.id) : undefined" [canDelete]="!!template"
      [compact]="compact" [busy]="acting" [deleteMessage]="deleteMessage" (delete)="remove()"></app-lifecycle-actions>
  `,
})
export class TemplateActionsComponent {
  @Input() template?: TemplateBase;
  /** What deletes it: the service of its kind. */
  @Input({ required: true }) service!: TemplateRemover;
  /** The namespace of the texts of the kind, e.g. `CREDENTIAL_CONFIGS`. */
  @Input({ required: true }) textKey!: string;
  /** The route of the page that edits the template with the id given. */
  @Input({ required: true }) editPath!: (id: string) => string;
  /** Only the three dots menu, for a row of a table. */
  @Input() compact = false;
  /** The template was deleted from here: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  acting = false;

  constructor(
    private notifications: NotificationService,
    private translate: TranslateService,
  ) {}

  /** The text of the delete confirmation, with the name of the template. */
  get deleteMessage(): string {
    return this.translate.instant(`${this.textKey}._delete_confirm_message`, { name: this.template?.name ?? '' });
  }

  async remove(): Promise<void> {
    if (!this.template) return;
    this.acting = true;
    try {
      await this.service.remove(this.template.id);
      this.notifications.showSuccess(`${this.textKey}._delete_success`);
      this.changed.emit();
    } catch (error: any) {
      this.notifications.showError(`${this.textKey}._delete_error`, { details: error?.error?.error || error?.error?.message || error?.message });
    } finally {
      this.acting = false;
    }
  }
}
