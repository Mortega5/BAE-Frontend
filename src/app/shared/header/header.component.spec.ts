import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { LocaleService } from 'src/app/services/locale.service';
import { HeaderComponent } from './header.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('HeaderComponent', () => {
    let component: HeaderComponent;
    let fixture: ComponentFixture<HeaderComponent>;
    let router: Router;

    beforeEach(() => {
        TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [HeaderComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        });
        fixture = TestBed.createComponent(HeaderComponent);
        component = fixture.componentInstance;
        router = TestBed.inject(Router);
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should not render a usage specs link in the navigation: it lives in my offerings', () => {
        component.is_logged = true;
        component.roles = [component.sellerRole];
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('#usageSpecs')).toBeNull();
    });

    describe('user menu', () => {
        function logIn(): void {
            component.is_logged = true;
            component.usercharacters = 'AB';
            component.orgs = [{ id: 'org-1', name: 'Org' } as never];
            component.isAdmin = true;
            (component as unknown as {
                cdr: {
                    markForCheck(): void;
                };
            }).cdr.markForCheck();
            fixture.detectChanges();
        }

        function avatar(): HTMLElement {
            return fixture.nativeElement.querySelector('[data-cy="loggedAcc"]');
        }

        it('opens and closes the menu from the avatar, without Flowbite', () => {
            logIn();
            expect(fixture.nativeElement.querySelector('#userDropdown')).toBeNull();

            avatar().click();
            fixture.detectChanges();
            expect(fixture.nativeElement.querySelector('#userDropdown')).not.toBeNull();
            expect(avatar().getAttribute('aria-expanded')).toBe('true');

            avatar().click();
            fixture.detectChanges();
            expect(fixture.nativeElement.querySelector('#userDropdown')).toBeNull();
        });

        it('closes the menu on an outside click and on Escape', () => {
            logIn();
            avatar().click();
            fixture.detectChanges();

            component.onClick();
            fixture.detectChanges();
            expect(component.userDropdownOpen).toBe(false);

            avatar().click();
            component.onEscape();
            expect(component.userDropdownOpen).toBe(false);
        });

        it('shows the organisations submenu on click and closes it with the menu', () => {
            logIn();
            avatar().click();
            fixture.detectChanges();

            fixture.nativeElement.querySelector('[data-cy="changeSession"]').click();
            fixture.detectChanges();
            expect(fixture.nativeElement.querySelector('[data-cy="orgsDropdown"]')).not.toBeNull();

            component.closeUserDropdown();
            fixture.detectChanges();
            expect(fixture.nativeElement.querySelector('[data-cy="orgsDropdown"]')).toBeNull();
        });
    });

    it('toggles a navigation submenu by link id and closes it on an outside click', () => {
        const event = new Event('click');

        component.toggleNavMenu('dropdown-marketplace', event);
        expect(component.openNavMenu).toBe('dropdown-marketplace');

        component.toggleNavMenu('searchDropdown', event);
        expect(component.openNavMenu).toBe('searchDropdown');

        component.toggleNavMenu('searchDropdown', event);
        expect(component.openNavMenu).toBeNull();

        component.toggleNavMenu('searchDropdown', event);
        component.onClick();
        expect(component.openNavMenu).toBeNull();
    });

    it('toggleCartDrawer should flip the cart visibility', () => {
        expect(component.showCart).toBe(false);

        component.toggleCartDrawer();
        expect(component.showCart).toBe(true);

        component.toggleCartDrawer();
        expect(component.showCart).toBe(false);
    });

    it('onScroll should track whether the page has been scrolled', () => {
        const scrollYSpy = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(50);
        component.onScroll();
        expect(component.scrolled).toBe(true);

        scrollYSpy.mockReturnValue(0);
        component.onScroll();
        expect(component.scrolled).toBe(false);
    });

    it('switchLanguage should update the translation service and persist the choice', () => {
        const translate = (component as any).translate;
        const localStorage = (component as any).localStorage;
        // init() is normally run by AppComponent; it wires onLangChange into currentLang$, which is what
        // the header's defaultLang follows. callThrough so use() actually fires that change.
        TestBed.inject(LocaleService).init().subscribe();
        vi.spyOn(translate, 'use');
        vi.spyOn(localStorage, 'setItem').mockReturnValue(undefined);

        component.switchLanguage('es');

        expect(translate.use).toHaveBeenCalledWith('es');
        expect(localStorage.setItem).toHaveBeenCalledWith('current_language', 'es');
        expect(component.defaultLang).toBe('es');
    });

    it('goTo should navigate to the requested path', () => {
        const navigateSpy = vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

        component.goTo('/browse');

        expect(navigateSpy).toHaveBeenCalledWith(['/browse']);
    });
});
