import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { BadgeComponent } from './badge.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('BadgeComponent', () => {
    let component: BadgeComponent;
    let fixture: ComponentFixture<BadgeComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [BadgeComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(BadgeComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('status pill over a picture', () => {
        const pill = () => fixture.nativeElement.querySelector('.bae-badge-status');

        beforeEach(() => {
            fixture.componentRef.setInput('variant', 'status');
            fixture.componentRef.setInput('status', 'info');
            fixture.componentRef.setInput('label', 'Active');
        });

        it('is the translucent tint by default', () => {
            fixture.detectChanges();

            expect(pill().hasAttribute('data-solid')).toBe(false);
        });

        it('is marked solid when it is laid over a picture', () => {
            fixture.componentRef.setInput('solid', true);
            fixture.detectChanges();

            expect(pill().hasAttribute('data-solid')).toBe(true);
            expect(pill().getAttribute('data-status')).toBe('info');
        });
    });
});
