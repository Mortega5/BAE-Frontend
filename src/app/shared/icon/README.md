# app-icon (`IconComponent`)

The app's icon: an inline SVG from [Tabler Icons](https://tabler.io/icons), through `@tabler/icons-angular`.
It replaced Font Awesome (`fa-icon`), so it keeps its sizing: the icon is a bit over 1em (`--app-icon-size`, 1.2em), so the font size of
its context sets how big it is.

```html
<app-icon name="rocket" class="text-xl text-primary-100" />
<app-icon name="circle-check" label="Done" />
```

| Input | Meaning |
|---|---|
| `name` (required) | A registered Tabler icon name (`'rocket'`, `'chevron-down'`...). Typed as `AppIconName`, so an unregistered name does not compile. |
| `stroke` | Outline width, 2 by default. |
| `label` | Accessible name. Without it the icon is decorative (`aria-hidden`). Give one only when the icon alone tells what a control does. |

Colour is the text colour (`currentColor`): `text-*` classes or a parent's colour. Size: `text-*` classes.

## Adding an icon

1. Find it on [tabler.io/icons](https://tabler.io/icons).
2. In [icons.ts](./icons.ts), import its `Icon…` symbol from `@tabler/icons-angular` (the name in PascalCase,
   `chevron-down` → `IconChevronDown`) and add it to `APP_ICONS` under its kebab-case name.

Icons are imported one by one, not the whole package, so an icon that is not in the map is not in the bundle.

## Where icon names show up

- Templates: `<app-icon name="...">`.
- `app-button`'s `prefixIcon` / `suffixIcon`, tabs, the side nav, empty states, alerts and the table input
  take an `AppIconName` too.
- `config/popular-icons.ts` keeps the names a seller picks for a product (they are stored with the product, so
  those names stay stable even if the icon behind them changes).

## Not here

The filled variants of Tabler (`IconXFilled`) are not registered; add them to the map under a name of their own
(e.g. `'circle-check-filled'`) if a place needs the solid look.
