import {Component, Input, ChangeDetectionStrategy} from '@angular/core';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faAddressCard} from "@fortawesome/sharp-solid-svg-icons";
import {faCloud} from "@fortawesome/pro-solid-svg-icons";
import {components} from "../../models/product-catalog";
type Category = components["schemas"]["Category"];

export type BadgeStatus = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

/** Maps the TMF `lifecycleStatus` vocabulary (Active/Launched/Retired/Obsolete —
 * see LIFECYCLE_STATUSES in form-field.model.ts) to a bae-badge status color,
 * for the many admin/catalog tables that show it. Obsolete shares Retired's
 * color since they now share the same display label ("Deleted") — see
 * lifecycleStatusLabel below. */
export function lifecycleStatusBadgeVariant(status: string): BadgeStatus {
  switch (status) {
    case 'Active': return 'info';
    case 'Launched': return 'success';
    case 'Retired':
    case 'Obsolete':
      return 'warning';
    default: return 'neutral';
  }
}

const LIFECYCLE_STATUS_LABELS: Record<string, string> = {
  Active: 'LIFECYCLE_STATUS._draft',
  Launched: 'LIFECYCLE_STATUS._published',
  Retired: 'LIFECYCLE_STATUS._deleted',
  Obsolete: 'LIFECYCLE_STATUS._deleted',
};

/** i18n key for the user-facing word for a `lifecycleStatus` wire value — the
 * backend vocabulary (Active/Launched/Retired/Obsolete) never changes, but
 * nobody outside engineering should see those words: Active reads as "Draft",
 * Launched as "Published", and Retired/Obsolete both as "Deleted" (Obsolete is
 * a legacy value old records may still carry; it's no longer offered as a
 * pickable target — see buildLifecycleStatusOptions). Always pipe the result
 * through `| translate`. */
export function lifecycleStatusLabel(status: string): string {
  return LIFECYCLE_STATUS_LABELS[status] ?? status;
}

/** Expands a selected lifecycleStatus filter value into every wire value it
 * should match — 'Retired' also pulls in the legacy 'Obsolete' value, since
 * both are shown as a single "Deleted" checkbox in filter UIs (there's no
 * separate 'Obsolete' filter option any more). */
export function expandLifecycleStatusFilter(values: string[]): string[] {
  return values.flatMap(value => value === 'Retired' ? ['Retired', 'Obsolete'] : [value]);
}

/** Maps the `status` of a product of the inventory (what the user has acquired) to a bae-badge status color. */
export function inventoryStatusBadgeVariant(status: string): BadgeStatus {
  switch (status) {
    case 'active': return 'info';
    case 'created': return 'success';
    case 'suspended': return 'warning';
    case 'terminated': return 'danger';
    default: return 'neutral';
  }
}

/** i18n key for the `status` of a product of the inventory. */
export function inventoryStatusLabel(status: string): string {
  switch (status) {
    case 'active': return 'PRODUCT_INVENTORY._active';
    case 'created': return 'PRODUCT_INVENTORY._created';
    case 'suspended': return 'PRODUCT_INVENTORY._suspended';
    case 'terminated': return 'PRODUCT_INVENTORY._terminated';
    default: return status;
  }
}

/** Maps the resource operational-status vocabulary (standby/available/suspended/unknown —
 * see RESOURCE_STATUS_TYPES in software.model.ts) to a bae-badge status color. */
export function resourceStatusBadgeVariant(status: string): BadgeStatus {
  switch (status) {
    case 'standby': return 'info';
    case 'available': return 'success';
    case 'suspended': return 'warning';
    case 'unknown': return 'danger';
    default: return 'neutral';
  }
}

/** Maps a TMF product order's `state` to a bae-badge status color. */
/** Maps a quote state (quoteItem[0].state, see QUOTE_STATUSES) to a bae-badge status color. */
export function quoteStateBadgeVariant(state: string): BadgeStatus {
  switch (state) {
    case 'inProgress':
      return 'info';
    case 'approved':
    case 'accepted':
      return 'success';
    case 'pending':
      return 'warning';
    case 'cancelled':
    case 'rejected':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function orderStateBadgeVariant(state: string): BadgeStatus {
  switch (state) {
    case 'inProgress':
    case 'acknowledged':
      return 'info';
    case 'completed':
      return 'success';
    case 'partial':
    case 'pending':
      return 'warning';
    case 'failed':
    case 'cancelled':
      return 'danger';
    default:
      return 'neutral';
  }
}

const ORDER_STATE_LABELS: Record<string, string> = {
  acknowledged: 'PRODUCT_ORDERS._acknowledged',
  rejected: 'PRODUCT_ORDERS._rejected',
  pending: 'PRODUCT_ORDERS._pending',
  held: 'PRODUCT_ORDERS._held',
  inProgress: 'PRODUCT_ORDERS._in_progress',
  cancelled: 'PRODUCT_ORDERS._cancelled',
  completed: 'PRODUCT_ORDERS._completed',
  failed: 'PRODUCT_ORDERS._failed',
  partial: 'PRODUCT_ORDERS._partial',
  assessingCancellation: 'PRODUCT_ORDERS._assessing_cancellation',
  pendingCancellation: 'PRODUCT_ORDERS._pending_cancellation',
};

/** i18n key for a TMF product order/order-item `state` wire value — always pipe
 * the result through `| translate`. Falls back to the "Unchecked" label for an
 * empty/unrecognized state instead of showing the raw wire value. */
export function orderStateLabel(state: string | undefined | null): string {
  return (state && ORDER_STATE_LABELS[state]) ?? 'PRODUCT_ORDERS._unchecked';
}

/** Maps a product order item's `action` (add/modify/delete) to a bae-badge status color. */
export function orderItemActionBadgeVariant(action: string): BadgeStatus {
  switch (action) {
    case 'add': return 'info';
    case 'delete': return 'danger';
    case 'modify': return 'warning';
    default: return 'neutral';
  }
}

@Component({
    selector: 'bae-badge',
    imports: [FaIconComponent],
    templateUrl: './badge.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './badge.component.css'
})
export class BadgeComponent {
  @Input() category:Category = {name:'Default'}
  /** 'tag' (default) keeps the existing icon + solid-color pill used for categories.
   * 'status' renders a colored dot + label instead — for state indicators (active,
   * suspended...) that shouldn't compete visually with actual category tags.
   * 'plain' is a neutral pill with just colored text — for metadata (version...)
   * that isn't a state but still wants a semantic color when it needs one. */
  @Input() variant: 'tag' | 'status' | 'plain' = 'tag';
  @Input() status: BadgeStatus = 'neutral';
  /** For a status pill laid over a picture: the tint of its status goes over a solid color, so the picture does not show
   * through it and make it hard to read. */
  @Input() solid = false;
  @Input() label = '';
  /** A 'plain' label wider than its space is cut with an ellipsis, with the whole of it as the tooltip, instead of wrapping. */
  @Input() truncate = false;
  /** `sm` is a smaller `plain` badge (less padding and text), for a cell that has to fit several on one line. */
  @Input() size: 'md' | 'sm' = 'md';
    protected readonly faAddressCard = faAddressCard;
  protected readonly faCloud = faCloud;
}
