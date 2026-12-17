# Button Component

`app-button` (`ButtonComponent`) is the shared button used to replace the many near-duplicate, hand-styled `<button class="...">` copies scattered across the app. It renders a native `<button>` and projects its content (`<ng-content>`), so callers keep full control over the label's translation/interpolation — there's no `label` input.

Adopt it incrementally when touching a file for another reason; it's not meant to be swept across the whole app in one pass.

```html
<app-button suffixIcon="plus" dataCy="addItem" (click)="add()">
  {{ 'NS._add' | translate }}
</app-button>

<app-button variant="danger" size="sm" [disabled]="loading" (click)="remove()">
  {{ 'NS._delete' | translate }}
</app-button>

<app-button variant="ghost" size="sm" prefixIcon="x" dataCy="closeModal" (click)="close()" />

<app-button variant="neutral" prefixIcon="file-text" suffixIcon="download" (click)="download()">
  {{ 'NS._download_template' | translate }}
</app-button>
```

## Theming

Like [app-table-input](../forms/table-input/README.md), colors are CSS variables defined globally in [src/styles.css](../../../styles.css) (on `body` / `.dark body`), **not** on this component's own `:host` — a `:host` declaration would always win over an outside override, which defeats the point of a themeable token. [button.component.css](./button.component.css) only *consumes* them, keyed off the `[data-variant]`/`[data-size]` attributes reflected on the `<button>`. To change a button's appearance app-wide, edit `styles.css`; to change what a variant/size does with a variable, edit `button.component.css` — never hardcode a color in the HTML or in `button.component.ts`.

Each variable has a default on `body` (light) and, where it differs, an override on `.dark body` (dark). Structural/non-color utilities (padding, radius, focus-ring width) come from Tailwind via `@apply` directly in `button.component.css`, since those don't need to be themeable.

| Variable | Affects | Light default | Dark default |
|---|---|---|---|
| `--button-primary-bg` | `primary` background | `var(--theme-primary-100)` | *(inherits)* |
| `--button-primary-bg-hover` | `primary` hover background | `var(--theme-primary-50)` | *(inherits — see note below)* |
| `--button-primary-text` | `primary` text/icon color | `var(--theme-primary-text)` | *(inherits)* |
| `--button-primary-ring` | `primary` focus ring color | `color-mix(in srgb, var(--theme-primary-50) 30%, transparent)` | *(inherits)* |
| `--button-secondary-bg` | `secondary` background | `transparent` | `var(--theme-secondary-300)` |
| `--button-secondary-bg-hover` | `secondary` hover background | `color-mix(in srgb, var(--theme-primary-50) 10%, transparent)` | `var(--theme-secondary-200)` |
| `--button-secondary-text` | `secondary` text color | `rgb(17 24 39)` (gray-900) | `#fff` |
| `--button-secondary-border` | `secondary` border color | `var(--theme-primary-100)` | `var(--theme-secondary-200)` |
| `--button-secondary-ring` | `secondary` focus ring color | `color-mix(in srgb, var(--theme-primary-50) 30%, transparent)` | `color-mix(in srgb, var(--theme-secondary-100) 50%, transparent)` |
| `--button-danger-bg` | `danger` background | `rgb(220 38 38)` (red-600) | *(inherits)* |
| `--button-danger-bg-hover` | `danger` hover background | `rgb(185 28 28)` (red-700) | *(inherits)* |
| `--button-danger-text` | `danger` text color | `#fff` | *(inherits)* |
| `--button-danger-ring` | `danger` focus ring color | `rgb(252 165 165 / 50%)` (red-300) | *(inherits)* |
| `--button-link-text` | `link` text color | `var(--theme-primary-100)` | `var(--theme-primary-50)` |
| `--button-link-text-hover` | `link` hover text color | `var(--theme-primary-50)` | `var(--theme-primary-100)` |
| `--button-ghost-text` | `ghost` text/icon color | `rgb(156 163 175)` (gray-400) | *(inherits)* |
| `--button-ghost-text-hover` | `ghost` hover text/icon color | `rgb(17 24 39)` (gray-900) | `#fff` |
| `--button-ghost-bg-hover` | `ghost` hover background | `rgb(229 231 235)` (gray-200) | `rgb(75 85 99)` (gray-600) |
| `--button-ghost-ring` | `ghost` focus ring color | `rgb(156 163 175 / 50%)` | `color-mix(in srgb, var(--theme-secondary-100) 50%, transparent)` |
| `--button-neutral-text` | `neutral` text/icon color | `rgb(55 65 81)` (gray-700) | `rgb(209 213 219)` (gray-300) |
| `--button-neutral-border` | `neutral` border color | `rgb(209 213 219)` (gray-300) | `var(--theme-secondary-200)` |
| `--button-neutral-bg-hover` | `neutral` hover background | `rgb(249 250 251)` (gray-50) | `color-mix(in srgb, var(--theme-secondary-300) 50%, transparent)` |
| `--button-neutral-ring` | `neutral` focus ring color | `rgb(209 213 219 / 50%)` | `color-mix(in srgb, var(--theme-secondary-100) 50%, transparent)` |

`neutral` vs `ghost` — both are gray and transparent at rest, but `neutral` always shows a border (a self-contained "card" look for a row-style clickable item, e.g. a download link with a leading and trailing icon), while `ghost` has no border and is meant for bare icon-only actions (a modal's "×", a row action) where the hover-only background is what signals interactivity. `neutral` has no color of its own to give via `outline` — it's already an outline.

`link` vs `ghost` — they're easy to confuse: `link` never gets a background, even on hover, only its text color changes, and it's meant for text CTAs ("Back", "See more"). `ghost` is transparent at rest but gets a background on hover (a Material-Design-style "state layer"), and it's meant for icon-only buttons (a modal's "×" close button, a bare row action) where a hover-only background is what signals "this is clickable" — a `link`-styled icon button wouldn't look interactive at all.

