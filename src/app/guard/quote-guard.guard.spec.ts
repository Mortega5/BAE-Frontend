import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';

import { quoteGuardGuard } from './quote-guard.guard';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('quoteGuardGuard', () => {
    let guard: quoteGuardGuard;
    let routerSpy: MockedObject<Router>;
    let originalQuotesEnabled: boolean;

    beforeEach(() => {
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        originalQuotesEnabled = environment.QUOTES_ENABLED;

        TestBed.configureTestingModule({
            imports: [],
            providers: [provideTranslateService(),
                provideRouter([]),
                quoteGuardGuard,
                { provide: Router, useValue: routerSpy },
                provideHttpClient(withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ]
        });

        guard = TestBed.inject(quoteGuardGuard);
    });

    afterEach(() => {
        environment.QUOTES_ENABLED = originalQuotesEnabled;
    });

    it('should be created', () => {
        expect(guard).toBeTruthy();
    });

    it('should return true when quotes are enabled', () => {
        environment.QUOTES_ENABLED = true;

        const canActivate = guard.canActivate();

        expect(canActivate).toBe(true);
        expect(routerSpy.navigate).not.toHaveBeenCalled();
    });

    it('should redirect to dashboard and return false when quotes are disabled', () => {
        environment.QUOTES_ENABLED = false;

        const canActivate = guard.canActivate();

        expect(canActivate).toBe(false);
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
    });
});
