import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
export type AlertVariant = 'info' | 'danger' | 'warning' | 'success';
/** md: p-4, the standalone notice. sm: p-3, for a notice inside a form or a panel. */
export type AlertSize = 'md' | 'sm';

/** The icon of each variant, the same ones the toasts (app-notification) use. */
const VARIANT_ICONS: Record<AlertVariant, AppIconName> = {
  info: 'info-circle',
  danger: 'circle-x',
  warning: 'alert-triangle',
  success: 'circle-check',
};

/** Inline notice (banner) with an icon and a message: replaces the `bg-*-soft rounded-lg p-4 ... <svg>` blocks copied
 * across the templates. The message is the content. Colors are the `--alert-*` tokens in styles.css. Adopt
 * incrementally when touching a template, same approach as ButtonComponent and ContentCardComponent.
 *
 *   <app-alert variant="danger">{{ 'X._error' | translate }}</app-alert>
 *   <app-alert variant="warning" size="sm" [bordered]="true" [showIcon]="false">...</app-alert>
 *   <app-alert variant="danger" [dismissible]="true" (dismissed)="show = false">...</app-alert>
 */
@Component({
    selector: 'app-alert',
    imports: [IconComponent, TranslatePipe],
    templateUrl: './alert.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './alert.component.css'
})
export class AlertComponent {
  @Input() variant: AlertVariant = 'info';
  @Input() size: AlertSize = 'md';
  @Input() bordered = false;
  @Input() showIcon = true;
  /** Replaces the icon of the variant. */
  @Input() icon?: AppIconName;
  /** Shows a close button; the host decides what closing means. */
  @Input() dismissible = false;
  @Output() dismissed = new EventEmitter<void>();


  get resolvedIcon(): AppIconName {
    return this.icon ?? VARIANT_ICONS[this.variant];
  }

  /** What is wrong or needs attention is announced right away; a plain note is not. */
  get role(): 'alert' | 'status' {
    return this.variant === 'danger' || this.variant === 'warning' ? 'alert' : 'status';
  }
}
