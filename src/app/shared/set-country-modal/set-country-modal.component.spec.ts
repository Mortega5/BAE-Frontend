import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { NotificationService } from 'src/app/services/notification.service';

import { SetCountryModalComponent } from './set-country-modal.component';

describe('SetCountryModalComponent', () => {
    let component: SetCountryModalComponent;
    let fixture: ComponentFixture<SetCountryModalComponent>;
    let accountServiceSpy: MockedObject<AccountServiceService>;
    let notificationServiceSpy: MockedObject<NotificationService>;

    beforeEach(async () => {
        accountServiceSpy = {
            updateOrgCountry: vi.fn().mockName("AccountServiceService.updateOrgCountry")
        } as unknown as MockedObject<AccountServiceService>;
        notificationServiceSpy = {
            showSuccess: vi.fn().mockName("NotificationService.showSuccess"),
            showError: vi.fn().mockName("NotificationService.showError")
        } as unknown as MockedObject<NotificationService>;

        await TestBed.configureTestingModule({
            imports: [SetCountryModalComponent],
            providers: [provideTranslateService(),
                { provide: AccountServiceService, useValue: accountServiceSpy },
                { provide: NotificationService, useValue: notificationServiceSpy },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(SetCountryModalComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('save should do nothing when the form is invalid', async () => {
        component.partyId = 'party-1';

        await component.save();

        expect(accountServiceSpy.updateOrgCountry).not.toHaveBeenCalled();
    });

    it('save should update the org country and emit saved on success', async () => {
        component.partyId = 'party-1';
        component.form.patchValue({ country: 'ES' });
        accountServiceSpy.updateOrgCountry.mockResolvedValue({ id: 'org-1' });
        const savedSpy = vi.spyOn(component.saved, 'emit').mockReturnValue(undefined);

        await component.save();

        expect(accountServiceSpy.updateOrgCountry).toHaveBeenCalledWith('party-1', 'ES');
        expect(notificationServiceSpy.showSuccess).toHaveBeenCalledWith('PROFILE._success');
        expect(savedSpy).toHaveBeenCalledWith('ES');
        expect(component.saving()).toBe(false);
    });

    it('save should show an error notification when the update fails', async () => {
        component.partyId = 'party-1';
        component.form.patchValue({ country: 'ES' });
        accountServiceSpy.updateOrgCountry.mockRejectedValue({ error: { error: 'boom' } });
        const savedSpy = vi.spyOn(component.saved, 'emit').mockReturnValue(undefined);

        await component.save();

        expect(notificationServiceSpy.showError).toHaveBeenCalledWith('PROFILE._update_error', { details: 'boom' });
        expect(savedSpy).not.toHaveBeenCalled();
        expect(component.saving()).toBe(false);
    });

    it('close should emit closed', () => {
        const closedSpy = vi.spyOn(component.closed, 'emit').mockReturnValue(undefined);

        component.close();

        expect(closedSpy).toHaveBeenCalled();
    });

    it('ngOnChanges should reset the form when becoming visible', () => {
        component.form.patchValue({ country: 'ES' });

        component.ngOnChanges({ visible: { currentValue: true } as any } as any);

        expect(component.form.value.country).toBeFalsy();
    });

    it('the country dropdown should render fixed-positioned, anchored to the input, so the modal\'s own overflow-y-auto never clips it', () => {
        component.visible = true;
        fixture.detectChanges();

        // The modal renders in the CDK overlay container on <body>, not inside the fixture.
        const root: HTMLElement = document.body;
        const inputRow: HTMLElement | null = root.querySelector('.search-select-root > div');
        const input: HTMLInputElement | null = root.querySelector('.search-select-root input');
        expect(input, 'search-select input should be rendered').toBeTruthy();
        input!.dispatchEvent(new FocusEvent('focus'));
        fixture.detectChanges();

        const dropdown = root.querySelector<HTMLElement>('.search-select-root .fixed');
        expect(dropdown, 'dropdown should be open').toBeTruthy();
        // Tailwind isn't loaded in jsdom, so computed style can't resolve `fixed`: assert the utility class that applies it
        expect(dropdown!.classList).toContain('fixed');

        const inputRect = inputRow!.getBoundingClientRect();
        // jsdom doesn't lay out, so read the coordinates the component applied inline rather than the dropdown's rect
        expect(parseFloat(dropdown!.style.top)).toBeCloseTo(inputRect.bottom + 4, 0);
        expect(parseFloat(dropdown!.style.left)).toBeCloseTo(inputRect.left, 0);
    });
});