`secondary` was unused anywhere in the app until this pattern was unified, so its tokens were redefined from a speculative gray style to the primary-tinted outline (transparent bg, `primary-100` border, dark text, subtle `primary-50` hover tint) that ~10 hand-rolled "secondary action" buttons (Cancel, Add price component, configure profile, close FAQ) already converged on independently, rather than inventing a third look.

`danger` is intentionally not wired to any theme token — no button in the app (before or after this component) ever varied its red by theme, so it stays a plain fixed color. Everything else builds on `--theme-primary-*`/`--theme-secondary-*`/`--theme-primary-text` (defined per theme in `src/app/themes/*.theme.scss`), so switching the app theme (bae/dome) updates it automatically.

**Per-theme override example:** `--button-primary-bg-hover` normally just inherits `--theme-primary-50`, but `bae`'s `--theme-primary-50` was deliberately darkened elsewhere (for the stepper's completed-step contrast) — so `styles.css` also has a `body.theme-bae { --button-primary-bg-hover: rgb(0 196 140); }` override, restoring the brighter green the button wants without touching the shared token. This is the pattern to follow if a specific theme ever needs to diverge from a button token's generic default: override it in `styles.css` scoped to `body.theme-<name>`, don't fork the shared `--theme-*` token.

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `variant` | `'primary' \| 'secondary' \| 'danger' \| 'link' \| 'ghost' \| 'neutral'` | `'primary'` | Visual style — see the table above for each variant's tokens |
| `size` | `'xs' \| 'sm' \| 'md'` | `'md'` | Padding/height. `xs` (28px) is for an icon button laid over a small tile, such as the remove button of an attachment |
| `shape` | `'default' \| 'pill'` | `'default'` | `'pill'` is a fixed square with fully rounded corners (`border-radius: 9999px`) — for icon-only circular buttons. It overrides the size's normal padding, since a single icon with text-oriented padding renders as an oval, not a circle. Orthogonal to `variant`/`outline`; not meant for a pill button with visible text |
| `outline` | `boolean` | `false` | Transparent background with a colored border/text (using the variant's own bg color) that fills solid on hover. Only has a visible effect on `primary` and `danger` — `link`/`ghost` have no fill to outline, and `secondary` already reads as an outline style |
| `type` | `'button' \| 'submit'` | `'button'` | Native `<button>` type |
| `disabled` | `boolean` | `false` | Native disabled state |
| `prefixIcon` | `AppIconName` (Tabler) | `undefined` | Icon before the content, by name — a name registered in [icon/icons.ts](../icon/icons.ts), drawn with `app-icon`. Only names already in that registry render; add new ones there when a button needs an icon that isn't preloaded yet |
| `suffixIcon` | `AppIconName` | `undefined` | Icon after the content. Set alongside `prefixIcon` when a button needs an icon on both sides (e.g. a file icon before the label and a download icon after) — when both resolve, the button automatically switches to `justify-between` (full width, prefix+content hugging the left, the suffix icon pinned to the right), that's the `[data-spread]` attribute in `button.component.css` |
| `dataCy` | `string` | `undefined` | Forwarded to the native `<button>` as `data-cy`, for e2e tests |

There's no `click` output — bind `(click)` directly on `<app-button>` and it's picked up via native DOM event bubbling from the inner `<button>`, same as any other component host.

**`class` doesn't reach the inner `<button>`.** Angular applies a static/bound `class` on `<app-button>` to the *host* element (the `<app-button>` tag itself), which is a separate DOM node wrapping the real `<button class="app-button">` rendered by this component's own template — the two never merge. Spacing/sizing utilities that only need a box the same size as the button (`mt-2`, `me-2`, `shrink-0`) happen to look right because the host has no border/padding of its own and tightly wraps its one child, but anything that needs to affect the *button's own* box — a width constraint like `max-w-[420px]`, or a border/background you want the button itself to carry — has no effect on `<app-button>` and needs a wrapping element in the caller's template instead:
```html
<div class="max-w-[420px]">
  <app-button variant="neutral" prefixIcon="file-text" suffixIcon="download">
    {{ 'NS._download_template' | translate }}
  </app-button>
</div>
```
Anything that's about the button's own *appearance* (color, border, radius, padding) should be a proper `@Input` (`variant`/`size`/`shape`/`outline`) instead of a passed-in class, precisely because those can't reach the real button anyway.

**One-off color overrides: use a CSS custom property, not `class`/`style` on the button's own properties.** Unlike `class`, an inline `style` *does* reach the inner `<button>` for CSS custom properties specifically — custom properties inherit through the component boundary regardless of which element declares them, while `class` never crosses it at all. Every variant's colors are already tokens (`--button-<variant>-text`, `-bg`, `-border`, etc.) consumed by `button.component.css`, and the `outline` modifier's resting color additionally goes through an overridable `--button-outline-text`/`--button-outline-border` pair (falling back to the variant's own bg token) precisely so a single instance can override it without touching the shared variant. For example, an outline CTA sitting on a dark background image needs a white border/text instead of the variant's usual tinted one:
```html
<app-button variant="primary" [outline]="true" style="--button-outline-text: white; --button-outline-border: white">
  {{ 'NS._browse' | translate }}
</app-button>
```
This only affects that one instance — every other `outline` button keeps using the variant's own color.
