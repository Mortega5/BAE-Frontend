/** Which row of a list is open in its dock, the dock floats over the page and leaves the table as it is: every list that opens one (offers,
 * specifications...) shares it so they behave the same. */
export class DockSelectionState<T extends { id?: unknown } = { id?: unknown }> {
  selected?: T;

  /** Clicking the open row again closes the dock. */
  toggle(item: T): void {
    this.selected = this.selected?.id === item.id ? undefined : item;
  }

  close(): void {
    this.selected = undefined;
  }
}
