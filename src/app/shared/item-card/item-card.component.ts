import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

/** Shared visual shell for a single row/tile in a list — a billing address, a cart
 * line item, a price tier, etc. Purely presentational: it owns the resting/hover/
 * selected look (driven by the --card-* theme tokens in styles.css, so it always
 * matches the current theme's brand color instead of a fixed hue) and leaves
 * everything else — content, semantics (role/tabindex), click handling — to the
 * caller, which can bind those directly onto this component's host tag. */
@Component({
  selector: 'app-item-card',
  standalone: true,
  templateUrl: './item-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './item-card.component.scss',
})
export class ItemCardComponent {
  @Input() selected = false;
  @Input() clickable = false;
  @Input() shadow: 'none' | 'sm' | 'md' | 'lg' = 'none';

  /** Written out in full so Tailwind finds each class in the source; a class built as 'shadow-' + size is never generated. */
  protected readonly shadowClasses = {
    none: 'shadow-none',
    sm: 'shadow-xs',
    md: 'shadow-md',
    lg: 'shadow-lg',
  } as const;
}
