import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { NotificationService } from 'src/app/services/notification.service';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { SellerCredentialConfigsComponent } from './seller-credential-configs.component';

const template = (id: string, name: string, credentialsType: string): CredentialConfigTemplate => ({
  id, name, credentialsType, version: 1, config: credentialsType ? { credentialsType } : {},
  scope: 'own', editable: true, readOnly: false, enabled: true,
  createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z',
});

const operator = template('1', 'Bravo', 'OperatorCredential');
const bare = template('2', 'Charlie', '');

describe('SellerCredentialConfigsComponent', () => {
  let service: jasmine.SpyObj<CredentialConfigService>;
  let notifications: jasmine.SpyObj<NotificationService>;
  let router: jasmine.SpyObj<Router>;
  let component: SellerCredentialConfigsComponent;
  let routeData: Record<string, unknown>;

  beforeEach(() => {
    routeData = {};
    service = jasmine.createSpyObj('CredentialConfigService', ['listPage', 'remove']);
    notifications = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    service.listPage.and.resolveTo({ items: [operator, bare], total: 42 });
    service.remove.and.resolveTo();
    TestBed.configureTestingModule({
      imports: [SellerCredentialConfigsComponent],
      providers: [provideTranslateService(), 
        { provide: CredentialConfigService, useValue: service },
        { provide: NotificationService, useValue: notifications },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { get data() { return routeData; } } } },
      ],
    });
    component = TestBed.createComponent(SellerCredentialConfigsComponent).componentInstance;
  });

  it('asks the proxy for the page, and gives the total it says', async () => {
    const params = { limit: 10, offset: 20, orderBy: 'name', orderDirection: 'asc' as const };

    const page = await component.fetchTemplates(params);

    // In the seller's list only the user's own, and only what is switched on
    expect(service.listPage).toHaveBeenCalledWith(params, { enabled: true, scope: 'own' });
    expect(page).toEqual({ items: [operator, bare], total: 42 });
  });

  it('adds the global ones when the switch asks for them, and shows them as not editable (they are managed from the administration)', async () => {
    const global = { ...operator, id: '9', scope: 'platform' as const };
    service.listPage.and.resolveTo({ items: [global], total: 1 });

    const page = await component.fetchTemplates({ limit: 10, offset: 0 }, { q: 'op', includePlatform: true });

    expect(service.listPage).toHaveBeenCalledWith({ limit: 10, offset: 0 }, { q: 'op', enabled: true });
    expect(page.items[0].editable).toBeFalse();
  });

  it('lists only the platform’s, the switched-off ones too, in the administration, which is where they are switched', async () => {
    routeData = { platform: true };
    const admin = TestBed.createComponent(SellerCredentialConfigsComponent).componentInstance;

    await admin.fetchTemplates({ limit: 10, offset: 0 }, { q: 'op' });

    expect(service.listPage).toHaveBeenCalledWith({ limit: 10, offset: 0 }, { q: 'op', scope: 'platform' });
    expect(admin.platform).toBeTrue();
    expect(admin.editPath('x')).toContain('credential-configs/x');
    expect((admin as any).switcher).toBe(service);
  });

  it('has no switcher in the seller’s list', () => {
    expect((component as any).switcher).toBeUndefined();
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

  it('goes to the page that makes a template', () => {
    component.goToCreate();

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.credentialConfigs.new()]);
  });

  it('opens the dock with the row that is pressed, and closes it when the same one is pressed again', () => {
    component.dock.toggle(operator);
    expect(component.dock.selected).toBe(operator);

    component.dock.toggle(operator);
    expect(component.dock.selected).toBeUndefined();
  });

  it('closes the dock when what is open was deleted, so that it does not show what is gone', () => {
    component.dock.toggle(operator);

    component.onChanged();

    expect(component.dock.selected).toBeUndefined();
  });
});
