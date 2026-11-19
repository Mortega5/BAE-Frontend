/** The state of the lists of a detail that show only their first items and the rest on request ("+3 more"). Each list is told apart by a key; give the
 * detail one and `reset()` it when another item is shown. */
export class ExpandableList {
  private open = new Set<string>();

  /** The items to show (untyped: the lists of the details come from the TM Forum as they are, and a generic would make the template infer `unknown` from them): all of them once the list is open, else the first `max`. */
  visible(key: string, items: any[] | null | undefined, max: number): any[] {
    const list = items ?? [];
    return this.open.has(key) ? list : list.slice(0, max);
  }

  /** How many items the list hides (none once it is open). */
  hidden(key: string, items: unknown[] | null | undefined, max: number): number {
    return this.open.has(key) ? 0 : Math.max(0, (items?.length ?? 0) - max);
  }

  isOpen(key: string): boolean {
    return this.open.has(key);
  }

  toggle(key: string): void {
    if (!this.open.delete(key)) this.open.add(key);
  }

  reset(): void {
    this.open.clear();
  }
}
