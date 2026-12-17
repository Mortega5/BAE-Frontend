import { DatePipe } from '@angular/common';
import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { MarkdownService } from 'ngx-markdown';
import { MatomoTracker } from 'ngx-matomo-client';
import { appConfig } from './app.config';
import { RequestInterceptor } from './interceptors/requests-interceptor';
import { routes } from './app.routes';

/** The embedded SDK of Superset pulls an ESM build that node cannot resolve, and the routes only need it to exist. */
vi.mock('@superset-ui/embedded-sdk', () => ({ embedDashboard: vi.fn() }));

/** What main.ts bootstraps with: the providers that the modules of the app gave are all there. The app initializer is not run (it asks the server). */
describe('appConfig', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [...appConfig.providers, provideHttpClientTesting()] });
    });

    it('routes with the routes of the app', () => {
        expect(TestBed.inject(Router).config.length).toBe(routes.length);
    });

    it('gives what the components and the services inject', () => {
        expect(TestBed.inject(TranslateService)).toBeTruthy();
        expect(TestBed.inject(MarkdownService)).toBeTruthy();
        expect(TestBed.inject(MatomoTracker)).toBeTruthy();
        expect(TestBed.inject(DatePipe)).toBeTruthy();
    });

    it('keeps the request interceptor and the locale that follows the language of the user', () => {
        expect(TestBed.inject(HTTP_INTERCEPTORS).some(interceptor => interceptor instanceof RequestInterceptor)).toBe(true);
        expect(TestBed.inject(LOCALE_ID)).toBeDefined();
    });
});
