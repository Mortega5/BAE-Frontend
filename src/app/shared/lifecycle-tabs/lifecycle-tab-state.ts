import { ActivatedRoute, Params, Router } from '@angular/router';
import { expandLifecycleStatusFilter } from 'src/app/shared/badge/badge.component';

/** The lifecycle states a list is split into: a draft is `Active`, a published item `Launched`, and a deleted one
 * `Retired` (which also matches the legacy `Obsolete`, see expandLifecycleStatusFilter). */
export const LIFECYCLE_TAB_IDS = ['Active', 'Launched', 'Retired'];

/** The tab a list opens on: what is published, which is what a seller mostly looks for. */
export const DEFAULT_LIFECYCLE_TAB = 'Launched';

/** Which lifecycle tab a list is on, kept in the URL (`?status=Launched`) so that coming back from an edit, or
 * reloading, lands on the same tab. Create it in the page's constructor, so the tab is known before the table loads. */
export class LifecycleTabState {
  active = DEFAULT_LIFECYCLE_TAB;

  constructor(private router: Router, private route: ActivatedRoute) {
    const requested = this.route.snapshot.queryParamMap.get('status');
    if (requested && LIFECYCLE_TAB_IDS.includes(requested)) this.active = requested;
  }

  /** The statuses to ask the API for on the active tab. */
  get statuses(): string[] {
    return expandLifecycleStatusFilter([this.active]);
  }

  /** Switches tab and puts it in the URL without adding a history entry. */
  select(tab: string): void {
    this.active = tab;
    this.router.navigate([], { relativeTo: this.route, queryParams: { status: tab }, replaceUrl: true });
  }
}

/** The query that opens a list on the tab of a lifecycle status, so that what was just made (a draft, say) is in sight:
 * `router.navigate([list], { queryParams: lifecycleTabParams(status) })`. Nothing for a status without a tab. */
export function lifecycleTabParams(status?: string | null): Params | undefined {
  const tab = status === 'Obsolete' ? 'Retired' : status;
  return tab && LIFECYCLE_TAB_IDS.includes(tab) ? { status: tab } : undefined;
}
