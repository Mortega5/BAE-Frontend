import { NgClass } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, SecurityContext, inject } from '@angular/core';
import { FormControl } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { initFlowbite } from 'flowbite';
import moment from 'moment';
import { map, Subject, takeUntil } from 'rxjs';
import { LoginInfo } from 'src/app/models/interfaces';
import { ProductOffering } from 'src/app/models/product.model';
import { FeaturedComponent } from 'src/app/offerings/featured/featured.component';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { LoginServiceService } from 'src/app/services/login-service.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { StatsServiceService } from 'src/app/services/stats-service.service';
import { ThemeService } from 'src/app/services/theme.service';
import { ThemeConfig } from 'src/app/themes';
import { environment } from 'src/environments/environment';
import { LandingCustomersComponent } from './landing-customers/landing-customers.component';
import { LandingEcosystemComponent } from './landing-ecosystem/landing-ecosystem.component';
import { LandingHeroComponent } from './landing-hero/landing-hero.component';
import { LandingProvidersComponent } from './landing-providers/landing-providers.component';
import { LandingNewsComponent } from './landing-news/landing-news.component';
import { LandingServicesComponent } from './landing-services/landing-services.component';
import { LandingStatsComponent } from './landing-stats/landing-stats.component';
import { LandingWhatsDome } from './landing-whatsdome/landing-whatsdome.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { SearchInputComponent } from 'src/app/shared/search-input/search-input.component';

export interface ILandingStats {
  services: number;
  providers: number;
}

@Component({
    selector: 'app-landing',
    templateUrl: './landing.component.html',
    styleUrl: './landing.component.css',
    imports: [TranslatePipe, FeaturedComponent, NgClass, LandingWhatsDome, LandingHeroComponent, LandingStatsComponent, LandingServicesComponent, LandingCustomersComponent, LandingProvidersComponent, LandingNewsComponent, LandingEcosystemComponent, ButtonComponent, SearchInputComponent]
})
export class LandingComponent implements OnInit, OnDestroy {
  private productService = inject(ApiServiceService);
  private domSanitizer = inject(DomSanitizer);
  private route = inject(ActivatedRoute);
  private loginService = inject(LoginServiceService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private statsService = inject(StatsServiceService);
  private themeService = inject(ThemeService);
  private notificationService = inject(NotificationService);

  customersLink = environment.DOME_CUSTOMER_REGISTER_LINK;
  providersLink = environment.DOME_REGISTER_LINK;


  private unSub = new Subject<void>();
  productOfferings?: ProductOffering[];
  protected MAX_CATEGORIES_PER_PRODUCT_OFFERING = 3;

  providerThemeName = environment.providerThemeName;
  currentTheme: ThemeConfig | null = null;

  private rotationIntervalId?: ReturnType<typeof setInterval>;

  isFilterPanelShown = false;
  searchField = new FormControl();

  domeRegister: string = environment.DOME_REGISTER_LINK;

  services: string[] = [];
  publishers: string[] = [];
  currentIndexServ = 0;
  currentIndexPub = 0;
  delay = 2000;

  stats?: ILandingStats;

  ngOnInit() {
    this.themeService.currentTheme$.pipe(takeUntil(this.unSub)).subscribe((theme) => {
      this.currentTheme = theme;
      this.cdr.markForCheck();
    });

    this.getFirstThreeRandomProductOfferings();
    this.checkRouteForToken();
    this.getStats();
  }

  private startTagTransition() {
    if (this.rotationIntervalId) {
      clearInterval(this.rotationIntervalId);
    }

    this.rotationIntervalId = setInterval(() => {
      if (this.services.length > 0) {
        this.currentIndexServ = (this.currentIndexServ + 1) % this.services.length;
      }
      if (this.publishers.length > 0) {
        this.currentIndexPub = (this.currentIndexPub + 1) % this.publishers.length;
      }
      this.cdr.markForCheck();
    }, this.delay);
  }

  private getStats() {
    this.statsService.getStats().then((data) => {
      this.services = data?.services || [];
      this.publishers = data?.organizations || [];

      this.stats = {
        services: this.services.length,
        providers: this.publishers.length,
      };

      this.startTagTransition();
      this.cdr.markForCheck();
    });
  }

  private checkRouteForToken() {
    const token = this.route.snapshot.queryParamMap.get('token')
    if (token != null) {
      console.log(`Token ${token}`)
      this.loginService.getLogin(token).then((data) => {
        const info = {
          id: data.id,
          user: data.username,
          email: data.email,
          token: data.accessToken,
          expire: data.expire,
          partyId: data.partyId,
          roles: data.roles,
          organizations: data.organizations,
          logged_as: data.id,
        } as LoginInfo;

        // Using organization session by default if provided
        if (info.organizations != null && info.organizations.length > 0) {
          info.logged_as = info.organizations[0].id;
        }

        this.localStorage.addLoginInfo(info);
        this.eventMessage.emitLogin(info);
        initFlowbite();
        this.cdr.markForCheck();
      }).catch((error) => {
        console.error('Error exchanging login token', error);
        this.notificationService.showError('There was an error logging you in. Please try again.');
        this.cdr.markForCheck();
      });
      this.router.navigate(['/']);
    } else {
      const aux = this.localStorage.getObject('login_items') as LoginInfo;
      if (JSON.stringify(aux) != '{}') {
        console.debug(aux);
        console.debug('moment');
        console.info(`Expire: ${new Date(aux['expire'] * 1000)}`);
        console.debug(`Now: ${Date.now()}`);
        console.debug(`Remain: ${aux['expire'] - moment().unix()}s`);
        console.debug(aux['expire'] - moment().unix() <= 5);
      }
    }

    this.cdr.markForCheck();
    console.log('----')
  }

  private getFirstThreeRandomProductOfferings(): void {
    this.productService
      .getAllProducts()
      .pipe(
        map((items) =>
          items.map((el) => ({
            ...el,
            description: el.description
              ? (this.domSanitizer.sanitize(SecurityContext.HTML, el.description) ?? undefined)
              : el.description,
          })),
        ),
        map((items) => {
          const result = new Set<number>();
          const max = Math.min(15, items.length);

          while (result.size < max) {
            result.add(Math.floor(Math.random() * items.length));
          }

          return [...result].map((i) => items[i]);
        }),
        takeUntil(this.unSub),
      )
      .subscribe((picked) => {
        this.productService.getProductsDetails(picked).then((data) => {
          this.productOfferings = (data as ProductOffering[]).filter((offering) =>
            offering.attachment?.some(
              (a) => a.attachmentType === 'Picture' || a.name === 'Profile Picture'
            )
          );
          this.cdr.markForCheck();
        })
      });
  }

  goToSearch() {
    this.router.navigate(['/search']);
  }

  filterSearch() {
    if (this.searchField.value != '' && this.searchField.value != null) {
      this.router.navigate(['/search'], { queryParams: { keyword: this.searchField.value } });
    } else {
      this.router.navigate(['/search']);
    }
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if (str) {
      return str.split(/\s+/).some((word) => word.length > threshold);
    }
    return false;
  }

  ngOnDestroy() {
    if (this.rotationIntervalId) {
      clearInterval(this.rotationIntervalId);
    }

    this.unSub.next();
    this.unSub.complete();
  }
}
