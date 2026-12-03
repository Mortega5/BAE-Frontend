# app-tabs (`TabsComponent`)

Shared tab strip (a muted track with a raised active pill), consolidating the hand-rolled "As customer / As provider"
tabs that were duplicated across `product-orders` (orders and invoices) and quotes.
Adopt incrementally, same approach as [app-button](../button/README.md),
[app-card](../content-card/README.md) and [app-side-nav](../side-nav/README.md).

## Usage

Each tab is an `<ng-template appTab>` child. The active tab's template is rendered
below the strip; anything projected directly into `app-tabs` is rendered after it,
for every tab.

```html
<!-- One body per tab -->
<app-tabs [(activeTab)]="section">
  <ng-template appTab="PROFILE._general" tabId="general">…general…</ng-template>
  <ng-template appTab="PROFILE._billing" tabId="billing">…billing…</ng-template>
</app-tabs>

<!-- Same body for every tab (e.g. a table filtered by role): leave the templates
     empty and react to activeTabChange -->
<app-tabs [activeTab]="role" (activeTabChange)="onRoleChange($event)">
  <ng-template appTab="PRODUCT_ORDERS._as_customer" [tabId]="buyerRole"
    tabIcon="person-arrow-down-to-line" dataCy="asCustomerTab"></ng-template>
  <ng-template appTab="PRODUCT_ORDERS._as_provider" [tabId]="sellerRole"
    tabIcon="person-arrow-up-from-line" [tabHidden]="!isSeller"></ng-template>
  <app-filtered-paginated-table …></app-filtered-paginated-table>
</app-tabs>
```

## API

`app-tabs`
- `activeTab` / `activeTabChange` (two-way bindable): the active `tabId`. Unset, or
  pointing at a hidden tab, falls back to the first visible tab. `activeTabChange`
  only fires on a user click, not on that fallback.
- `variant` (default `'pill'`): `'pill'` puts the tabs on a muted track with the active one raised
  (lighter background and a shadow); `'underline'` is the classic strip with a line under the active tab.
- `fullWidth` (default `false`): the tabs share the whole width of the strip instead
  of sitting at their natural width on the left.
- `continuityKey` (optional): for strips that replace each other when the route changes (one routed list per tab,
  each with its own strip, as in the inventory). Strips with the same key continue the indicator from where the
  previous one stopped, so it slides instead of appearing in place. It only continues if the previous strip was
  destroyed less than 1.5 seconds before, so coming back to the page later draws it in place. Without a key
  nothing changes.

`appTab` directive (on `<ng-template>`)
- `appTab`: i18n key for the label.
- `tabId`: identifier emitted by `activeTabChange`.
- `tabIcon?`: `IconName`, resolved via `findButtonIcon` (same registry as
  `app-button`; register new icons in `config/popular-icons.ts`).
- `tabHidden`: hides the tab, e.g. the provider tab for a session without the
  seller role.
- `dataCy?`: `data-cy` on the tab button.
- `tabCount?`: number shown in a small badge after the label (a `0` is shown; unset hides it).

The tab buttons are real `<button role="tab">` elements with `aria-selected`.

## Animation

In the `pill` variant the active tab is a raised pill (colors in the `--tabs-*` tokens of
`styles.css`); in `underline` it is a line. Either way a single indicator slides (250 ms) to the
active tab instead of jumping from one to the other. It is positioned from the code after each view check and on
resize, not bound in the template. It starts without a transition, so it does not slide in
on first render, and `prefers-reduced-motion` turns the transition off.
