import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { NotificationService } from 'src/app/services/notification.service';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { PolicyTemplateFormComponent } from './policy-template-form.component';

const POLICY = { '@type': 'odrl:Policy', 'odrl:permission': { 'odrl:action': { '@id': 'odrl:read' } } };
const stored: PolicyTemplate = {
    id: 'a1', name: 'Read only', description: 'Anyone can read', version: 2, odrl: POLICY, placeholders: [], scope: 'own', editable: true, readOnly: false, enabled: true, appliesTo: ['api'],
    createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T11:00:00.000Z',
};

describe('PolicyTemplateFormComponent', () => {
    let service: MockedObject<PolicyTemplateService>;
    let notifications: MockedObject<NotificationService>;
    let router: MockedObject<Router>;

    const create = (mode: 'create' | 'update', platform = false) => {
        TestBed.configureTestingModule({
            imports: [PolicyTemplateFormComponent],
            providers: [provideTranslateService(),
                { provide: PolicyTemplateService, useValue: service },
                { provide: NotificationService, useValue: notifications },
                { provide: Router, useValue: router },
                { provide: ActivatedRoute, useValue: { snapshot: { data: { mode, platform }, paramMap: convertToParamMap({ id: 'a1' }) } } },
            ],
        });
        return TestBed.createComponent(PolicyTemplateFormComponent).componentInstance;
    };
    const fill = (component: PolicyTemplateFormComponent, values: Record<string, unknown>) => {
        component.form.patchValue(values);
        component.form.markAsDirty();
    };

    beforeEach(() => {
        service = {
            get: vi.fn().mockName("PolicyTemplateService.get"),
            create: vi.fn().mockName("PolicyTemplateService.create"),
            createForPlatform: vi.fn().mockName("PolicyTemplateService.createForPlatform"),
            setEnabled: vi.fn().mockName("PolicyTemplateService.setEnabled"),
            replace: vi.fn().mockName("PolicyTemplateService.replace"),
            remove: vi.fn().mockName("PolicyTemplateService.remove")
        } as unknown as MockedObject<PolicyTemplateService>;
        notifications = {
            showSuccess: vi.fn().mockName("NotificationService.showSuccess"),
            showError: vi.fn().mockName("NotificationService.showError")
        } as unknown as MockedObject<NotificationService>;
        router = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        service.create.mockResolvedValue(stored);
        service.replace.mockResolvedValue(stored);
        service.remove.mockResolvedValue();
    });

    it('makes a policy from the form, trimmed, without an empty description and with no uses meaning all of them', async () => {
        const component = create('create');
        await component.ngOnInit();
        fill(component, { name: '  Read only ', description: '  ', policy: JSON.stringify(POLICY) });

        await component.save();

        expect(service.create).toHaveBeenCalledWith({ name: 'Read only', odrl: POLICY, placeholders: [], appliesTo: [] });
        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.policyTemplates.list()]);
        expect(notifications.showSuccess).toHaveBeenCalledWith('POLICY_TEMPLATES._save_success');
    });

    it('sends the uses that were chosen', async () => {
        const component = create('create');
        await component.ngOnInit();
        fill(component, { name: 'API', policy: JSON.stringify(POLICY), appliesTo: ['api', 'dataset'] });

        await component.save();

        expect(service.create).toHaveBeenCalledWith({ name: 'API', odrl: POLICY, placeholders: [], appliesTo: ['api', 'dataset'] });
    });

    it('does not save what is not valid: no name, no policy, or a policy that is not a JSON object', async () => {
        const component = create('create');
        await component.ngOnInit();

        for (const values of [
            { name: '', policy: JSON.stringify(POLICY) },
            { name: 'A', policy: '' },
            { name: 'A', policy: '{ not json' },
            { name: 'A', policy: '[1, 2]' },
            { name: 'A', policy: '"text"' },
        ]) {
            fill(component, values);
            await component.save();
        }

        expect(service.create).not.toHaveBeenCalled();
        expect(component.form.controls['policy'].errors).toEqual({ notObject: true });
    });

    it('tells a name that is already taken, and stays on the page', async () => {
        service.create.mockRejectedValue({ status: 409 });
        const component = create('create');
        await component.ngOnInit();
        fill(component, { name: 'Read only', policy: JSON.stringify(POLICY) });

        await component.save();

        expect(notifications.showError).toHaveBeenCalledWith('POLICY_TEMPLATES._name_taken', { details: undefined });
        expect(router.navigate).not.toHaveBeenCalled();
        expect(component.saving).toBe(false);
    });

    it('loads the policy to edit, with the form untouched, and replaces it whole when saved', async () => {
        service.get.mockResolvedValue(stored);
        const component = create('update');
        await component.ngOnInit();

        expect(component.isUpdate).toBe(true);
        expect(component.form.value).toEqual({
            name: 'Read only', description: 'Anyone can read', appliesTo: ['api'], policy: JSON.stringify(POLICY, null, 2), placeholders: [],
        });
        expect(component.form.dirty).toBe(false);

        fill(component, { name: 'Read only 2' });
        await component.save();

        expect(service.replace).toHaveBeenCalledWith('a1', {
            name: 'Read only 2', description: 'Anyone can read', odrl: POLICY, placeholders: [], appliesTo: ['api'],
        });
    });

    it('shows a policy that cannot be read as not found', async () => {
        service.get.mockRejectedValue({ status: 404 });
        vi.spyOn(console, 'error').mockReturnValue(undefined);
        const component = create('update');

        await component.ngOnInit();

        expect(component.notFound).toBe(true);
    });

    it('removes the policy it edits and goes back to the list', async () => {
        service.get.mockResolvedValue(stored);
        const component = create('update');
        await component.ngOnInit();

        await component.onDeleteResolved(true);

        expect(service.remove).toHaveBeenCalledWith('a1');
        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.policyTemplates.list()]);
    });

    describe('as the page of the administration (platform)', () => {
        const platformTemplate: PolicyTemplate = { ...stored, scope: 'platform', readOnly: false };

        it('makes the template as the platform\'s, and goes back to the administration list', async () => {
            service.createForPlatform.mockResolvedValue(platformTemplate);
            const component = create('create', true);
            await component.ngOnInit();
            fill(component, { name: 'For all', policy: JSON.stringify(POLICY) });

            await component.save();

            expect(service.createForPlatform).toHaveBeenCalled();
            expect(service.create).not.toHaveBeenCalled();
            expect(router.navigate).toHaveBeenCalledWith([AdminPaths.policyTemplates.list()]);
        });

        it('has the switch on or off for everybody once a saved template is open', async () => {
            service.get.mockResolvedValue(platformTemplate);
            const admin = create('update', true);
            expect(admin.canSwitch).toBe(false);

            await admin.ngOnInit();

            expect(admin.canSwitch).toBe(true);
            expect(admin.enabled).toBe(true);
        });

        it('has no switch in the seller\'s page', async () => {
            service.get.mockResolvedValue(platformTemplate);
            const seller = create('update');

            await seller.ngOnInit();

            expect(seller.canSwitch).toBe(false);
        });

        it('has no switch while a template is being made', () => {
            expect(create('create', true).canSwitch).toBe(false);
        });

        it('switches at once, without saving the form, and tells it', async () => {
            service.get.mockResolvedValue(platformTemplate);
            service.setEnabled.mockResolvedValue({ ...platformTemplate, enabled: false });
            const component = create('update', true);
            await component.ngOnInit();

            await component.setEnabled(false);

            expect(service.setEnabled).toHaveBeenCalledWith('a1', false);
            expect(component.enabled).toBe(false);
            expect(notifications.showSuccess).toHaveBeenCalledWith('POLICY_TEMPLATES._disabled_success');
            expect(service.replace).not.toHaveBeenCalled();
            expect(component.form.dirty).toBe(false);
        });

        it('does nothing when it already is as asked, and tells it when the switch failed', async () => {
            service.get.mockResolvedValue(platformTemplate);
            const component = create('update', true);
            await component.ngOnInit();

            await component.setEnabled(true);
            expect(service.setEnabled).not.toHaveBeenCalled();

            service.setEnabled.mockRejectedValue({ error: { error: 'Only an administrator can switch it' } });
            await component.setEnabled(false);

            expect(component.enabled).toBe(true);
            expect(notifications.showError).toHaveBeenCalledWith('POLICY_TEMPLATES._switch_error', { details: 'Only an administrator can switch it' });
        });

        it('has no Delete for what cannot be changed (read-only), though the switch still works', async () => {
            service.get.mockResolvedValue({ ...platformTemplate, readOnly: true, editable: false });
            const component = create('update', true);
            await component.ngOnInit();

            expect(component.isEditable).toBe(false);
            expect(component.canSwitch).toBe(true);
        });
    });

    describe('a global policy in the page of the seller', () => {
        const global: PolicyTemplate = { ...stored, scope: 'platform', editable: true };

        it('is shown and not edited, even when the proxy says that the user can (an administrator), and says where it is managed', async () => {
            service.get.mockResolvedValue(global);
            const component = create('update');

            await component.ngOnInit();

            expect(component.isEditable).toBe(false);
            expect(component.readOnlyNotice).toBe(true);
            expect(component.canSave).toBe(false);
            expect(component.form.disabled).toBe(true);
            await component.save();
            expect(service.replace).not.toHaveBeenCalled();
        });

        it('is edited in the administration', async () => {
            service.get.mockResolvedValue(global);
            const component = create('update', true);

            await component.ngOnInit();

            expect(component.isEditable).toBe(true);
            expect(component.readOnlyNotice).toBe(false);
        });
    });
});
