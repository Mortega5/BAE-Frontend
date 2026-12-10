import { AfterViewInit, ChangeDetectorRef, Component, DoCheck, ElementRef, HostListener, Injector, OnDestroy, OnInit, ViewChild, afterNextRender, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  faAddressCard,
  faAnglesLeft,
  faArrowRight,
  faArrowRightFromBracket,
  faBars,
  faBoxesStacked,
  faBrain,
  faCartShopping,
  faClipboardCheck,
  faCogs,
  faDisplay,
  faHandHoldingBox,
  faLanguage,
  faMoon,
  faPalette,
  faPieChart,
  faReceipt,
  faSun,
  faUser,
  faUsers
} from '@fortawesome/sharp-solid-svg-icons';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { initFlowbite } from 'flowbite';
import { Subject, Subscription } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import * as uuid from 'uuid';

import { LoginInfo, LoginOrganization } from 'src/app/models/interfaces';
import { LoginServiceService } from 'src/app/services/login-service.service';
import { QrVerifierService } from 'src/app/services/qr-verifier.service';
import { LocaleService } from 'src/app/services/locale.service';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { ProductInventoryPaths } from 'src/app/pages/product-inventory/product-inventory.paths';
import { ProductOrdersPaths } from 'src/app/pages/product-orders/product-orders.paths';
import { DashboardPaths } from 'src/app/pages/dashboard/dashboard.paths';
import { UserProfilePaths } from 'src/app/pages/user-profile/user-profile.paths';
import { EventMessageService } from '../../services/event-message.service';
import { LocalStorageService } from '../../services/local-storage.service';
import { NotificationService } from '../../services/notification.service';
import { RefreshLoginServiceService } from '../../services/refresh-login-service.service';
import { ShoppingCartServiceService } from '../../services/shopping-cart-service.service';
import { ThemeMode, ThemeService } from '../../services/theme.service';
import { NavLink, ThemeAuthUrlsConfig, ThemeConfig } from '../../themes';
import { NgClass, NgTemplateOutlet, UpperCasePipe } from '@angular/common';
import { FaIconComponent, FaLayersComponent, FaLayersCounterComponent } from '@fortawesome/angular-fontawesome';
import { DropdownPanelComponent } from '../dropdown-panel/dropdown-panel.component';
import { ButtonComponent } from '../button/button.component';
import { CartDrawerComponent } from '../cart-drawer/cart-drawer.component';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
@Component({
    selector: 'bae-header',
    templateUrl: './header.component.html',
    styleUrls: ['./header.component.css'],
    imports: [ActivateDirective, NgClass, NgTemplateOutlet, FaIconComponent, DropdownPanelComponent, RouterLink, ButtonComponent, FaLayersComponent, FaLayersCounterComponent, CartDrawerComponent, UpperCasePipe, TranslatePipe]
})
export class HeaderComponent implements OnInit, AfterViewInit, DoCheck, OnDestroy {
  private translate = inject(TranslateService);
  private localeService = inject(LocaleService);
  private localStorage = inject(LocalStorageService);
  private loginService = inject(LoginServiceService);
  private cdr = inject(ChangeDetectorRef);
  private injector = inject(Injector);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private qrVerifier = inject(QrVerifierService);
  private themeService = inject(ThemeService);
  private sc = inject(ShoppingCartServiceService);
  private refreshApi = inject(RefreshLoginServiceService);
  private notificationService = inject(NotificationService);

  readonly userProfilePaths = UserProfilePaths;
  readonly productInventoryPaths = ProductInventoryPaths;
  readonly adminPaths = AdminPaths;
  readonly productOrdersPaths = ProductOrdersPaths;
  readonly dashboardPaths = DashboardPaths;

  @ViewChild('navbarbutton') navbarbutton?: ElementRef<HTMLElement>;

  providerThemeName = environment.providerThemeName;
  isProduction = environment.isProduction;
  // Getters, not snapshots: the header lives for the whole session, so an admin toggling
  // these flags in Admin > Features would otherwise only see the menu change after a reload.
  get quotesEnabled(): boolean {
    return environment.QUOTES_ENABLED;
  }
  // Tenders run on the quote service: hidden unless quotes are on too, same as the route guard
  get tenderEnabled(): boolean {
    return environment.TENDER_ENABLED && environment.QUOTES_ENABLED;
  }

