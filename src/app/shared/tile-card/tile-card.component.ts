import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
/** Shared visual shell for a media-first tile — a full-bleed cover image plus
 * freeform projected content (name, description, badges, actions...) below or
 * beside it. Supports a vertical `grid` tile (image on top) and a horizontal
 * `list` row (image on the side), mirroring app-item-card's role for this
 * specific "product/offering tile" pattern. Purely presentational — content
 * and semantics are left to the caller; the whole card emits `cardClick` when
 * `clickable`, so any projected element that needs its own action (a button,
 * a secondary link) should call `$event.stopPropagation()` to opt out.
 *
 * A tile that opens a page should also have a `link` to it: a real anchor covers the card, so the page can be opened in
 * another tab or copied as a link, and the click is the navigation (no `cardClick`). A projected button or menu stays
 * usable by raising itself over the link (`relative z-10`). */
@Component({
    selector: 'app-tile-card',
    imports: [ActivateDirective, RouterLink],
    templateUrl: './tile-card.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './tile-card.component.scss'
})
export class TileCardComponent {
  @Input() viewMode: 'grid' | 'list' = 'grid';
  @Input() image?: string;
  @Input() imageAlt = '';
  /** 'cover' crops a photo to fill the media box; 'contain' fits the whole image
   * inside it with some padding (logos, which must never be cropped). */
  @Input() imageFit: 'cover' | 'contain' = 'cover';
  @Input() clickable = false;
  /** Where the tile goes: a real link over the whole card. With it there is no `cardClick`, the link is the click. */
  @Input() link?: string | unknown[];
  /** The state that goes along when the link is followed (what the page it opens can use so as not to read it again). */
  @Input() linkState?: Record<string, unknown>;
  /** The name of the link for whoever cannot see the card, normally the name of what it shows. */
  @Input() linkLabel?: string;
  @Output() cardClick = new EventEmitter<void>();

  onCardClick(): void {
    if (this.clickable && !this.link) this.cardClick.emit();
  }
}
