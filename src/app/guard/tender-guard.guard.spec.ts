import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';

import { tenderGuardGuard } from './tender-guard.guard';

describe('tenderGuardGuard', () => {
    let guard: tenderGuardGuard;
    let routerSpy: MockedObject<Router>;
    let originalQuotesEnabled: boolean;
    let originalTenderEnabled: boolean;

    beforeEach(() => {
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        originalQuotesEnabled = environment.QUOTES_ENABLED;
        originalTenderEnabled = environment.TENDER_ENABLED;

        TestBed.configureTestingModule({
            providers: [tenderGuardGuard, { provide: Router, useValue: routerSpy }],
        });

        guard = TestBed.inject(tenderGuardGuard);
    });

    afterEach(() => {
        environment.QUOTES_ENABLED = originalQuotesEnabled;
        environment.TENDER_ENABLED = originalTenderEnabled;
    });

    it('lets through when both quotes and tenders are enabled', () => {
        environment.QUOTES_ENABLED = true;
        environment.TENDER_ENABLED = true;

        expect(guard.canActivate()).toBe(true);
        expect(routerSpy.navigate).not.toHaveBeenCalled();
    });

    it('redirects to the dashboard when tenders are disabled', () => {
        environment.QUOTES_ENABLED = true;
        environment.TENDER_ENABLED = false;

        expect(guard.canActivate()).toBe(false);
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
    });

    it('redirects to the dashboard when quotes are disabled, even with tenders on', () => {
        environment.QUOTES_ENABLED = false;
        environment.TENDER_ENABLED = true;

        expect(guard.canActivate()).toBe(false);
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
    });
});
