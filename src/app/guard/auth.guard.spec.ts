import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { LocalStorageService } from '../services/local-storage.service';
import { AuthGuard } from './auth.guard';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { nowEpochSeconds } from 'src/app/shared/date-utils';

describe('AuthGuard', () => {
    let guard: AuthGuard;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let routerSpy: MockedObject<Router>;

    const routeWithRoles = (roles: string[]): ActivatedRouteSnapshot => ({ data: { roles } } as unknown as ActivatedRouteSnapshot);

    const state = {} as RouterStateSnapshot;

    beforeEach(() => {
        localStorageSpy = {
            getValidLoginInfo: vi.fn().mockName("LocalStorageService.getValidLoginInfo")
        } as unknown as MockedObject<LocalStorageService>;
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;

        TestBed.configureTestingModule({
            imports: [],
            providers: [provideTranslateService(),
                provideRouter([]),
                AuthGuard,
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: Router, useValue: routerSpy },
                provideHttpClient(withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ]
        });

        guard = TestBed.inject(AuthGuard);
    });

    it('should be created', () => {
        expect(guard).toBeTruthy();
    });

    it('should redirect to dashboard when login info is empty', () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue(null);

        const canActivate = guard.canActivate(routeWithRoles([]), state);

        expect(canActivate).toBe(false);
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
    });

    it('should allow access for a valid individual with a required role', () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue({
            expire: nowEpochSeconds() + 300,
            id: 'user-1',
            logged_as: 'user-1',
            roles: [{ name: 'Seller' }],
            organizations: [],
        } as any);

        const canActivate = guard.canActivate(routeWithRoles(['seller']), state);

        expect(canActivate).toBe(true);
        expect(routerSpy.navigate).not.toHaveBeenCalled();
    });

    it('should deny access when required roles are missing', () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue({
            expire: nowEpochSeconds() + 300,
            id: 'user-1',
            logged_as: 'user-1',
            roles: [{ name: 'Buyer' }],
            organizations: [],
        } as any);

        const canActivate = guard.canActivate(routeWithRoles(['seller']), state);

        expect(canActivate).toBe(false);
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
    });
});
