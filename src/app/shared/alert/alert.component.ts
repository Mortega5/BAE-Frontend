import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faCircleCheck, faCircleInfo, faCircleXmark, faTriangleExclamation, faXmark } from '@fortawesome/pro-solid-svg-icons';
import { TranslateModule } from '@ngx-translate/core';

export type AlertVariant = 'info' | 'danger' | 'warning' | 'success';
/** md: p-4, the standalone notice. sm: p-3, for a notice inside a form or a panel. */
export type AlertSize = 'md' | 'sm';

/** The icon of each variant, the same ones the toasts (app-notification) use. */
const VARIANT_ICONS: Record<AlertVariant, IconDefinition> = {
  info: faCircleInfo,
  danger: faCircleXmark,
  warning: faTriangleExclamation,
  success: faCircleCheck,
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
    imports: [FaIconComponent, TranslateModule],
    templateUrl: './alert.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './alert.component.css'
})
export class AlertComponent {
  @Input() variant: AlertVariant = 'info';
  @Input() size: AlertSize = 'md';
  @Input() bordered = false;
  @Input() showIcon = true;
  /** Replaces the icon of the variant. */
  @Input() icon?: IconDefinition;
  /** Shows a close button; the host decides what closing means. */
  @Input() dismissible = false;
  @Output() dismissed = new EventEmitter<void>();

  protected readonly faXmark = faXmark;

  get resolvedIcon(): IconDefinition {
    return this.icon ?? VARIANT_ICONS[this.variant];
  }

  /** What is wrong or needs attention is announced right away; a plain note is not. */
  get role(): 'alert' | 'status' {
    return this.variant === 'danger' || this.variant === 'warning' ? 'alert' : 'status';
  }
}
