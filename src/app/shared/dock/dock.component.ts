import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, inject, signal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonComponent } from '../button/button.component';

/** Slide-out duration, kept in sync with the transition in the scss. */
const SLIDE_MS = 250;

/** The height of a dock unless the consumer gives another: the lists also use it to leave room for it under their table. */
export const DOCK_DEFAULT_HEIGHT = 420;

let nextId = 0;

/** Panel docked to the bottom of the viewport. Generic shell: the consumer puts whatever goes inside
 * (an item detail, a log, a form...). By default it is as wide as the area the component is placed in
 * (the page content, not the side nav, like the AWS console's bottom panel); `span="page"` makes it
 * the full width of the page instead (the "selected item" bar of
 * marketplace listings). It slides up when `isOpen` turns true and stays pinned
 * to the bottom while the page scrolls. Unlike app-drawer it has no backdrop, so
 * the list above stays usable: the consumer just swaps the content when another
 * row is picked.
 *
 * Content slots: `[dockHeader]` (title area, left of the buttons) and the default
 * slot (scrollable body). While open it renders an in-flow spacer as tall as the
 * panel so the last rows of the page are never hidden behind it. */
@Component({
  selector: 'app-dock',
  standalone: true,
  imports: [TranslateModule, ButtonComponent],
  templateUrl: './dock.component.html',
  styleUrl: './dock.component.scss',
})
export class DockComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() isOpen = false;
  /** `content`: the width of the area where the component is placed. `page`: the whole viewport width. */
  @Input() span: 'content' | 'page' = 'content';
  /** Panel height in px. Fixed, so every detail opens at the same height whatever its content; content that does not fit scrolls inside the body. */
  @Input() height = DOCK_DEFAULT_HEIGHT;
  /** Emits when the user asks to close it (close button or Escape). */
  @Output() closed = new EventEmitter<void>();

  protected readonly mounted = signal(false);
  protected readonly shown = signal(false);
  /** Height of the panel, which fits its content; the spacer in the page copies it. */
  protected readonly panelHeight = signal(0);

  /** Width of the area the dock lives in (the page content, not the whole viewport). */
  protected readonly width = signal(0);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private resizeObserver?: ResizeObserver;
  private panelObserver?: ResizeObserver;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private panelEl?: HTMLElement;
  /** What had the focus when the dock opened, to give it back when it closes. */
  private returnFocusTo?: HTMLElement;

  /** Names the region after what the consumer puts in the header (the title of the item). */
  protected readonly titleId = `app-dock-title-${nextId++}`;

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['isOpen']) return;
    clearTimeout(this.timer);
    if (this.isOpen) {
      if (!this.mounted()) this.returnFocusTo = document.activeElement as HTMLElement | undefined;
      this.mounted.set(true);
      // Next frame, so the panel is first painted off-screen and then slides in.
      this.timer = setTimeout(() => {
        this.shown.set(true);
        // The panel is where the keyboard goes next (an unfocused click leaves it on the body)
        if (document.activeElement === document.body || !document.activeElement) this.panelEl?.focus({ preventScroll: true });
      }, 20);
    } else {
      this.shown.set(false);
      this.giveFocusBack();
      this.timer = setTimeout(() => { this.mounted.set(false); }, SLIDE_MS);
    }
  }

  @ViewChild('panel') protected set panelRef(panel: ElementRef<HTMLElement> | undefined) {
    this.panelObserver?.disconnect();
    this.panelEl = panel?.nativeElement;
    if (panel && typeof ResizeObserver !== 'undefined') {
      this.panelObserver = new ResizeObserver(() => this.panelHeight.set(panel.nativeElement.offsetHeight));
      this.panelObserver.observe(panel.nativeElement);
    }
  }

  /** Back to what had it before the dock opened, unless the user has moved on to something else since. */
  private giveFocusBack(): void {
    const active = document.activeElement;
    const nowhere = !active || active === document.body || this.host.nativeElement.contains(active);
    const target = this.returnFocusTo;
    this.returnFocusTo = undefined;
    if (nowhere && target?.isConnected) target.focus({ preventScroll: true });
  }

  ngAfterViewInit(): void {
    document.addEventListener('keydown', this.onKeydown, true);
    this.measure();
    // The host spans the page content, so its width follows the side nav opening/collapsing.
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.measure());
      this.resizeObserver.observe(this.host.nativeElement);
    }
  }

  @HostListener('window:resize')
  protected measure(): void {
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.width.set(rect.width);
  }

  ngOnDestroy(): void {
    document.removeEventListener('keydown', this.onKeydown, true);
    this.resizeObserver?.disconnect();
    this.panelObserver?.disconnect();
    clearTimeout(this.timer);
  }

  /** Escape closes the dock, unless it is meant for something on top of it: a modal (a confirmation) or a menu of the dock, which close first.
   * It listens in the capture phase, before the ones that close those, because afterwards they are already gone and the dock would go with them. */
  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.isOpen || event.defaultPrevented) return;
    const modalOpen = !!document.querySelector('.cdk-overlay-container .cdk-overlay-pane');
    const menuOpen = !!this.host.nativeElement.querySelector('[aria-expanded="true"]');
    if (!modalOpen && !menuOpen) this.closed.emit();
  };

  /** In its own area the panel has no `left`: a fixed element without one stays where it would be in the flow, at the left edge of its host,
   * which follows the content when the page scrollbar comes and goes (measuring that edge would go stale, as no size changes). */
  protected get leftStyle(): string {
    return this.span === 'page' ? '0' : 'auto';
  }

  protected get widthStyle(): string {
    return this.span === 'page' ? '100%' : `${this.width()}px`;
  }
}