  knowledge = environment.KNOWLEDGE_BASE_URL;
  knowledge_onboarding = environment.KB_ONBOARDING_GUIDELINES_URL;
  knowledge_guidelines = environment.KB_GUIDELNES_URL;
  registration = environment.REGISTRATION_FORM_URL;
  ticketing = environment.TICKETING_SYSTEM_URL;
  analyticsEnabled = environment.analyticsEnabled;
  analytics = environment.analytics;
  domeAbout = environment.DOME_ABOUT_LINK;
  domePublish = environment.DOME_PUBLISH_LINK;

  sellerRole = environment.SELLER_ROLE;
  orgAdminRole = environment.ORG_ADMIN_ROLE;
  certifierRole = environment.CERTIFIER_ROLE;

  langs: string[] = [];
  defaultLang: string | undefined;

  showCart = false;
  is_logged = false;
  showLogin = false;

  loggedAsOrg = false;
  isAdmin = false;

  loginInfo: LoginInfo | null = null;
  orgs: LoginOrganization[] = [];

  username = '';
  email = '';
  usercharacters = '';

  roles: string[] = [];

  isNavBarOpen = false;
  flagDropdownOpen = false;
  themeDropdownOpen = false;
  providerThemeDropdownOpen = false;
  userDropdownOpen = false;
  /** Id of the navigation link whose submenu is open, if any. */
  openNavMenu: string | null = null;
  orgsDropdownOpen = false;
  private orgsCloseTimer?: ReturnType<typeof setTimeout>;

  cartCount = 0;
  scrolled = false;

  qrWindow: Window | null = null;
  statePair = '';

  currentTheme: ThemeConfig | null = null;
  headerLinks: NavLink[] = [];

  /** A theme with many links (DOME has five) doesn't fit the desktop layout below xl, so it
   * switches to the burger menu one breakpoint later than a short nav like BAE's. */
  get longNav(): boolean {
    return this.visibleLinks.length > 3;
  }

  /** The theme's links the user can see: the ones that ask for a login are left out until there is one. */
  get visibleLinks(): NavLink[] {
    return this.headerLinks.filter(link => !link.requiresLogin || this.is_logged);
  }
  themeAuthUrls?: ThemeAuthUrlsConfig;
  /** Dev-only: lets a developer try out every registered provider theme without
   * changing environment config. Never shown in production. */
  availableProviderThemes: ThemeConfig[] = [];

  themeMode: ThemeMode = ThemeMode.System;
  protected readonly ThemeMode = ThemeMode;

  private themeSubscription: Subscription = new Subscription();
  private destroy$ = new Subject<void>();

  get themeModeIcon() {
    switch (this.themeMode) {
      case ThemeMode.Light: return this.lightIcon;
      case ThemeMode.Dark: return this.darkIcon;
      default: return this.systemIcon;
    }
  }

  setThemeMode(mode: ThemeMode): void {
    this.themeService.setThemeMode(mode);
    this.themeDropdownOpen = false;
  }

  toggleThemeDropdown(event: Event): void {
    event.stopPropagation();
    this.themeDropdownOpen = !this.themeDropdownOpen;
    if (this.themeDropdownOpen) {
      // Its own stopPropagation() above keeps the document:click listener that
      // would otherwise close both dropdowns from ever firing for this click,
      // so the other dropdown has to be closed explicitly here instead.
      this.providerThemeDropdownOpen = false;
      this.flagDropdownOpen = false;
      this.closeUserDropdown();
    }
  }

  selectProviderTheme(theme: ThemeConfig): void {
    this.themeService.initializeProviderTheme(theme.name);
    this.providerThemeDropdownOpen = false;
  }

  toggleProviderThemeDropdown(event: Event): void {
    event.stopPropagation();
    this.providerThemeDropdownOpen = !this.providerThemeDropdownOpen;
    if (this.providerThemeDropdownOpen) {
      this.themeDropdownOpen = false;
      this.flagDropdownOpen = false;
      this.closeUserDropdown();
    }
  }

