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
  let service: jasmine.SpyObj<PolicyTemplateService>;
  let notifications: jasmine.SpyObj<NotificationService>;
  let router: jasmine.SpyObj<Router>;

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
    service = jasmine.createSpyObj('PolicyTemplateService', ['get', 'create', 'createForPlatform', 'setEnabled', 'replace', 'remove']);
    notifications = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    service.create.and.resolveTo(stored);
    service.replace.and.resolveTo(stored);
    service.remove.and.resolveTo();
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
    service.create.and.rejectWith({ status: 409 });
    const component = create('create');
    await component.ngOnInit();
    fill(component, { name: 'Read only', policy: JSON.stringify(POLICY) });

    await component.save();

    expect(notifications.showError).toHaveBeenCalledWith('POLICY_TEMPLATES._name_taken', { details: undefined });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.saving).toBeFalse();
  });

  it('loads the policy to edit, with the form untouched, and replaces it whole when saved', async () => {
    service.get.and.resolveTo(stored);
    const component = create('update');
    await component.ngOnInit();

    expect(component.isUpdate).toBeTrue();
    expect(component.form.value).toEqual({
      name: 'Read only', description: 'Anyone can read', appliesTo: ['api'], policy: JSON.stringify(POLICY, null, 2), placeholders: [],
    });
    expect(component.form.dirty).toBeFalse();

    fill(component, { name: 'Read only 2' });
    await component.save();

    expect(service.replace).toHaveBeenCalledWith('a1', {
      name: 'Read only 2', description: 'Anyone can read', odrl: POLICY, placeholders: [], appliesTo: ['api'],
    });
  });

  it('shows a policy that cannot be read as not found', async () => {
    service.get.and.rejectWith({ status: 404 });
    spyOn(console, 'error');
    const component = create('update');

    await component.ngOnInit();

    expect(component.notFound).toBeTrue();
  });

  it('removes the policy it edits and goes back to the list', async () => {
    service.get.and.resolveTo(stored);
    const component = create('update');
    await component.ngOnInit();

    await component.onDeleteResolved(true);

    expect(service.remove).toHaveBeenCalledWith('a1');
    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.policyTemplates.list()]);
  });

  describe('as the page of the administration (platform)', () => {
    const platformTemplate: PolicyTemplate = { ...stored, scope: 'platform', readOnly: false };

    it('makes the template as the platform\'s, and goes back to the administration list', async () => {
      service.createForPlatform.and.resolveTo(platformTemplate);
      const component = create('create', true);
      await component.ngOnInit();
      fill(component, { name: 'For all', policy: JSON.stringify(POLICY) });

      await component.save();

      expect(service.createForPlatform).toHaveBeenCalled();
      expect(service.create).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith([AdminPaths.policyTemplates.list()]);
    });

    it('has the switch on or off for everybody once a saved template is open', async () => {
      service.get.and.resolveTo(platformTemplate);
      const admin = create('update', true);
      expect(admin.canSwitch).toBeFalse();

      await admin.ngOnInit();

      expect(admin.canSwitch).toBeTrue();
      expect(admin.enabled).toBeTrue();
    });

    it('has no switch in the seller\'s page', async () => {
      service.get.and.resolveTo(platformTemplate);
      const seller = create('update');

      await seller.ngOnInit();

      expect(seller.canSwitch).toBeFalse();
    });

    it('has no switch while a template is being made', () => {
      expect(create('create', true).canSwitch).toBeFalse();
    });

    it('switches at once, without saving the form, and tells it', async () => {
      service.get.and.resolveTo(platformTemplate);
      service.setEnabled.and.resolveTo({ ...platformTemplate, enabled: false });
      const component = create('update', true);
      await component.ngOnInit();

      await component.setEnabled(false);

      expect(service.setEnabled).toHaveBeenCalledWith('a1', false);
      expect(component.enabled).toBeFalse();
      expect(notifications.showSuccess).toHaveBeenCalledWith('POLICY_TEMPLATES._disabled_success');
      expect(service.replace).not.toHaveBeenCalled();
      expect(component.form.dirty).toBeFalse();
    });

    it('does nothing when it already is as asked, and tells it when the switch failed', async () => {
      service.get.and.resolveTo(platformTemplate);
      const component = create('update', true);
      await component.ngOnInit();

      await component.setEnabled(true);
      expect(service.setEnabled).not.toHaveBeenCalled();

      service.setEnabled.and.rejectWith({ error: { error: 'Only an administrator can switch it' } });
      await component.setEnabled(false);

      expect(component.enabled).toBeTrue();
      expect(notifications.showError).toHaveBeenCalledWith('POLICY_TEMPLATES._switch_error', { details: 'Only an administrator can switch it' });
    });

    it('has no Delete for what cannot be changed (read-only), though the switch still works', async () => {
      service.get.and.resolveTo({ ...platformTemplate, readOnly: true, editable: false });
      const component = create('update', true);
      await component.ngOnInit();

      expect(component.isEditable).toBeFalse();
      expect(component.canSwitch).toBeTrue();
    });
  });

  describe('a global policy in the page of the seller', () => {
    const global: PolicyTemplate = { ...stored, scope: 'platform', editable: true };

    it('is shown and not edited, even when the proxy says that the user can (an administrator), and says where it is managed', async () => {
      service.get.and.resolveTo(global);
      const component = create('update');

      await component.ngOnInit();

      expect(component.isEditable).toBeFalse();
      expect(component.readOnlyNotice).toBeTrue();
      expect(component.canSave).toBeFalse();
      expect(component.form.disabled).toBeTrue();
      await component.save();
      expect(service.replace).not.toHaveBeenCalled();
    });

    it('is edited in the administration', async () => {
      service.get.and.resolveTo(global);
      const component = create('update', true);

      await component.ngOnInit();

      expect(component.isEditable).toBeTrue();
      expect(component.readOnlyNotice).toBeFalse();
    });
  });
});
