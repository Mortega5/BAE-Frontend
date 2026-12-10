import { NgClass, NgTemplateOutlet } from '@angular/common';
import { AfterContentChecked, AfterViewChecked, Component, ContentChildren, ElementRef, EventEmitter, Input, NgZone, OnDestroy, Output, QueryList, ViewChild, ViewChildren, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { TranslatePipe } from '@ngx-translate/core';
import { findButtonIcon } from 'src/app/config/popular-icons';
import { TabDirective } from './tab.directive';

interface IndicatorPlacement { x: number; y: number; width: number; height: number; }

/** Where the indicator of the last strip of each continuity group stopped, and when that strip was destroyed. */
const lastPlacements = new Map<string, IndicatorPlacement & { at: number }>();
/** How long after a strip is destroyed the next one of its group still continues from where it stopped: long enough for a route change. */
const CONTINUITY_MS = 1500;

/** Shared tab strip (a muted track with a raised active pill, or the classic underline), consolidating the hand-rolled "As customer / As provider"
 * tabs duplicated across product-orders and quotes. Tabs are declared as
 * `<ng-template appTab>` children; the active one's template is rendered below the strip,
 * followed by anything projected directly (a body shared by every tab). */
@Component({
    selector: 'app-tabs',
    imports: [NgClass, NgTemplateOutlet, FaIconComponent, TranslatePipe],
    templateUrl: './tabs.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './tabs.component.scss'
})
export class TabsComponent implements AfterContentChecked, AfterViewChecked, OnDestroy {
  private zone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);
  private lastTabsSignature = '';

  /** tabId of the active tab. Falls back to the first visible tab when unset or hidden. */
  @Input() activeTab?: string;
  @Output() activeTabChange = new EventEmitter<string>();
  /** Stretches the tabs to share the full width of the strip. */
  @Input() fullWidth = false;
  /** 'pill' (default): tabs on a muted track, the active one raised with a shadow. 'underline': the classic
   * strip with a line under the active tab. */
  @Input() variant: 'pill' | 'underline' = 'pill';
  /** Tighter tabs (less padding on each and a smaller gap to what is under them), for panels such as the docks. The gap is the tabs' own:
   * whoever uses them adds no spacing of their own. */
  @Input() dense = false;
  /** Tab strips that replace each other when the route changes (a list per tab, each with its own strip) share a key: the indicator of the new one
   * slides from where the old one stopped, as it does when the strip stays. Without a key, a new strip draws its indicator in place. */
  @Input() continuityKey?: string;

  @ContentChildren(TabDirective) tabs!: QueryList<TabDirective>;
  @ViewChild('strip') private strip?: ElementRef<HTMLElement>;
  @ViewChild('indicator') private indicator?: ElementRef<HTMLElement>;
  @ViewChildren('tabButton') private buttons?: QueryList<ElementRef<HTMLElement>>;

  private resizeObserver?: ResizeObserver;
  private observing = false;
  private lastPlacement = '';
  private placed?: IndicatorPlacement;

  /** The tabs are declared by the host as directives: their inputs (a count, a hidden flag) change in the host's own pass, not through
   * an input of this component (and the host sets them after this component's own DoCheck), so what the strip draws from them is compared once the content is checked and a check is scheduled when it moved. */
  ngAfterContentChecked(): void {
    const signature = (this.tabs?.map(tab => [tab.tabId, tab.appTab, tab.tabHidden, tab.tabCount, tab.tabIcon, tab.dataCy].join('|')) ?? []).join(';');
    if (signature !== this.lastTabsSignature) {
      this.lastTabsSignature = signature;
      this.cdr.markForCheck();
    }
  }

  ngAfterViewChecked(): void {
    this.placeIndicator();
    if (!this.observing && this.strip && typeof ResizeObserver !== 'undefined') {
      // The strip changes size with the window or its container, which moves the tabs
      this.observing = true;
      this.zone.runOutsideAngular(() => {
        this.resizeObserver = new ResizeObserver(() => this.placeIndicator());
        this.resizeObserver.observe(this.strip!.nativeElement);
      });
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.continuityKey && this.placed) lastPlacements.set(this.continuityKey, { ...this.placed, at: Date.now() });
  }

  /** Puts the indicator (the raised pill) behind the active tab. Written straight to the element: it is a presentation detail, and
   * binding it would change a value after the view was checked. */
  private placeIndicator(): void {
    const indicator = this.indicator?.nativeElement;
    const index = this.visibleTabs.findIndex(tab => tab === this.currentTab);
    const button = this.buttons?.get(index)?.nativeElement;
    if (!indicator || !button) return;
    // The button's box inside the strip, whatever row it wrapped to; the strip is the positioned parent
    const x = button.parentElement!.offsetLeft;
    // The pill covers the whole tab; the underline sits on the strip's bottom edge, with the height its class gives it
    const pill = this.isPill;
    const y = pill
      ? button.parentElement!.offsetTop
      : button.parentElement!.offsetTop + button.offsetHeight - indicator.offsetHeight;
    const width = button.offsetWidth;
    const height = pill ? button.offsetHeight : 0;
    const placement = `${pill}|${x}|${y}|${width}|${height}`;
    if (placement === this.lastPlacement) return;
    const first = this.lastPlacement === '';
    this.lastPlacement = placement;
    const from = first ? this.previousPlacement() : undefined;
    if (from) {
      // Starts where the strip it replaces stopped, then moves to its tab with the transition on
      this.draw(indicator, from, pill);
      void indicator.offsetWidth;
      indicator.classList.add('is-placed');
    }
    this.placed = { x, y, width, height };
    this.draw(indicator, this.placed, pill);
    // The first position is set without a transition, then it is turned on
    if (first && !from) requestAnimationFrame(() => indicator.classList.add('is-placed'));
  }

  private draw(indicator: HTMLElement, at: IndicatorPlacement, pill: boolean): void {
    indicator.style.width = `${at.width}px`;
    indicator.style.height = pill ? `${at.height}px` : '';
    indicator.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }

  /** Where the strip of the same group that was destroyed just before this one stopped, if it was a moment ago. */
  private previousPlacement(): IndicatorPlacement | undefined {
    const last = this.continuityKey ? lastPlacements.get(this.continuityKey) : undefined;
    return last && Date.now() - last.at < CONTINUITY_MS ? last : undefined;
  }

  get isPill(): boolean {
    return this.variant === 'pill';
  }

  get visibleTabs(): TabDirective[] {
    return this.tabs?.filter(tab => !tab.tabHidden) ?? [];
  }

  get currentTab(): TabDirective | undefined {
    const visible = this.visibleTabs;
    return visible.find(tab => tab.tabId === this.activeTab) ?? visible[0];
  }

  select(tab: TabDirective) {
    if (tab.tabId === this.currentTab?.tabId) return;
    this.activeTab = tab.tabId;
    this.activeTabChange.emit(tab.tabId);
  }

  iconFor(tab: TabDirective) {
    return tab.tabIcon ? findButtonIcon(tab.tabIcon) : undefined;
  }
}
