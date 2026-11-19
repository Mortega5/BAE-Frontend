/** Which row of a list is open in its dock, and the height the table keeps while one is: every list that opens one (offers,
 * specifications...) shares it so they behave the same. */
export class DockSelectionState {
  selected?: any;

  /** While the dock is open the table scrolls inside a height that leaves room for it: the 420px of the dock plus what sits above
   * and below the rows (site header, card title, tabs, pagination), and never less than a few rows. */
  private static readonly OPEN_TABLE_MAX_HEIGHT = 'max(240px, calc(100vh - 780px))';

  get tableMaxHeight(): string | null {
    return this.selected ? DockSelectionState.OPEN_TABLE_MAX_HEIGHT : null;
  }

  /** Clicking the open row again closes the dock. */
  toggle(item: any): void {
    this.selected = this.selected?.id === item.id ? undefined : item;
  }

  close(): void {
    this.selected = undefined;
  }
}
