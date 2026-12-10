import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { NotificationService, NotificationType } from '../../services/notification.service';

import { IconComponent } from 'src/app/shared/icon/icon.component';
const NOTIFICATION_ICONS: Record<NotificationType, AppIconName> = {
  success: 'circle-check',
  info: 'info-circle',
  warning: 'alert-triangle',
  error: 'circle-x',
};

@Component({
    selector: 'app-notification',
    imports: [IconComponent, CommonModule, TranslatePipe],
    templateUrl: './notification.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './notification.component.scss'
})
export class NotificationComponent {
  notificationService = inject(NotificationService);


  /** Ids of notifications whose error details are currently expanded. Purely
   * view state (not part of NotificationService's model) — expanding one also
   * pauses its auto-dismiss timer via notificationService.pauseTimer(). */
  private expandedIds = new Set<number>();

  protected icon(type: NotificationType): AppIconName {
    return NOTIFICATION_ICONS[type];
  }

  protected isExpanded(id: number): boolean {
    return this.expandedIds.has(id);
  }

  protected toggleDetails(id: number): void {
    if (this.expandedIds.has(id)) {
      this.expandedIds.delete(id);
    } else {
      this.expandedIds.add(id);
      this.notificationService.pauseTimer(id);
    }
  }
}
