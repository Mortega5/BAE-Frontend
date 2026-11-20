/** Where a menu fixed to the window goes for the button that opens it: right-aligned under the button, or above it when there is no room
 * below. For the menus of the rows of a table, which would be cut off by the table's scroll if they were absolute. */
export interface FixedMenuPlacement {
  top: number | null;
  bottom: number | null;
  right: number;
}

/** About what a menu of a few entries measures. */
const MENU_ROOM_PX = 220;
const GAP_PX = 8;

export function placeFixedMenu(anchor: HTMLElement): FixedMenuPlacement {
  const rect = anchor.getBoundingClientRect();
  const right = Math.max(GAP_PX, window.innerWidth - rect.right);
  if (window.innerHeight - rect.bottom < MENU_ROOM_PX) return { top: null, bottom: window.innerHeight - rect.top + GAP_PX, right };
  return { top: rect.bottom + GAP_PX, bottom: null, right };
}
