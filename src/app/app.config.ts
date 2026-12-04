import { DatePipe, registerLocaleData } from '@angular/common';
import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import localeEs from '@angular/common/locales/es';
import { ApplicationConfig, LOCALE_ID, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { TranslateLoader, provideTranslateService } from '@ngx-translate/core';
import { provideMarkdown } from 'ngx-markdown';
import { MatomoInitializationMode, MatomoInitializerService, provideMatomo, withRouter } from 'ngx-matomo-client';
import { appConfigFactory } from './app-config-factory';
import { routes } from './app.routes';
import { RequestInterceptor } from './interceptors/requests-interceptor';
import { AppInitService } from './services/app-init.service';
import { DynamicLocaleId } from './services/dynamic-locale-id';
import { GoogleTagManagerService } from './services/google-tag-manager.service';
import { LocaleService } from './services/locale.service';
import { ThemeAwareTranslateLoader } from './services/theme-aware-translate.loader';
import { ThemeService } from './services/theme.service';

// The data of the locales the app has besides the default one (English): the names of the days and the months of the dates
registerLocaleData(localeEs);

export function createThemeAwareLoader(http: HttpClient, themeService: ThemeService) {
  return new ThemeAwareTranslateLoader(http, themeService);
}

export const appConfig: ApplicationConfig = {
  providers: [
    // zone.js stays: zoneless is the default from Angular 21, but the app and its Karma specs still rely on zones.
    provideZoneChangeDetection(),
    provideRouter(routes),
    // XHR kept on purpose: the default backend is fetch from Angular 22. Moving to fetch is a separate, checked step.
    provideHttpClient(withXhr(), withInterceptorsFromDi()),
    provideAnimations(),
    provideMarkdown(),
    provideTranslateService({
      loader: {
        provide: TranslateLoader,
        useFactory: createThemeAwareLoader,
        deps: [HttpClient, ThemeService]
      }
    }),
    provideMatomo({ mode: MatomoInitializationMode.AUTO_DEFERRED }, withRouter()),
    DatePipe,
    AppInitService,
    provideAppInitializer(() =>
      appConfigFactory(inject(AppInitService), inject(MatomoInitializerService), inject(GoogleTagManagerService))()
    ),
    {
      provide: HTTP_INTERCEPTORS,
      useClass: RequestInterceptor,
      multi: true,
    },
    // Every date, number and currency pipe follows the language the user has chosen
    {
      provide: LOCALE_ID,
      useFactory: (locale: LocaleService) => new DynamicLocaleId(locale),
      deps: [LocaleService],
    }
  ]
};
