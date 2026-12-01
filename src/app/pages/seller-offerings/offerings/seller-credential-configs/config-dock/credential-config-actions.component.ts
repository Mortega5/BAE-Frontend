import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { NotificationService } from 'src/app/services/notification.service';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';

/** What can be done to a saved credential configuration: edit it in a new tab and delete it, for the actions slot of its dock or, compact, for a row
 * of the list. Deleting does not touch what was already copied from it. */
@Component({
  selector: 'app-credential-config-actions',
  standalone: true,
  imports: [LifecycleActionsComponent],
  template: `
    <app-lifecycle-actions textKey="CREDENTIAL_CONFIGS" [itemId]="config?.id" [editPath]="config ? editPath(config.id) : undefined" [canDelete]="!!config"
      [compact]="compact" [busy]="acting" [deleteMessage]="deleteMessage" (delete)="remove()"></app-lifecycle-actions>
  `,
})
export class CredentialConfigActionsComponent {
  @Input() config?: CredentialConfigTemplate;
  /** Only the three dots menu, for a row of a table. */
  @Input() compact = false;
  /** The configuration was deleted from here: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  acting = false;

  constructor(
    private service: CredentialConfigService,
    private notifications: NotificationService,
    private translate: TranslateService,
  ) {}

  editPath = (id: string): string => SellerOfferingsPaths.credentialConfigs.edit(id);

  /** The text of the delete confirmation, with the name of the configuration. */
  get deleteMessage(): string {
    return this.translate.instant('CREDENTIAL_CONFIGS._delete_confirm_message', { name: this.config?.name ?? '' });
  }

  async remove(): Promise<void> {
    if (!this.config) return;
    this.acting = true;
    try {
      await this.service.remove(this.config.id);
      this.notifications.showSuccess('CREDENTIAL_CONFIGS._delete_success');
      this.changed.emit();
    } catch (error: any) {
      this.notifications.showError('CREDENTIAL_CONFIGS._delete_error', { details: error?.error?.error || error?.error?.message || error?.message });
    } finally {
      this.acting = false;
    }
  }
}
