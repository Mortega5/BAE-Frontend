import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { NotificationService } from 'src/app/services/notification.service';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { SellerCredentialConfigsComponent } from './seller-credential-configs.component';

const template = (id: string, name: string, credentialsType: string): CredentialConfigTemplate => ({
  id, name, credentialsType, version: 1, config: credentialsType ? { credentialsType } : {},
  createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z',
});

const operator = template('1', 'Bravo', 'OperatorCredential');
const bare = template('2', 'Charlie', '');

describe('SellerCredentialConfigsComponent', () => {
  let service: jasmine.SpyObj<CredentialConfigService>;
  let notifications: jasmine.SpyObj<NotificationService>;
  let router: jasmine.SpyObj<Router>;
  let component: SellerCredentialConfigsComponent;

  beforeEach(() => {
    service = jasmine.createSpyObj('CredentialConfigService', ['listPage', 'remove']);
    notifications = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    service.listPage.and.resolveTo({ items: [operator, bare], total: 42 });
    service.remove.and.resolveTo();
    TestBed.configureTestingModule({
      imports: [SellerCredentialConfigsComponent, TranslateModule.forRoot()],
      providers: [
        { provide: CredentialConfigService, useValue: service },
        { provide: NotificationService, useValue: notifications },
        { provide: Router, useValue: router },
      ],
    });
    component = TestBed.createComponent(SellerCredentialConfigsComponent).componentInstance;
  });

  it('asks the proxy for the page, and gives the total it says', async () => {
    const params = { limit: 10, offset: 20, orderBy: 'name', orderDirection: 'asc' as const };

    const page = await component.fetchTemplates(params);

    expect(service.listPage).toHaveBeenCalledWith(params);
    expect(page).toEqual({ items: [operator, bare], total: 42 });
  });

  it('offers nothing, and tells it, when the page cannot be read', async () => {
    service.listPage.and.rejectWith({ status: 500 });

    const page = await component.fetchTemplates({ limit: 10, offset: 0 });

    expect(page).toEqual({ items: [], total: 0 });
    expect(notifications.showError).toHaveBeenCalled();
  });

  it('shows the credential type as a badge, sorted by the proxy, and none when there is no type', () => {
    const type = component.columns.find((column) => column.header === 'CREDENTIAL_CONFIGS._credential_type')!;

    expect(type.type).toBe('badge');
    expect(type.getValue!(operator)).toBe('OperatorCredential');
    expect(type.getValue!(bare)).toBeNull();
    expect(type.sortKey).toBe('credentialsType');
  });

  it('has the three dots menu as its column of actions, like the other lists', () => {
    const actions = component.columns[component.columns.length - 1];

    expect(actions.type).toBe('template');
    expect(actions.header).toBe('OFFERINGS._more_actions');
  });

  it('links the name to the page that edits it', () => {
    const name: any = component.columns[0];

    expect(name.getRouterLink(operator)).toBe(SellerOfferingsPaths.credentialConfigs.edit('1'));
  });

  it('removes a template (already confirmed in the menu of its row)', async () => {
    await component.remove(operator);

    expect(service.remove).toHaveBeenCalledWith('1');
    expect(notifications.showSuccess).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._delete_success');
  });

  it('tells it when the template could not be removed', async () => {
    service.remove.and.rejectWith({ status: 500 });

    await component.remove(operator);

    expect(notifications.showError).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._delete_error', { details: undefined });
    expect(notifications.showSuccess).not.toHaveBeenCalled();
  });

  it('goes to the page that makes a template, and the menu opens the one that edits it', () => {
    component.goToCreate();

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.credentialConfigs.new()]);
    expect(component.editPath('1')).toBe(SellerOfferingsPaths.credentialConfigs.edit('1'));
  });
});