  toggleFlagDropdown(event: Event): void {
    event.stopPropagation();
    this.flagDropdownOpen = !this.flagDropdownOpen;
    if (this.flagDropdownOpen) {
      this.themeDropdownOpen = false;
      this.providerThemeDropdownOpen = false;
      this.closeUserDropdown();
    }
  }

  toggleNavMenu(id: string, event: Event): void {
    event.stopPropagation();
    const open = this.openNavMenu !== id;
    this.closeUserDropdown();
    if (open) {
      this.openNavMenu = id;
      this.themeDropdownOpen = false;
      this.providerThemeDropdownOpen = false;
      this.flagDropdownOpen = false;
    }
  }

  toggleUserDropdown(event: Event): void {
    event.stopPropagation();
    const open = !this.userDropdownOpen;
    this.closeUserDropdown();
    if (open) {
      this.userDropdownOpen = true;
      this.themeDropdownOpen = false;
      this.providerThemeDropdownOpen = false;
      this.flagDropdownOpen = false;
    }
  }

  /** The organisations submenu opens on hover (as before) and on click for touch screens; it closes a moment after the pointer leaves
   * so the pointer can cross from the "change session" item to the submenu. */
  openOrgsDropdown(): void {
    clearTimeout(this.orgsCloseTimer);
    this.orgsDropdownOpen = true;
  }

  toggleOrgsDropdown(event: Event): void {
    event.stopPropagation();
    clearTimeout(this.orgsCloseTimer);
    this.orgsDropdownOpen = !this.orgsDropdownOpen;
  }

