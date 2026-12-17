import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { AuthGuard } from 'src/app/guard/auth.guard';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { NotificationService } from 'src/app/services/notification.service';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { PolicyTemplatesComponent } from './seller-policy-templates.component';

const base = { odrl: {}, placeholders: [], editable: true };
const readOnly: PolicyTemplate = { ...base, id: '1', name: 'Read only' };
const fixed: PolicyTemplate = { ...base, id: '2', name: 'Fixed', editable: false };

describe('PolicyTemplatesComponent', () => {
    let service: MockedObject<PolicyTemplateService>;
    let notifications: MockedObject<NotificationService>;
    let router: MockedObject<Router>;
    let component: PolicyTemplatesComponent;

    beforeEach(() => {
        service = {
            listPage: vi.fn().mockName("PolicyTemplateService.listPage"),
            remove: vi.fn().mockName("PolicyTemplateService.remove"),
            duplicate: vi.fn().mockName("PolicyTemplateService.duplicate")
        } as unknown as MockedObject<PolicyTemplateService>;
        notifications = {
            showSuccess: vi.fn().mockName("NotificationService.showSuccess"),
            showError: vi.fn().mockName("NotificationService.showError")
        } as unknown as MockedObject<NotificationService>;
        router = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        service.listPage.mockResolvedValue({ items: [readOnly, fixed], total: 2 });
        TestBed.configureTestingModule({
            imports: [PolicyTemplatesComponent],
            providers: [provideTranslateService(), 
                { provide: PolicyTemplateService, useValue: service },
                { provide: NotificationService, useValue: notifications },
                { provide: Router, useValue: router },
                { provide: ActivatedRoute, useValue: { snapshot: { data: { platform: true } } } },
                { provide: AuthGuard, useValue: { hasAnyRole: () => true } },
            ],
        });
        component = TestBed.createComponent(PolicyTemplatesComponent).componentInstance;
    });

    it('asks the proxy for a page with no filter: the contract manager has none', async () => {
        const params = { limit: 10, offset: 20 };

        await component.fetchTemplates(params, { q: 'read', includePlatform: true });

        expect(vi.mocked(service.listPage).mock.calls[0]).toEqual([params]);
    });

    it('shows nothing as changeable in the seller\'s section, and has no way to make a policy there', async () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            imports: [PolicyTemplatesComponent],
            providers: [provideTranslateService(), 
                { provide: PolicyTemplateService, useValue: service },
                { provide: NotificationService, useValue: notifications },
                { provide: Router, useValue: router },
                { provide: ActivatedRoute, useValue: { snapshot: { data: {} } } },
            ],
        });
        const section = TestBed.createComponent(PolicyTemplatesComponent).componentInstance;

        const page = await section.fetchTemplates({ limit: 10, offset: 0 });

        expect(page.items.map((item) => item.editable)).toEqual([false, false]);
        expect(section.canWrite).toBe(false);
    });

    it('shows what the proxy says of whether a policy can be changed, as it says it', async () => {
        const page = await component.fetchTemplates({ limit: 10, offset: 0 });

        expect(page.items.map((item) => item.editable)).toEqual([true, false]);
        expect(page.total).toBe(2);
    });

    it('has no search, no switch of the platform\'s and no sort, and no column that the contract manager cannot fill', () => {
        expect(component.filters).toEqual([]);
        const headers = component.columns.map((column) => column.header);
        expect(headers).toEqual(['POLICY_TEMPLATES._name', 'POLICY_TEMPLATES._description', 'OFFERINGS._more_actions']);
        expect(component.columns.every((column) => column.sortKey === undefined)).toBe(true);
    });

    it('opens the form of the administration to make or edit one', () => {
        component.goToCreate();
        expect(router.navigate).toHaveBeenCalledWith([AdminPaths.policyTemplates.new()]);
        expect(component.editPath('7')).toBe(AdminPaths.policyTemplates.edit('7'));
        const name = component.columns[0];
        expect((name as any).getRouterLink(readOnly)).toBe(AdminPaths.policyTemplates.edit('1'));
    });

    it('can duplicate, and cannot switch a policy on or off', async () => {
        expect((component as any).switcher).toBeUndefined();
        service.duplicate.mockResolvedValue(readOnly);

        await (component as any).duplicator.duplicate(readOnly, () => 'Copy');

        expect(service.duplicate).toHaveBeenCalledWith(readOnly, expect.any(Function));
    });

    it('tells the user when the list cannot be read, and leaves it empty', async () => {
        service.listPage.mockRejectedValue({ error: { error: 'The contract manager is not reachable' } });

        const page = await component.fetchTemplates({ limit: 10, offset: 0 });

        expect(page).toEqual({ items: [], total: 0 });
        expect(notifications.showError).toHaveBeenCalledWith('POLICY_TEMPLATES._load_error', { details: 'The contract manager is not reachable' });
    });
});
