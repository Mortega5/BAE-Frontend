import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
/** Friendly placeholder for a list with nothing to show: an icon, a title, an optional
 * description and optional actions (projected content, e.g. an app-button). For "this
 * record doesn't exist" use app-not-found-state instead. */
@Component({
    selector: 'app-empty-state',
    imports: [IconComponent, TranslatePipe],
    templateUrl: './empty-state.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './empty-state.component.scss'
})
export class EmptyStateComponent {
  @Input() icon: AppIconName = 'inbox';
  /** i18n key. */
  @Input({ required: true }) heading!: string;
  /** i18n key. */
  @Input() description?: string;
}
