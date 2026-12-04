import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { NotificationService } from 'src/app/services/notification.service';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { CredentialConfigFormComponent } from './credential-config-form.component';

const stored: CredentialConfigTemplate = {
  id: 'a1', name: 'Operator', description: 'For operators', version: 3,
  config: { credentialsType: 'OperatorCredential', claims: [] }, credentialsType: 'OperatorCredential',
  scope: 'own', editable: true, readOnly: false, enabled: true,
  createdAt: '2026-11-30T10:00:00.000Z', updatedAt: '2026-11-30T11:00:00.000Z',
};

describe('CredentialConfigFormComponent', () => {
  let service: jasmine.SpyObj<CredentialConfigService>;
  let notifications: jasmine.SpyObj<NotificationService>;
  let router: jasmine.SpyObj<Router>;

  const create = (mode: 'create' | 'update', platform = false) => {
    TestBed.configureTestingModule({
      imports: [CredentialConfigFormComponent],
      providers: [provideTranslateService(), 
        { provide: CredentialConfigService, useValue: service },
        { provide: NotificationService, useValue: notifications },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { mode, ...(platform ? { platform: true } : {}) }, paramMap: convertToParamMap({ id: 'a1' }) } } },
      ],
    });
    return TestBed.createComponent(CredentialConfigFormComponent).componentInstance;
  };
  const fill = (component: CredentialConfigFormComponent, values: Record<string, string>) => {
    component.form.patchValue(values);
    component.form.markAsDirty();
  };

  beforeEach(() => {
    service = jasmine.createSpyObj('CredentialConfigService', ['get', 'create', 'replace', 'remove']);
    notifications = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    service.create.and.resolveTo(stored);
    service.replace.and.resolveTo(stored);
    service.remove.and.resolveTo();
  });

  it('makes a template from the form, trimmed and without an empty description, and goes back to the list', async () => {
    const component = create('create');
    await component.ngOnInit();

    fill(component, { name: '  Operator ', description: '   ', config: '{"credentialsType": "T", "claims": []}' });
    await component.save();

    expect(service.create).toHaveBeenCalledOnceWith({ name: 'Operator', config: { credentialsType: 'T', claims: [] } });
    expect(notifications.showSuccess).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._save_success');
    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.credentialConfigs.list()]);
  });

  describe('a global configuration', () => {
    const global = { ...stored, scope: 'platform' as const };

    it('is shown but not editable in the seller’s page, even if the proxy says it is editable (an administrator): it is changed in the administration', async () => {
      service.get.and.resolveTo({ ...global, editable: true });
      const component = create('update');
      await component.ngOnInit();

      expect(component.isEditable).toBeFalse();
      expect(component.readOnlyNotice).toBeTrue();
      expect(component.form.disabled).toBeTrue();

      await component.save();
      expect(service.replace).not.toHaveBeenCalled();
    });

    it('is not editable in the administration either when it comes from the configuration (read-only)', async () => {
      service.get.and.resolveTo({ ...global, editable: false, readOnly: true });
      const component = create('update', true);
      await component.ngOnInit();

      expect(component.isEditable).toBeFalse();
      expect(component.readOnlyNoticeKey).toBe('CREDENTIAL_CONFIGS._read_only_notice');
      await component.save();
      expect(service.replace).not.toHaveBeenCalled();
    });

    it('is editable in the administration when an administrator made it', async () => {
      service.get.and.resolveTo({ ...global, editable: true });
      const component = create('update', true);
      await component.ngOnInit();

      expect(component.isEditable).toBeTrue();
      expect(component.form.disabled).toBeFalse();
    });
  });

  it('does not ask about leaving once it has saved', async () => {
    const component = create('create');
    await component.ngOnInit();
    fill(component, { name: 'A', config: '{"credentialsType": "T"}' });
    expect(component.leaveNeedsConfirmation).toBeTrue();

    await component.save();

    expect(component.leaveNeedsConfirmation).toBeFalse();
    expect(component.confirmLeave()).toBeTrue();
  });

  it('does not ask about leaving a form nobody touched', async () => {
    const component = create('create');
    await component.ngOnInit();

    expect(component.leaveNeedsConfirmation).toBeFalse();
  });

  it('does not save what is not valid: no name, or a configuration that is not an object', async () => {
    const component = create('create');
    await component.ngOnInit();

    fill(component, { name: '', config: '{}' });
    await component.save();
    fill(component, { name: 'A', config: '[1, 2]' });
    await component.save();
    fill(component, { name: 'A', config: 'not json' });
    await component.save();

    expect(service.create).not.toHaveBeenCalled();
    expect(component.canSave).toBeFalse();
  });

  it('asks of the configuration at least what kind of credential it is for, and tells it in the field', async () => {
    const component = create('create');
    await component.ngOnInit();
    const config = component.form.controls['config'];
    const errorOf = (text: string) => {
      config.setValue(text);
      return config.errors;
    };

    expect(errorOf('{}')).toEqual({ missingType: true });
    expect(errorOf('{"claims": []}')).toEqual({ missingType: true });
    expect(errorOf('{"credentialsType": ""}')).toEqual({ missingType: true });
    expect(errorOf('{"credentialsType": "   "}')).toEqual({ missingType: true });
    expect(errorOf('{"credentialsType": 7}')).toEqual({ missingType: true });
    expect(errorOf(`{"credentialsType": "${'x'.repeat(201)}"}`)).toEqual({ typeTooLong: true });
    expect(errorOf('{"credentialsType": "OperatorCredential", "anything": [1, null]}')).toBeNull();
  });

  it('does not save a configuration without a credentialsType', async () => {
    const component = create('create');
    await component.ngOnInit();

    fill(component, { name: 'A', config: '{"claims": []}' });
    await component.save();

    expect(service.create).not.toHaveBeenCalled();
    expect(component.canSave).toBeFalse();
  });

  it('tells a name that is already taken, and stays on the page', async () => {
    service.create.and.rejectWith({ status: 409 });
    const component = create('create');
    await component.ngOnInit();
    fill(component, { name: 'Operator', config: '{"credentialsType": "T"}' });

    await component.save();

    expect(notifications.showError).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._name_taken', { details: undefined });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.saving).toBeFalse();
  });

  it('loads the template to edit, with the form untouched, and replaces it whole when saved', async () => {
    service.get.and.resolveTo(stored);
    const component = create('update');
    await component.ngOnInit();

    expect(service.get).toHaveBeenCalledWith('a1');
    expect(component.isUpdate).toBeTrue();
    expect(component.form.value).toEqual({ name: 'Operator', description: 'For operators', config: JSON.stringify(stored.config, null, 2) });
    expect(component.form.dirty).toBeFalse();
    expect(component.leaveNeedsConfirmation).toBeFalse();

    fill(component, { description: '' });
    await component.save();

    expect(service.replace).toHaveBeenCalledOnceWith('a1', { name: 'Operator', config: stored.config });
  });

  it('shows a template that cannot be read as not found', async () => {
    service.get.and.rejectWith({ status: 404 });
    spyOn(console, 'error');
    const component = create('update');

    await component.ngOnInit();

    expect(component.notFound).toBeTrue();
  });

  it('removes the template it edits and goes back to the list', async () => {
    service.get.and.resolveTo(stored);
    const component = create('update');
    await component.ngOnInit();

    await component.onDeleteResolved(true);

    expect(service.remove).toHaveBeenCalledWith('a1');
    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.credentialConfigs.list()]);
  });

  it('removes nothing when the user does not confirm', async () => {
    service.get.and.resolveTo(stored);
    const component = create('update');
    await component.ngOnInit();
    component.showDeleteConfirm = true;

    await component.onDeleteResolved(false);

    expect(component.showDeleteConfirm).toBeFalse();
    expect(service.remove).not.toHaveBeenCalled();
  });
});
