/** Which offer of a list is open in its dock, and the height the table keeps while one is: the lists of offers (all, datasets,
 * APIs, blueprints) share it so they behave the same. */
export class OfferDockState {
  selected?: any;

  /** While the dock is open the table scrolls inside a height that leaves room for it: the 420px of the dock plus what sits above
   * and below the rows (site header, card title, tabs, pagination), and never less than a few rows. */
  private static readonly OPEN_TABLE_MAX_HEIGHT = 'max(240px, calc(100vh - 780px))';

  get tableMaxHeight(): string | null {
    return this.selected ? OfferDockState.OPEN_TABLE_MAX_HEIGHT : null;
  }

  /** Clicking the open row again closes the dock. */
  toggle(offer: any): void {
    this.selected = this.selected?.id === offer.id ? undefined : offer;
  }

  close(): void {
    this.selected = undefined;
  }
}