  scheduleOrgsDropdownClose(): void {
    clearTimeout(this.orgsCloseTimer);
    this.orgsCloseTimer = setTimeout(() => {
      this.orgsDropdownOpen = false;
      this.cdr.markForCheck();
    }, 150);
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closeUserDropdown();
  }

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled = window.scrollY > 10;
  }

  @HostListener('document:click')
  onClick() {
    if (this.showCart) {
      this.showCart = false;
      this.cdr.markForCheck();
    }
    if (this.isNavBarOpen) {
      this.isNavBarOpen = false;
    }
    if (this.themeDropdownOpen) {
      this.themeDropdownOpen = false;
    }
    if (this.providerThemeDropdownOpen) {
      this.providerThemeDropdownOpen = false;
    }
    if (this.flagDropdownOpen) {
      this.flagDropdownOpen = false;
    }
    this.closeUserDropdown();
  }

  @HostListener('window:resize')
  onResize() {
    if (this.isNavBarOpen) {
      this.navbarbutton?.nativeElement.blur();
      this.isNavBarOpen = false;
    }
  }

  ngDoCheck(): void {
    if (this.qrWindow && this.qrWindow.closed) {
      this.qrVerifier.stopChecking(this.qrWindow);
      this.qrWindow = null;
    }
  }

  ngOnInit(): void {
    this.langs = this.localeService.availableLangs;
    this.defaultLang = this.localeService.currentLang;
    this.localeService.currentLang$.pipe(takeUntil(this.destroy$)).subscribe(lang => {
      this.defaultLang = lang;
      this.cdr.markForCheck();
    });

    if (!this.isProduction) {
      this.availableProviderThemes = this.themeService.getAvailableThemes();
    }

    this.themeSubscription = this.themeService.currentTheme$.subscribe(theme => {
      this.currentTheme = theme;
      this.themeAuthUrls = theme?.authUrls;

      const links = theme?.links?.headerLinks || [];
      this.headerLinks = this.resolveLinksEnv(links);
      this.cdr.markForCheck();

      if (theme?.links) {
        theme.links.headerLinks = this.headerLinks;
      }
    });

    this.themeService.themeMode$.pipe(takeUntil(this.destroy$)).subscribe(mode => {
      this.themeMode = mode;
      this.cdr.markForCheck();
    });

    this.hydrateLoginFromStorage();

    this.sc.cart$.pipe(takeUntil(this.destroy$)).subscribe(cart => {
      this.cartCount = cart.length;
      this.cdr.markForCheck();
    });

    this.eventMessage.messages$.pipe(takeUntil(this.destroy$)).subscribe(ev => {
      if (ev.type === 'ToggleCartDrawer') {
        this.showCart = false;
        this.cdr.markForCheck();
      }

      if (ev.type === 'LoginProcess') {
        this.hydrateLoginFromStorage();
      }
    });

    initFlowbite();
  }

  ngAfterViewInit(): void {
    initFlowbite();
  }

  ngOnDestroy(): void {
    clearTimeout(this.orgsCloseTimer);
    this.qrWindow?.close();
    this.qrWindow = null;

    this.themeSubscription.unsubscribe();

    this.destroy$.next();
    this.destroy$.complete();
  }


  private resolveLinksEnv(links: NavLink[]): NavLink[] {
    const walk = (arr: NavLink[]): NavLink[] =>
      arr.map(link => {
        const out: NavLink = { ...link };
        if (link.environmentName) {
          out.url = ((environment as Record<string, unknown>)[link.environmentName] as string) || '';
        }
        if (link.children?.length) {
          out.children = walk(link.children);
        }
        return out;
      });

    return walk(links);
  }

  private hydrateLoginFromStorage() {
    const aux = this.localStorage.getValidLoginInfo();

    if (!aux) {
      this.resetLoginState();
      return;
    }

    this.loginInfo = aux;
    this.is_logged = true;
    this.orgs = aux.organizations ?? [];

    this.isAdmin = (aux.roles ?? []).some(r => r.name === environment.ADMIN_ROLE);

    if (aux.logged_as === aux.id) {
      this.loggedAsOrg = false;
      this.username = aux.user;
      this.usercharacters = (aux.user?.slice(0, 2) || '').toUpperCase();
      this.email = aux.email;
      this.roles = (aux.roles ?? []).map(r => r.name);
    } else {
      const loggedOrg = this.orgs.find((o) => o.id === aux.logged_as);
      this.loggedAsOrg = true;
      this.username = loggedOrg?.name ?? '';
      this.usercharacters = (this.username.slice(0, 2) || '').toUpperCase();
      this.email = loggedOrg?.description ?? '';
      this.roles = (loggedOrg?.roles ?? []).map((r) => r.name);
    }

    this.cdr.markForCheck();
    // Flowbite binds data-dropdown-toggle by scanning the DOM, and the nav menus that depend on the login only exist once this state
    // is drawn: without a zone nothing draws them before an earlier initFlowbite() runs, so bind again after the next render.
    afterNextRender(() => initFlowbite(), { injector: this.injector });
  }

  private resetLoginState() {
    this.is_logged = false;
    this.isAdmin = false;
    this.loggedAsOrg = false;
    this.loginInfo = null;
    this.orgs = [];
    this.roles = [];
    this.username = '';
    this.email = '';
    this.usercharacters = '';
    this.cdr.markForCheck();
  }

  goToCatalogSearch(id: string) {
    this.router.navigate(['/search/catalogue', id]);
  }

  goTo(path: string) {
    this.closeUserDropdown();
    this.router.navigate([path]);
  }

  toggleCartDrawer() {
    this.showCart = !this.showCart;
    this.cdr.markForCheck();
  }

  toggleNavBar() {
    this.isNavBarOpen = !this.isNavBarOpen;
  }

  switchLanguage(language: string) {
    this.localeService.setLanguage(language);
    this.flagDropdownOpen = false;
  }

  async logout() {
    this.closeUserDropdown();
    this.localStorage.removeLoginInfo();
    this.resetLoginState();
    this.refreshApi.stopInterval();
    this.eventMessage.emitLogin({} as LoginInfo);

    if (this.router.url === '/') {
      window.location.reload();
    } else {
      this.router.navigate(['/']);
    }

    try {
      await this.loginService.logout();
    } finally {
      this.cdr.markForCheck();
    }
  }

  changeSession(idx: number, exitOrgLogin: boolean) {
    this.closeUserDropdown();

    const aux = this.localStorage.getObject('login_items') as LoginInfo;
    if (JSON.stringify(aux) === '{}') return;

    if (exitOrgLogin) {
      this.loginInfo = {
        id: aux.id,
        user: aux.user,
        email: aux.email,
        token: aux.token,
        expire: aux.expire,
        partyId: aux.partyId,
        roles: aux.roles,
        organizations: aux.organizations,
        logged_as: aux.id
      } as LoginInfo;

      this.localStorage.setObject('login_items', this.loginInfo);
      this.eventMessage.emitChangedSession(this.loginInfo);
      this.hydrateLoginFromStorage();
      initFlowbite();
      this.notificationService.showInfo(this.translate.instant('HEADER._session_switched_personal'));
      return;
    }

    const org = this.orgs[idx];
    if (!org) return;

    this.loginInfo = {
      id: aux.id,
      user: aux.user,
      email: aux.email,
      token: aux.token,
      expire: aux.expire,
      partyId: aux.partyId,
      roles: aux.roles,
      organizations: aux.organizations,
      logged_as: org.id
    } as LoginInfo;

    this.localStorage.setObject('login_items', this.loginInfo);
    this.eventMessage.emitChangedSession(this.loginInfo);
    this.hydrateLoginFromStorage();
    initFlowbite();
    this.notificationService.showInfo(this.translate.instant('HEADER._session_switched_org', { org: org.name }));
  }

  closeUserDropdown() {
    clearTimeout(this.orgsCloseTimer);
    this.userDropdownOpen = false;
    this.orgsDropdownOpen = false;
    this.openNavMenu = null;
    this.cdr.markForCheck();
  }

  onLoginClick() {
    if (environment.SIOP_INFO.enabled === true && this.qrVerifier.intervalId === undefined) {
      this.statePair = uuid.v4();

      let verifierUrl =
        `${environment.SIOP_INFO.verifierHost}${environment.SIOP_INFO.verifierQRCodePath}` +
        `?state=${this.statePair}&client_id=${environment.SIOP_INFO.clientID}`;

      if (environment.SIOP_INFO.isRedirection) {
        const oldUrl = new URL(window.location.href);
        const newUrl = new URL(oldUrl.origin);
        newUrl.pathname = environment.SIOP_INFO.requestUri;

        const finalUrl = newUrl.toString();
        const nonce = uuid.v4();

        verifierUrl =
          `${verifierUrl}&response_type=code&request_uri=${finalUrl}` +
          `&scope=openid%20learcredential&nonce=${nonce}`;

        window.location.href = verifierUrl;
        return;
      }

      const originalUrl = new URL(environment.SIOP_INFO.callbackURL);
      const newUrl = new URL(window.location.href);

      newUrl.pathname = originalUrl.pathname;
      newUrl.search = originalUrl.search;

      const finalUrl = newUrl.toString();
      verifierUrl = `${verifierUrl}&client_callback=${finalUrl}`;

      this.qrWindow = this.qrVerifier.launchPopup(verifierUrl, 'Scan QR code', 500, 500);
      this.qrVerifier.pollServer(this.qrWindow, this.statePair);
      return;
    }

    if (environment.SIOP_INFO.enabled === false) {
      window.location.replace(`${environment.BASE_URL}/login`);
    }
  }

  protected readonly faCartShopping = faCartShopping;
  protected readonly faHandHoldingBox = faHandHoldingBox;
  protected readonly faAddressCard = faAddressCard;
  protected readonly faArrowRightFromBracket = faArrowRightFromBracket;
  protected readonly faBoxesStacked = faBoxesStacked;
  protected readonly faClipboardCheck = faClipboardCheck;
  protected readonly faBrain = faBrain;
  protected readonly faAnglesLeft = faAnglesLeft;
  protected readonly faUser = faUser;
  protected readonly faUsers = faUsers;
  protected readonly faCogs = faCogs;
  protected readonly faReceipt = faReceipt;
  protected readonly faPieChart = faPieChart;
  protected readonly faBars = faBars;
  protected readonly faArrowRight = faArrowRight;
  protected readonly lightIcon = faSun;
  protected readonly darkIcon = faMoon;
  protected readonly systemIcon = faDisplay;
  protected readonly paletteIcon = faPalette;
  protected readonly languageIcon = faLanguage;
}
