import { Component, HostBinding, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { initFlowbite } from 'flowbite';
import {LocalStorageService} from "./services/local-storage.service";
import {Category} from "./models/interfaces";
import {EventMessageService} from "./services/event-message.service";
import { NavigationEnd, RouterOutlet } from '@angular/router';
import { Router } from '@angular/router';
import { LoginInfo } from 'src/app/models/interfaces';
import { RefreshLoginServiceService } from "src/app/services/refresh-login-service.service";
import moment from 'moment';
import {ThemeService} from "./services/theme.service";
import { LocaleService } from './services/locale.service';
import {environment} from "../environments/environment";
import { filter } from 'rxjs';
import { HeaderComponent } from './shared/header/header.component';
import { NotificationComponent } from './shared/notification/notification.component';
import { OrganizationProfileNoticeComponent } from './shared/organization-profile-notice/organization-profile-notice.component';
import { FooterComponent } from './shared/footer/footer.component';
import { ChatbotWidgetComponent } from './chatbot-widget/chatbot-widget.component';


@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [HeaderComponent, NotificationComponent, OrganizationProfileNoticeComponent, RouterOutlet, FooterComponent, ChatbotWidgetComponent]
})
export class AppComponent implements OnInit {
  private localeService = inject(LocaleService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private themeService = inject(ThemeService);
  private refreshApi = inject(RefreshLoginServiceService);

  /** Turns every Angular animation off for whoever asks the system for less motion. */
  @HostBinding('@.disabled') readonly reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  title = 'BAE Marketplace';
  showPanel = false;
  providerThemeName=environment.providerThemeName;
  isProduction:boolean = environment.isProduction;
  showHeaderAndFooter = false;
  isWorkspaceRoute = false;
  private workspaceRoutes = ['/dashboard'];

  constructor() {
    this.localeService.init().subscribe();
    if(!this.localStorage.getObject('selected_categories'))
      this.localStorage.setObject('selected_categories', []);

    /*this.eventMessage.messages$.subscribe(ev => {
      if(ev.type === 'AddedFilter' || ev.type === 'RemovedFilter') {
        this.checkPanel();
      }

    })*/

  }
  ngOnInit(): void {
    const providerThemeName = environment.providerThemeName;
    this.themeService.initializeProviderTheme(providerThemeName);

    initFlowbite();
    if(!this.localStorage.getObject('selected_categories'))
      this.localStorage.setObject('selected_categories', []);
    if(!this.localStorage.getObject('cart_items'))
      this.localStorage.setObject('cart_items', []);
    if(!this.localStorage.getObject('login_items'))
      this.localStorage.setObject('login_items', {});
    if(!this.localStorage.getObject('feedback'))
      this.localStorage.setObject('feedback', {});
    //this.checkPanel();
    this.eventMessage.messages$.subscribe(ev => {
      if(ev.type === 'LoginProcess') {
        this.refreshApi.stopInterval();
        const info = ev.value as LoginInfo;

        // An empty payload (logout) carries no expire; just stop the
        // refresh loop instead of scheduling one with a NaN duration.
        if (info?.expire) {
          this.refreshApi.startInterval(((info.expire - moment().unix())-4)*1000, ev);
          initFlowbite();
        }
      }
    })
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      this.refreshApi.stopInterval();
      this.refreshApi.startInterval(((aux.expire - moment().unix())-4)*1000, aux);
      initFlowbite();
    }

    // Keep other open tabs in sync: a login/logout/session-switch there
    // changes `login_items` here too, but nothing re-reads it in this tab
    // without this — the UI (header) and the refresh loop would go stale.
    window.addEventListener('storage', (event: StorageEvent) => {
      if (event.key === 'login_items') {
        this.eventMessage.emitLogin(this.localStorage.getValidLoginInfo() ?? {} as LoginInfo);
      }
    });

    this.isWorkspaceRoute = this.workspaceRoutes.some(r => this.router.url.startsWith(r));
    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd => event instanceof NavigationEnd,
        ),
      )
      .subscribe((ev: NavigationEnd) => {
        this.isWorkspaceRoute = this.workspaceRoutes.some(r => ev.urlAfterRedirects.startsWith(r));
        window.scrollTo({ top: 0, behavior: 'smooth' }); // or just window.scrollTo(0, 0);
      });

  }

  /*checkPanel() {
    const filters = this.localStorage.getObject('selected_categories') as Category[] || [] ;
    const oldState = this.showPanel;
    this.showPanel = filters.length > 0;
    if(this.showPanel != oldState) {
      this.eventMessage.emitFilterShown(this.showPanel);
      this.localStorage.setItem('is_filter_panel_shown', this.showPanel.toString())
    }
  }*/

 
}
