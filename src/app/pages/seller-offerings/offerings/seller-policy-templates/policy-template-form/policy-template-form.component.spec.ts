import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { NotificationService } from 'src/app/services/notification.service';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { PolicyTemplateFormComponent } from './policy-template-form.component';

const POLICY = { '@type': 'odrl:Policy', 'odrl:permission': { 'odrl:action': { '@id': 'odrl:read' } } };
const stored: PolicyTemplate = { id: 'a1', name: 'Read only', description: 'Anyone can read', odrl: POLICY, placeholders: [], editable: true };

describe('PolicyTemplateFormComponent', () => {
    let service: MockedObject<PolicyTemplateService>;
    let notifications: MockedObject<NotificationService>;
    let router: MockedObject<Router>;

    const create = (mode: 'create' | 'update', platform = true) => {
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

    it('makes a policy from the form, trimmed and without an empty description', async () => {
        const component = create('create');
        await component.ngOnInit();
        fill(component, { name: '  Read only ', description: '  ', policy: JSON.stringify(POLICY) });

        await component.save();

        expect(service.create).toHaveBeenCalledWith({ name: 'Read only', odrl: POLICY, placeholders: [] });
        expect(router.navigate).toHaveBeenCalledWith([AdminPaths.policyTemplates.list()]);
        expect(notifications.showSuccess).toHaveBeenCalledWith('POLICY_TEMPLATES._save_success');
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
            name: 'Read only', description: 'Anyone can read', policy: JSON.stringify(POLICY, null, 2), naturalLanguage: '', placeholders: [],
        });
        expect(component.form.dirty).toBe(false);

        fill(component, { name: 'Read only 2' });
        await component.save();

        expect(service.replace).toHaveBeenCalledWith('a1', {
            name: 'Read only 2', description: 'Anyone can read', odrl: POLICY, placeholders: [],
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
        expect(router.navigate).toHaveBeenCalledWith([AdminPaths.policyTemplates.list()]);
    });

    it('has no switch on or off, which the contract manager does not have', async () => {
        service.get.mockResolvedValue(stored);
        const component = create('update');
        await component.ngOnInit();
        expect(component.canSwitch).toBe(false);
    });
    it('only shows a policy in the seller\'s section, even one that the proxy says can be changed', async () => {
        service.get.mockResolvedValue(stored);
        const component = create('update', false);
        await component.ngOnInit();
        expect(component.isEditable).toBe(false);
        expect(component.canSave).toBe(false);
        await component.save();
        expect(service.replace).not.toHaveBeenCalled();
    });
    it('shows a policy that the proxy says cannot be changed, and does not save it', async () => {
        service.get.mockResolvedValue({ ...stored, editable: false });
        const component = create('update');
        await component.ngOnInit();
        expect(component.isEditable).toBe(false);
        expect(component.canSave).toBe(false);
        await component.save();
        expect(service.replace).not.toHaveBeenCalled();
    });
});
