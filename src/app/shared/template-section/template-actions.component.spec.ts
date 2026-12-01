import { TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { NotificationService } from 'src/app/services/notification.service';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { TemplateActionsComponent } from './template-actions.component';

const operator: CredentialConfigTemplate = {
  id: '1', name: 'Bravo', credentialsType: 'OperatorCredential', version: 1, config: { credentialsType: 'OperatorCredential' },
  createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z',
};

describe('TemplateActionsComponent', () => {
  let service: jasmine.SpyObj<CredentialConfigService>;
  let notifications: jasmine.SpyObj<NotificationService>;
  let component: TemplateActionsComponent;

  beforeEach(() => {
    service = jasmine.createSpyObj('CredentialConfigService', ['remove']);
    notifications = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);
    service.remove.and.resolveTo();
    TestBed.configureTestingModule({
      imports: [TemplateActionsComponent, TranslateModule.forRoot()],
      providers: [
        { provide: CredentialConfigService, useValue: service },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    component = TestBed.createComponent(TemplateActionsComponent).componentInstance;
    component.template = operator;
    component.service = service;
    component.textKey = 'CREDENTIAL_CONFIGS';
    component.editPath = (id) => SellerOfferingsPaths.credentialConfigs.edit(id);
  });

  it('opens the page that edits the template', () => {
    expect(component.editPath('1')).toBe(SellerOfferingsPaths.credentialConfigs.edit('1'));
  });

  it('removes the template, says so and tells the list to reload', async () => {
    let changed = 0;
    component.changed.subscribe(() => changed++);

    await component.remove();

    expect(service.remove).toHaveBeenCalledWith('1');
    expect(notifications.showSuccess).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._delete_success');
    expect(changed).toBe(1);
    expect(component.acting).toBeFalse();
  });

  it('tells it when the template could not be removed, and does not reload', async () => {
    service.remove.and.rejectWith({ status: 500 });
    let changed = 0;
    component.changed.subscribe(() => changed++);

    await component.remove();

    expect(notifications.showError).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._delete_error', { details: undefined });
    expect(notifications.showSuccess).not.toHaveBeenCalled();
    expect(changed).toBe(0);
  });

  it('does nothing without a template', async () => {
    component.template = undefined;

    await component.remove();

    expect(service.remove).not.toHaveBeenCalled();
  });
});
