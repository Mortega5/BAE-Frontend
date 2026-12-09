import { Directive, EventEmitter, Output } from '@angular/core';

/** Makes an element that reacts to a click usable with the keyboard, for what is not a <button> or a link: it takes the focus, has the
 * button role, and Enter or Space on it emit `activated` like a click does. Use it instead of `(click)`:
 * `<div appActivate (activated)="open()">`. A key pressed on a control inside the element (a button, a link, an input) belongs to that
 * control and is ignored here; a click inside still reaches the element, as it always did with `(click)`. */
@Directive({
  selector: '[appActivate]',
  standalone: true,
  host: {
    role: 'button',
    tabindex: '0',
    '(click)': 'activated.emit($event)',
    '(keydown.enter)': 'onKey($event)',
    '(keydown.space)': 'onKey($event)',
  },
})
export class ActivateDirective {
  /** The click, or the key press, that activated the element. */
  @Output() activated = new EventEmitter<Event>();

  onKey(event: Event): void {
    if (event.target !== event.currentTarget) {
      return;
    }
    event.preventDefault(); // Space would scroll the page
    this.activated.emit(event);
  }
}
