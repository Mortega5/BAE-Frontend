import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { environment } from 'src/environments/environment';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { sellerOfferingsRoutes } from '../../seller-offerrings.routes';
import { CredentialConfigFormComponent } from './credential-config-form/credential-config-form.component';
import { SellerCredentialConfigsComponent } from './seller-credential-configs.component';

const stored: CredentialConfigTemplate = {
    id: 'a1', name: 'Operator', version: 1, credentialsType: 'OperatorCredential',
    config: { credentialsType: 'OperatorCredential' },
    scope: 'own', editable: true, readOnly: false, enabled: true,
    createdAt: '2026-11-30T10:00:00.000Z', updatedAt: '2026-11-30T10:00:00.000Z',
};

describe('the routes of the templates of credential configuration', () => {
    let flag: boolean;
    let service: MockedObject<CredentialConfigService>;

    const start = () => {
        TestBed.configureTestingModule({
            imports: [],
            providers: [provideTranslateService(),
                provideRouter([{ path: 'dashboard/offerings', children: sellerOfferingsRoutes }, { path: '', children: [] }]),
                { provide: CredentialConfigService, useValue: service },
            ],
        });
        return RouterTestingHarness.create();
    };

    beforeEach(() => {
        flag = environment.CREDENTIAL_TEMPLATES_ENABLED;
        environment.CREDENTIAL_TEMPLATES_ENABLED = true;
        service = {
            listPage: vi.fn().mockName("CredentialConfigService.listPage"),
            get: vi.fn().mockName("CredentialConfigService.get"),
            types: vi.fn().mockName("CredentialConfigService.types")
        } as unknown as MockedObject<CredentialConfigService>;
        service.listPage.mockResolvedValue({ items: [stored], total: 1 });
        service.get.mockResolvedValue(stored);
    });

    afterEach(() => {
        environment.CREDENTIAL_TEMPLATES_ENABLED = flag;
    });

    it('are where the paths of the section say: the list, the page that makes one and the page that edits one', () => {
        expect(SellerOfferingsPaths.credentialConfigs.list()).toBe('/dashboard/offerings/credentialConfigs');
        expect(SellerOfferingsPaths.credentialConfigs.new()).toBe('/dashboard/offerings/credentialConfigs/new');
        expect(SellerOfferingsPaths.credentialConfigs.edit('a1')).toBe('/dashboard/offerings/credentialConfigs/a1');
    });

    it('open the list on the path of the list', async () => {
        const harness = await start();

        await harness.navigateByUrl(SellerOfferingsPaths.credentialConfigs.list(), SellerCredentialConfigsComponent);

        expect(TestBed.inject(Router).url).toBe('/dashboard/offerings/credentialConfigs');
    });

    it('open the page that edits a template on the path of the menu of its row, and read that template', async () => {
        const harness = await start();

        const page = await harness.navigateByUrl(SellerOfferingsPaths.credentialConfigs.edit('a1'), CredentialConfigFormComponent);
        await page.ngOnInit();

        expect(page.isUpdate).toBe(true);
        expect(service.get).toHaveBeenCalledWith('a1');
        expect(page.template?.name).toBe('Operator');
    });

    it('open the page that makes one on new, and do not take new for the id of a template', async () => {
        const harness = await start();

        const page = await harness.navigateByUrl(SellerOfferingsPaths.credentialConfigs.new(), CredentialConfigFormComponent);

        expect(page.isUpdate).toBe(false);
        expect(service.get).not.toHaveBeenCalled();
    });

    it('send to the start when the feature is off, whichever page is asked for', async () => {
        environment.CREDENTIAL_TEMPLATES_ENABLED = false;
        const harness = await start();

        for (const url of [
            SellerOfferingsPaths.credentialConfigs.list(),
            SellerOfferingsPaths.credentialConfigs.new(),
            SellerOfferingsPaths.credentialConfigs.edit('a1'),
        ]) {
            await harness.navigateByUrl(url);
            expect(TestBed.inject(Router).url, url).toBe('/');
        }
    });
});
