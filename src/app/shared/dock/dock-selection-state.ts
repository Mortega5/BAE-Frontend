import { DOCK_DEFAULT_HEIGHT } from './dock.component';

/** What a table keeps free under it, besides the dock, for its own pagination controls and the gap to the dock. */
const BELOW_TABLE_PX = 80;

/** Which row of a list is open in its dock, and the room the table leaves for it: every list that opens one (offers,
 * specifications...) shares it so they behave the same. */
export class DockSelectionState {
  selected?: any;

  /** While the dock is open, the pixels of the window the table leaves free under itself (the dock and its own pagination), so that it
   * scrolls inside the height that is left instead of going behind the dock. None while it is closed. Give it to the table's `reserveBelow`. */
  get tableReserve(): number | null {
    return this.selected ? DOCK_DEFAULT_HEIGHT + BELOW_TABLE_PX : null;
  }

  /** Clicking the open row again closes the dock. */
  toggle(item: any): void {
    this.selected = this.selected?.id === item.id ? undefined : item;
  }

  close(): void {
    this.selected = undefined;
  }
}
