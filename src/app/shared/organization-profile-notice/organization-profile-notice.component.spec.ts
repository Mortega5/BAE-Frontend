import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { environment } from 'src/environments/environment';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { OrganizationProfileNoticeComponent } from './organization-profile-notice.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { nowEpochSeconds } from 'src/app/shared/date-utils';

describe('OrganizationProfileNoticeComponent', () => {
    let component: OrganizationProfileNoticeComponent;
    let fixture: ComponentFixture<OrganizationProfileNoticeComponent>;
    let accountService: AccountServiceService;
    let localStorageService: LocalStorageService;
    let eventMessage: EventMessageService;
    let session: any;

    const completeProfile = {
        partyCharacteristic: [{ name: 'country', value: 'ES' }],
        contactMedium: [{ mediumType: 'Email', characteristic: { emailAddress: 'a@b.com' } }],
    };

    const makeSession = (roles: string[], partyId = 'party-1') => ({
        id: 'user-1', logged_as: 'org-1', expire: nowEpochSeconds() + 3600,
        organizations: [{ id: 'org-1', name: 'Acme', partyId, roles: roles.map(name => ({ name })) }],
    });

    const setup = async (profile: any, gateways: number) => {
        vi.spyOn(accountService, 'getOrgInfo').mockResolvedValue(profile);
        vi.spyOn(accountService, 'getPaymentInfo').mockResolvedValue({ gatewaysCount: gateways, providerUrl: 'https://pay' });
        await component.checkOrganization(true);
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [OrganizationProfileNoticeComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        }).compileComponents();

        fixture = TestBed.createComponent(OrganizationProfileNoticeComponent);
        component = fixture.componentInstance;
        accountService = TestBed.inject(AccountServiceService);
        eventMessage = TestBed.inject(EventMessageService);
        localStorageService = TestBed.inject(LocalStorageService);
        session = makeSession([environment.ORG_ADMIN_ROLE]);
        vi.spyOn(localStorageService, 'getObject').mockImplementation(() => session);
    });

    it('stays closed when nobody is logged in as an organization', async () => {
        session = { id: 'user-1', logged_as: 'user-1', expire: nowEpochSeconds() + 3600 };
        await component.checkOrganization(true);
        expect(component.isOpen).toBe(false);
    });

    it('stays closed when country, email and payment info are all there', async () => {
        await setup(completeProfile, 1);
        expect(component.isOpen).toBe(false);
    });

    it('opens with a form for the missing country and email, and the payment dashboard link', async () => {
        await setup({ partyCharacteristic: [], contactMedium: [] }, 0);
        expect(component.isOpen).toBe(true);
        expect(component.canEdit).toBe(true);
        expect(component.fields.map(f => f.name)).toEqual(['country', 'email']);
        expect(component.missingPaymentInfo).toBe(true);
    });

    it('only asks for what is missing', async () => {
        await setup({ partyCharacteristic: [{ name: 'country', value: 'ES' }], contactMedium: [] }, 1);
        expect(component.fields.map(f => f.name)).toEqual(['email']);
    });

    it('shows a plain list, without a form, to members that are not orgAdmin', async () => {
        session = makeSession(['member']);
        await setup({ partyCharacteristic: [], contactMedium: [] }, 1);
        expect(component.isOpen).toBe(true);
        expect(component.canEdit).toBe(false);
        const save = vi.spyOn(accountService, 'completeOrgProfile').mockReturnValue(undefined as never);
        await component.save();
        expect(save).not.toHaveBeenCalled();
    });

    it('does not reopen after being dismissed while the session and organization are the same', async () => {
        await setup({ partyCharacteristic: [], contactMedium: [] }, 0);
        component.dismiss();
        await component.checkOrganization();
        expect(component.isOpen).toBe(false);
    });

    it('flags a load failure so it can be retried', async () => {
        vi.spyOn(accountService, 'getOrgInfo').mockRejectedValue(new Error('boom'));
        vi.spyOn(accountService, 'getPaymentInfo').mockResolvedValue({ gatewaysCount: 0 });
        await component.checkOrganization(true);
        expect(component.loadFailed).toBe(true);
        expect(component.isOpen).toBe(true);
    });

    it('saves the missing fields, closes when only payment is left, and tells the profile page', async () => {
        await setup({ partyCharacteristic: [], contactMedium: [] }, 1);
        const save = vi.spyOn(accountService, 'completeOrgProfile').mockResolvedValue({ id: 'org-1' });
        const emitted = vi.spyOn(eventMessage, 'emitOrganizationProfileUpdated').mockReturnValue(undefined);
        vi.spyOn(TestBed.inject(NotificationService), 'showSuccess').mockReturnValue(undefined);

        component.form.setValue({ country: 'FR', email: 'a@b.com' });
        await component.save();

        expect(save).toHaveBeenCalledWith('party-1', { country: 'FR', email: 'a@b.com' });
        expect(emitted).toHaveBeenCalledWith('party-1');
        expect(component.isOpen).toBe(false);
    });

    it('does not save an invalid email', async () => {
        await setup({ partyCharacteristic: [{ name: 'country', value: 'ES' }], contactMedium: [] }, 1);
        const save = vi.spyOn(accountService, 'completeOrgProfile').mockReturnValue(undefined as never);
        component.form.setValue({ email: 'not-an-email' });
        await component.save();
        expect(save).not.toHaveBeenCalled();
    });

    it('discards the answer for an organization that is no longer the current one', async () => {
        let release!: (profile: any) => void;
        vi.spyOn(accountService, 'getOrgInfo').mockReturnValue(new Promise(resolve => { release = resolve; }));
        vi.spyOn(accountService, 'getPaymentInfo').mockResolvedValue({ gatewaysCount: 0 });
        const first = component.checkOrganization(true);
        session = { id: 'user-1', logged_as: 'user-1', expire: nowEpochSeconds() + 3600 };
        await component.checkOrganization();
        release({ partyCharacteristic: [], contactMedium: [] });
        await first;
        expect(component.isOpen).toBe(false);
    });
});
