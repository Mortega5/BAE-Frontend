import { animate, style, transition, trigger } from '@angular/animations';

/** For a block that is replaced by another one (the file's fields by the URL's): the old one goes at once and the new one fades in, rising a
 * little. The old one must not stay while it fades: both would take room at the same time, the page would be taller for a moment (with a scroll
 * bar that comes and goes) and everything would jump when the old one left. For something that appears or disappears on its own, `reveal` is the
 * one. Bind it as `@swap` on both blocks and list it in the component's `animations`. */
export const swap = trigger('swap', [
  transition(':enter', [
    style({ opacity: 0, transform: 'translateY(6px)' }),
    animate('180ms ease-out', style({ opacity: 1, transform: 'translateY(0)' })),
  ]),
]);
