import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { FormGroup } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { UsageServiceService } from 'src/app/services/usage-service.service';
import { UsageSpecGeneralInfoComponent } from './usage-spec-general-info.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('UsageSpecGeneralInfoComponent', () => {
    beforeEach(() => {
        vi.useFakeTimers({ advanceTimeDelta: 1, shouldAdvanceTime: true });
    });
    afterEach(() => {
        vi.useRealTimers();
    });
    let component: UsageSpecGeneralInfoComponent;
    let fixture: ComponentFixture<UsageSpecGeneralInfoComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [UsageSpecGeneralInfoComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(UsageSpecGeneralInfoComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('the name', () => {
        let usageService: UsageServiceService;

        beforeEach(() => {
            usageService = TestBed.inject(UsageServiceService);
        });

        const typeName = (name: string) => {
            const control = component.nameControl!;
            control.setValue(name);
            return control;
        };

        it('waits for the API and refuses a name that is taken', async () => {
            const spy = vi.spyOn(usageService, 'isUsageSpecNameTaken').mockReturnValue(of(true));
            component.form = new FormGroup({});
            component.formType = 'create';
            component.partyId = 'party-1';
            fixture.detectChanges();
            await vi.advanceTimersByTimeAsync(0);

            const control = typeName('Cloud');
            expect(control.pending).toBe(true);
            await vi.advanceTimersByTimeAsync(500);

            expect(spy).toHaveBeenCalledWith('Cloud', 'party-1', undefined);
            expect(control.hasError('nonUniqueName')).toBe(true);
        });

        it('accepts a free name', async () => {
            vi.spyOn(usageService, 'isUsageSpecNameTaken').mockReturnValue(of(false));
            component.form = new FormGroup({});
            component.formType = 'create';
            component.partyId = 'party-1';
            fixture.detectChanges();
            await vi.advanceTimersByTimeAsync(0);

            const control = typeName('Cloud');
            await vi.advanceTimersByTimeAsync(500);

            expect(control.valid).toBe(true);
        });

        it('only asks about the name left after a pause, not about each keystroke', async () => {
            const spy = vi.spyOn(usageService, 'isUsageSpecNameTaken').mockReturnValue(of(false));
            component.form = new FormGroup({});
            component.formType = 'create';
            component.partyId = 'party-1';
            fixture.detectChanges();
            await vi.advanceTimersByTimeAsync(0);

            typeName('C');
            await vi.advanceTimersByTimeAsync(200);
            typeName('Cl');
            await vi.advanceTimersByTimeAsync(200);
            typeName('Cloud');
            await vi.advanceTimersByTimeAsync(500);

            expect(spy).toHaveBeenCalledTimes(1);
            expect(spy).toHaveBeenCalledWith('Cloud', 'party-1', undefined);
        });

        it('refuses the name when the API cannot answer', async () => {
            vi.spyOn(usageService, 'isUsageSpecNameTaken').mockReturnValue(throwError(() => new Error('down')));
            component.form = new FormGroup({});
            component.formType = 'create';
            component.partyId = 'party-1';
            fixture.detectChanges();
            await vi.advanceTimersByTimeAsync(0);

            const control = typeName('Cloud');
            await vi.advanceTimersByTimeAsync(500);

            expect(control.hasError('nameCheckFailed')).toBe(true);
        });

        it('does not ask when editing a spec and the name is still its own', async () => {
            const spy = vi.spyOn(usageService, 'isUsageSpecNameTaken').mockReturnValue(of(true));
            component.form = new FormGroup({});
            component.formType = 'update';
            component.data = { id: 'u1', name: 'Mine' };
            component.currentSpecId = 'u1';
            component.partyId = 'party-1';
            fixture.detectChanges();
            await vi.advanceTimersByTimeAsync(0);

            await vi.advanceTimersByTimeAsync(500);

            expect(spy).not.toHaveBeenCalled();
            expect(component.nameControl!.valid).toBe(true);
        });
    });
});
