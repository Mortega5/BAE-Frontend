import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { environment } from 'src/environments/environment';
import { LocalStorageService } from './local-storage.service';

import { AccountServiceService, BillingAccount } from './account-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('AccountServiceService', () => {
    let service: AccountServiceService;
    let httpMock: HttpTestingController;

    const localStorageStub = {
        getItem: vi.fn().mockName('getItem'),
        setItem: vi.fn().mockName('setItem'),
        removeItem: vi.fn().mockName('removeItem'),
        clear: vi.fn().mockName('clear'),
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [],
            providers: [provideTranslateService(), provideRouter([]), { provide: LocalStorageService, useValue: localStorageStub }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        });

        service = TestBed.inject(AccountServiceService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('getBillingAccount should perform GET on billingAccount collection', async () => {
        const responseBody = [{ id: 'ba-1' }] as BillingAccount[];

        const promise = service.getBillingAccount();
        const req = httpMock.expectOne(`${environment.BASE_URL}${environment.ACCOUNT}/billingAccount/`);

        expect(req.request.method).toBe('GET');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    it('getBillingAccountById should perform GET on billingAccount by id', async () => {
        const id = 'ba-123';
        const responseBody = { id } as BillingAccount;

        const promise = service.getBillingAccountById(id);
        const req = httpMock.expectOne(`${environment.BASE_URL}${environment.ACCOUNT}/billingAccount/${id}`);

        expect(req.request.method).toBe('GET');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    describe('billing account by id, read once for the many orders that point to it', () => {
        const url = (id: string) => `${environment.BASE_URL}${environment.ACCOUNT}/billingAccount/${id}`;

        it('collapses the calls for the same account that are in flight into a single HTTP request', async () => {
            const promises = [1, 2, 3].map(() => service.getBillingAccountById('ba-1'));

            httpMock.expectOne(url('ba-1')).flush({ id: 'ba-1' });

            for (const promise of promises) {
                await expect(promise).resolves.toEqual({ id: 'ba-1' } as BillingAccount);
            }
        });

        it('asks once per account when the accounts differ', async () => {
            const first = service.getBillingAccountById('ba-1');
            const second = service.getBillingAccountById('ba-2');

            httpMock.expectOne(url('ba-1')).flush({ id: 'ba-1' });
            httpMock.expectOne(url('ba-2')).flush({ id: 'ba-2' });

            await expect(first).resolves.toEqual({ id: 'ba-1' } as BillingAccount);
            await expect(second).resolves.toEqual({ id: 'ba-2' } as BillingAccount);
        });

        it('serves a settled account from cache, then reads it again once the cache expires', async () => {
            let now = 1000000;
            vi.spyOn(Date, 'now').mockImplementation(() => now);

            const first = service.getBillingAccountById('ba-1');
            httpMock.expectOne(url('ba-1')).flush({ id: 'ba-1', name: 'First' });
            await first;

            await expect(service.getBillingAccountById('ba-1')).resolves.toEqual({ id: 'ba-1', name: 'First' } as BillingAccount);
            httpMock.expectNone(url('ba-1'));

            now += 60001;
            const second = service.getBillingAccountById('ba-1');
            httpMock.expectOne(url('ba-1')).flush({ id: 'ba-1', name: 'Updated' });
            await expect(second).resolves.toEqual({ id: 'ba-1', name: 'Updated' } as BillingAccount);
        });

        it('does not keep a failure: the next call asks again', async () => {
            const failed = service.getBillingAccountById('ba-1');
            httpMock.expectOne(url('ba-1')).flush('boom', { status: 500, statusText: 'Server Error' });
            await expect(failed).rejects.toThrow();

            const retry = service.getBillingAccountById('ba-1');
            httpMock.expectOne(url('ba-1')).flush({ id: 'ba-1' });
            await expect(retry).resolves.toEqual({ id: 'ba-1' } as BillingAccount);
        });

        it('drops the cached account when it is edited or deleted from the app', async () => {
            const changes: [
                string,
                () => any
            ][] = [
                ['ba-edited', () => service.updateBillingAccount('ba-edited', { name: 'new' })],
                ['ba-deleted', () => service.deleteBillingAccount('ba-deleted')],
            ];
            for (const [id, change] of changes) {
                const read = service.getBillingAccountById(id);
                httpMock.expectOne(url(id)).flush({ id });
                await read;

                change().subscribe();
                httpMock.expectOne(r => r.url === url(id) && r.method !== 'GET').flush({});

                const again = service.getBillingAccountById(id);
                httpMock.expectOne(url(id)).flush({ id, name: 'fresh' });
                await expect(again).resolves.toEqual({ id, name: 'fresh' } as BillingAccount);
            }
        });
    });

    it('postBillingAccount should perform POST with payload', () => {
        const payload = { name: 'Billing A' };
        const responseBody = { id: 'new-id' } as BillingAccount;

        service.postBillingAccount(payload).subscribe((response) => {
            expect(response).toEqual(responseBody);
        });

        const req = httpMock.expectOne(`${environment.BASE_URL}${environment.ACCOUNT}/billingAccount/`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual(payload);
        req.flush(responseBody);
    });

    it('updateBillingAccount should perform PATCH with payload', () => {
        const id = 'ba-123';
        const payload = { name: 'Updated billing' };
        const responseBody = { id, ...payload } as BillingAccount;

        service.updateBillingAccount(id, payload).subscribe((response) => {
            expect(response).toEqual(responseBody);
        });

        const req = httpMock.expectOne(`${environment.BASE_URL}${environment.ACCOUNT}/billingAccount/${id}`);
        expect(req.request.method).toBe('PATCH');
        expect(req.request.body).toEqual(payload);
        req.flush(responseBody);
    });

    it('deleteBillingAccount should perform DELETE by id', () => {
        const id = 'ba-123';
        const responseBody = { deleted: true };

        service.deleteBillingAccount(id).subscribe((response) => {
            expect(response).toEqual(responseBody);
        });

        const req = httpMock.expectOne(`${environment.BASE_URL}${environment.ACCOUNT}/billingAccount/${id}`);
        expect(req.request.method).toBe('DELETE');
        req.flush(responseBody);
    });

    it('getUserInfo should perform GET on party individual endpoint', async () => {
        const partyId = 'individual-1';
        const responseBody = { id: partyId };

        const promise = service.getUserInfo(partyId);
        const req = httpMock.expectOne(`${environment.BASE_URL}/party/individual/${partyId}`);

        expect(req.request.method).toBe('GET');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    it('getOrgInfo should perform GET on party organization endpoint', async () => {
        const partyId = 'org-1';
        const responseBody = { id: partyId };

        const promise = service.getOrgInfo(partyId);
        const req = httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`);

        expect(req.request.method).toBe('GET');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    it('getOrgInfo should dedup concurrent calls for the same partyId into a single HTTP request', async () => {
        const partyId = 'org-1';
        const responseBody = { id: partyId };

        const promise1 = service.getOrgInfo(partyId);
        const promise2 = service.getOrgInfo(partyId);

        const req = httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`);
        req.flush(responseBody);

        await expect(promise1).resolves.toEqual(responseBody);
        await expect(promise2).resolves.toEqual(responseBody);
    });

    it('getOrgInfo should serve a settled result from cache, then refetch once the cache expires', async () => {
        const partyId = 'org-1';
        let now = 1000000;
        vi.spyOn(Date, 'now').mockImplementation(() => now);

        const promise1 = service.getOrgInfo(partyId);
        httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`).flush({ id: partyId, name: 'First' });
        await promise1;

        // Within the TTL: answered from cache, no new request.
        await expect(service.getOrgInfo(partyId)).resolves.toEqual({ id: partyId, name: 'First' });
        httpMock.expectNone(`${environment.BASE_URL}/party/organization/${partyId}`);

        // Past the TTL: a fresh request goes out.
        now += 10001;
        const promise2 = service.getOrgInfo(partyId);
        const req2 = httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`);
        req2.flush({ id: partyId, name: 'Updated' });

        await expect(promise2).resolves.toEqual({ id: partyId, name: 'Updated' });
    });

    it('getOrgCountry should read the country partyCharacteristic entry', async () => {
        const partyId = 'org-1';

        const promise = service.getOrgCountry(partyId);
        httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`).flush({
            id: partyId,
            partyCharacteristic: [{ name: 'logo', value: 'https://logo' }, { name: 'country', value: 'ES' }],
        });

        await expect(promise).resolves.toEqual('ES');
    });

    it('getOrgCountry should return null when no country characteristic is set', async () => {
        const partyId = 'org-1';

        const promise = service.getOrgCountry(partyId);
        httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`).flush({
            id: partyId,
            partyCharacteristic: [{ name: 'logo', value: 'https://logo' }],
        });

        await expect(promise).resolves.toEqual(null);
    });

    it('updateOrgCountry should replace the existing country entry while keeping the rest of partyCharacteristic', async () => {
        const partyId = 'org-1';

        const promise = service.updateOrgCountry(partyId, 'FR');
        httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`).flush({
            id: partyId,
            partyCharacteristic: [{ name: 'logo', value: 'https://logo' }, { name: 'country', value: 'ES' }],
        });
        // The PATCH goes out after getOrgInfo's promise chain settles, a few microtasks later.
        await new Promise(resolve => setTimeout(resolve));

        const patchReq = httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`);
        expect(patchReq.request.method).toBe('PATCH');
        expect(patchReq.request.body).toEqual({
            partyCharacteristic: [{ name: 'logo', value: 'https://logo' }, { name: 'country', value: 'FR' }],
        });
        patchReq.flush({});

        await promise;
    });

    it('updateOrgCountry should append a new country entry when none existed', async () => {
        const partyId = 'org-1';

        const promise = service.updateOrgCountry(partyId, 'FR');
        httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`).flush({
            id: partyId,
            partyCharacteristic: [{ name: 'logo', value: 'https://logo' }],
        });
        // The PATCH goes out after getOrgInfo's promise chain settles, a few microtasks later.
        await new Promise(resolve => setTimeout(resolve));

        const patchReq = httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`);
        expect(patchReq.request.body).toEqual({
            partyCharacteristic: [{ name: 'logo', value: 'https://logo' }, { name: 'country', value: 'FR' }],
        });
        patchReq.flush({});

        await promise;
    });

    it('completeOrgProfile should add country and email in a single patch, keeping the other entries', async () => {
        const partyId = 'org-1';

        const promise = service.completeOrgProfile(partyId, { country: 'FR', email: 'a@b.com' });
        httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`).flush({
            id: partyId,
            partyCharacteristic: [{ name: 'logo', value: 'https://logo' }],
            contactMedium: [{ mediumType: 'PostalAddress', characteristic: { city: 'Paris' } }],
        });
        await new Promise(resolve => setTimeout(resolve));

        const patchReq = httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`);
        expect(patchReq.request.method).toBe('PATCH');
        expect(patchReq.request.body).toEqual({
            partyCharacteristic: [{ name: 'logo', value: 'https://logo' }, { name: 'country', value: 'FR' }],
            contactMedium: [
                { mediumType: 'PostalAddress', characteristic: { city: 'Paris' } },
                { mediumType: 'Email', preferred: true, characteristic: { contactType: 'Email', emailAddress: 'a@b.com' } },
            ],
        });
        patchReq.flush({});
        await promise;
    });

    it('completeOrgProfile should not add an email when the org already has one, and skip the patch if nothing changes', async () => {
        const partyId = 'org-1';

        const promise = service.completeOrgProfile(partyId, { email: 'a@b.com' });
        httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`).flush({
            id: partyId,
            contactMedium: [{ mediumType: 'email', characteristic: { emailAddress: 'old@b.com' } }],
        });
        await new Promise(resolve => setTimeout(resolve));

        httpMock.expectNone(`${environment.BASE_URL}/party/organization/${partyId}`);
        await expect(promise).resolves.toEqual(undefined);
    });

    it('getOrgList should perform GET on organization collection endpoint', async () => {
        const responseBody = [{ id: 'org-1' }];

        const promise = service.getOrgList();
        const req = httpMock.expectOne(`${environment.BASE_URL}/party/organization`);

        expect(req.request.method).toBe('GET');
        req.flush(responseBody);

        await expect(promise).resolves.toEqual(responseBody);
    });

    it('updateUserInfo should perform PATCH on party individual endpoint', () => {
        const partyId = 'individual-1';
        const profile = { givenName: 'Jane' };
        const responseBody = { id: partyId, ...profile };

        service.updateUserInfo(partyId, profile).subscribe((response) => {
            expect(response).toEqual(responseBody);
        });

        const req = httpMock.expectOne(`${environment.BASE_URL}/party/individual/${partyId}`);
        expect(req.request.method).toBe('PATCH');
        expect(req.request.body).toEqual(profile);
        req.flush(responseBody);
    });

    it('updateOrgInfo should perform PATCH on party organization endpoint', () => {
        const partyId = 'org-1';
        const profile = { name: 'Org Name' };
        const responseBody = { id: partyId, ...profile };

        service.updateOrgInfo(partyId, profile).subscribe((response) => {
            expect(response).toEqual(responseBody);
        });

        const req = httpMock.expectOne(`${environment.BASE_URL}/party/organization/${partyId}`);
        expect(req.request.method).toBe('PATCH');
        expect(req.request.body).toEqual(profile);
        req.flush(responseBody);
    });
});
