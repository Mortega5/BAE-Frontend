import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Component, Directive, ElementRef, HostListener, Input, OnDestroy, inject } from '@angular/core';

let nextId = 0;

/** The bubble of a tooltip. Its colors are the `--tooltip-*` tokens of styles.css. */
@Component({
  selector: 'app-tooltip-bubble',
  standalone: true,
  template: `
    @if (heading) {
      <div class="app-tooltip app-tooltip--card" role="tooltip" [id]="id">
        <div class="app-tooltip__heading">{{ heading }}</div>
        <div class="app-tooltip__body">{{ text }}</div>
      </div>
    } @else {
      <div class="app-tooltip" role="tooltip" [id]="id">{{ text }}</div>
    }`,
  styleUrl: './tooltip.component.scss',
})
export class TooltipBubbleComponent {
  text = '';
  heading = '';
  id = '';
}

/** A tooltip in the look of the app, for what the native `title` would say: it shows on hover and on keyboard focus, above the element or
 * under it when there is no room, and goes away when the pointer or the focus leaves, on a click, and on Escape. The element is described by it. */
@Directive({ selector: '[appTooltip]', standalone: true })
export class TooltipDirective implements OnDestroy {
  /** What it says. Nothing is shown while it is empty. */
  @Input('appTooltip') text = '';
  /** A title for it. With one the tooltip is a card (title bar and body) instead of the small dark bubble: for explanations of more than a line. */
  @Input('appTooltipHeading') heading = '';

  private readonly overlay = inject(Overlay);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private ref?: OverlayRef;
  private readonly id = `app-tooltip-${nextId++}`;

  @HostListener('mouseenter')
  @HostListener('focusin')
  protected show(): void {
    if (!this.text || this.ref?.hasAttached()) return;
    this.ref ??= this.overlay.create({
      positionStrategy: this.overlay.position().flexibleConnectedTo(this.host).withPositions([
        { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -8 },
        { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 8 },
      ]),
      scrollStrategy: this.overlay.scrollStrategies.close(),
    });
    const bubble = this.ref.attach(new ComponentPortal(TooltipBubbleComponent));
    bubble.instance.text = this.text;
    bubble.instance.heading = this.heading;
    bubble.instance.id = this.id;
    bubble.changeDetectorRef.detectChanges();
    this.host.nativeElement.setAttribute('aria-describedby', this.id);
  }

  @HostListener('mouseleave')
  @HostListener('focusout')
  @HostListener('click')
  @HostListener('document:keydown.escape')
  protected hide(): void {
    if (!this.ref?.hasAttached()) return;
    this.ref.detach();
    this.host.nativeElement.removeAttribute('aria-describedby');
  }

  ngOnDestroy(): void {
    this.ref?.dispose();
  }
}
