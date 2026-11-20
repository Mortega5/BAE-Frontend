import { Location } from '@angular/common';
import { Directive, ElementRef, HostListener, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { Subscription } from 'rxjs';

/** Opens a route of the app in a new tab when the host is clicked. For the buttons (app-button wraps a <button>, so `routerLink` on it
 * could only navigate in the same tab). The route is given like to `router.navigate`: the path, or the segments of it. The host gets a
 * tooltip that says it opens in a new tab, in the current language. */
@Directive({ selector: '[appNewTabLink]', standalone: true })
export class NewTabLinkDirective implements OnInit, OnDestroy {
  @Input({ required: true }) appNewTabLink: string | any[] = '';

  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly translate = inject(TranslateService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private languageChanges?: Subscription;

  ngOnInit(): void {
    this.setTooltip();
    this.languageChanges = this.translate.onLangChange.subscribe(() => this.setTooltip());
  }

  ngOnDestroy(): void {
    this.languageChanges?.unsubscribe();
  }

  private setTooltip(): void {
    this.host.nativeElement.setAttribute('title', this.translate.instant('NEW_TAB_LINK._tooltip'));
  }

  @HostListener('click')
  protected open(): void {
    const commands = Array.isArray(this.appNewTabLink) ? this.appNewTabLink : [this.appNewTabLink];
    const url = this.location.prepareExternalUrl(this.router.serializeUrl(this.router.createUrlTree(commands)));
    window.open(url, '_blank', 'noopener');
  }
}
