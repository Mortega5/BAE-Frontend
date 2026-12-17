import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TablerIconComponent } from '@tabler/icons-angular';
import { APP_ICONS, AppIconName } from './icons';

/** The app's icon: an inline SVG from the registry in icons.ts, sized by the font size of its context
 * (1em, like the Font Awesome icons it replaces), so `text-xl`, `text-2xl`... on the tag set its size, and
 * coloured by the text colour (`currentColor`). Decorative by default (`aria-hidden`); pass `label` when the
 * icon is the only thing telling what a control does. */
@Component({
    selector: 'app-icon',
    imports: [TablerIconComponent],
    templateUrl: './icon.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class IconComponent {
  /** A registered Tabler icon name, e.g. `'rocket'`. */
  @Input({ required: true }) name!: AppIconName;
  /** Stroke width of the outline, 2 by default (Tabler's own). */
  @Input() stroke?: number;
  /** Accessible name, only when the icon carries meaning on its own. */
  @Input() label?: string;

  /** Undefined for a name that is not registered (it can come from stored data): nothing is drawn, instead of
   * the error Tabler throws for an unknown icon. */
  get icon() {
    return APP_ICONS[this.name] as (typeof APP_ICONS)[AppIconName] | undefined;
  }

  get svgAttributes(): Record<string, string> {
    return this.label ? { role: 'img', 'aria-label': this.label } : { 'aria-hidden': 'true' };
  }
}
