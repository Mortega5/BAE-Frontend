import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { NotificationService } from 'src/app/services/notification.service';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { SellerPolicyTemplatesComponent } from './seller-policy-templates.component';

const base = { version: 1, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', odrl: {}, placeholders: [], scope: 'own' as const, editable: true, readOnly: false, enabled: true };
const readOnly: PolicyTemplate = { ...base, id: '1', name: 'Read only', appliesTo: [] };
const apiOnly: PolicyTemplate = { ...base, id: '2', name: 'API', appliesTo: ['api', 'dsp-access'] };

describe('SellerPolicyTemplatesComponent', () => {
  let service: jasmine.SpyObj<PolicyTemplateService>;
  let notifications: jasmine.SpyObj<NotificationService>;
  let router: jasmine.SpyObj<Router>;
  let component: SellerPolicyTemplatesComponent;
  let routeData: Record<string, unknown>;

  beforeEach(() => {
    routeData = {};
    service = jasmine.createSpyObj('PolicyTemplateService', ['listPage', 'remove', 'duplicate', 'setEnabled']);
    notifications = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    service.listPage.and.resolveTo({ items: [readOnly, apiOnly], total: 2 });
    TestBed.configureTestingModule({
      imports: [SellerPolicyTemplatesComponent],
      providers: [provideTranslateService(), 
        { provide: PolicyTemplateService, useValue: service },
        { provide: NotificationService, useValue: notifications },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { get data() { return routeData; } } } },
      ],
    });
    component = TestBed.createComponent(SellerPolicyTemplatesComponent).componentInstance;
  });

  it('asks the proxy for the user\'s own, and sends the search by name when there is one', async () => {
    const params = { limit: 10, offset: 0, orderBy: 'name', orderDirection: 'asc' as const };

    await component.fetchTemplates(params);
    await component.fetchTemplates(params, { q: 'read' });

    expect(service.listPage.calls.argsFor(0)).toEqual([params, { enabled: true, scope: 'own' }]);
    expect(service.listPage.calls.argsFor(1)).toEqual([params, { q: 'read', enabled: true, scope: 'own' }]);
  });

  it('asks only for what is switched on, so that a global policy that is off is not listed here, and for the platform\'s too only when the switch is on', async () => {
    const params = { limit: 10, offset: 0, orderBy: 'name', orderDirection: 'asc' as const };

    await component.fetchTemplates(params, { q: null, includePlatform: false });
    await component.fetchTemplates(params, { q: 'read', includePlatform: true });
    await component.fetchTemplates(params, { includePlatform: true });

    expect(service.listPage.calls.argsFor(0)).toEqual([params, { q: null, enabled: true, scope: 'own' }]);
    expect(service.listPage.calls.argsFor(1)).toEqual([params, { q: 'read', enabled: true }]);
    expect(service.listPage.calls.argsFor(2)).toEqual([params, { enabled: true }]);
  });

  it('starts with the last one changed first, which is a column that the user can sort by', () => {
    const updated = component.columns.find((column) => column.sortKey === component.defaultSort.key);

    expect(component.defaultSort).toEqual({ key: 'updatedAt', direction: 'desc' });
    expect(updated).toBeDefined();
  });

  it('offers a search by name and the switch of the platform\'s, side by side and off by default', () => {
    const [search, platform] = component.filters;

    expect(component.filters.map((filter) => filter.name)).toEqual(['q', 'includePlatform']);
    expect(platform).toEqual(jasmine.objectContaining({ type: 'boolean', defaultValue: false }));
    expect(component.filterColumns).toBe(4);
    expect((search.colSpan ?? 1) + (platform.colSpan ?? 1)).toBe(4);
  });

  it('shows the uses of each policy, and says it is for all of them when none is named', () => {
    const uses = component.columns.find((column) => column.header === 'POLICY_TEMPLATES._applies_to')!;

    // Without translations loaded the keys come back as they are
    expect(uses.getValue!(readOnly)).toBe('POLICY_TEMPLATES._applies_to_all');
    expect(uses.getValue!(apiOnly)).toBe('POLICY_TEMPLATES._use_api, POLICY_TEMPLATES._use_dsp-access');
  });

  it('goes to the page that makes a policy, and the name goes to the one that edits it', () => {
    component.goToCreate();
    const name: any = component.columns[0];

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.policyTemplates.new()]);
    expect(name.getRouterLink(readOnly)).toBe(SellerOfferingsPaths.policyTemplates.edit('1'));
  });

  it('closes the dock when a policy was deleted', () => {
    component.dock.toggle(readOnly);

    component.onChanged();

    expect(component.dock.selected).toBeUndefined();
  });

  describe('as the page of the seller', () => {
    it('shows a global policy as one that cannot be changed, even when the proxy says it can (they are managed in the administration)', async () => {
      const global = { ...apiOnly, id: '9', scope: 'platform' as const, editable: true };
      service.listPage.and.resolveTo({ items: [apiOnly, global], total: 2 });

      const page = await component.fetchTemplates({ limit: 10, offset: 0 });

      expect(page.items.map((item) => item.editable)).toEqual([true, false]);
      expect(page.total).toBe(2);
    });

    it('lists the own and the platform\'s, can duplicate, and cannot switch', () => {
      const page = component as any;

      expect(component.platform).toBeFalse();
      expect(page.duplicator).toBeDefined();
      expect(page.switcher).toBeUndefined();
      expect(component.editPath('7')).toBe(SellerOfferingsPaths.policyTemplates.edit('7'));
    });

    it('duplicates as an own template', async () => {
      service.duplicate.and.resolveTo(readOnly);
      const nameOf = (n: number) => `copy ${n}`;

      await (component as any).duplicator.duplicate(apiOnly, nameOf);

      expect(service.duplicate).toHaveBeenCalledWith(apiOnly, nameOf, false);
    });
  });

  describe('as the page of the administration (platform)', () => {
    beforeEach(() => {
      routeData = { platform: true };
      component = TestBed.createComponent(SellerPolicyTemplatesComponent).componentInstance;
    });

    it('offers only the search by name, since everything there is the platform\'s', () => {
      expect(component.filters.map((filter) => filter.name)).toEqual(['q']);
      expect(component.filterColumns).toBe(1);
    });

    it('asks only for the platform\'s, whatever the filter bar says, and keeps the search', async () => {
      const params = { limit: 10, offset: 0, orderBy: 'name', orderDirection: 'asc' as const };

      await component.fetchTemplates(params);
      await component.fetchTemplates(params, { q: 'read' });

      expect(service.listPage.calls.argsFor(0)).toEqual([params, { scope: 'platform' }]);
      expect(service.listPage.calls.argsFor(1)).toEqual([params, { q: 'read', scope: 'platform' }]);
    });

    it('keeps a global policy as the proxy says, since there is where it is changed', async () => {
      const global = { ...apiOnly, id: '9', scope: 'platform' as const, editable: true };
      service.listPage.and.resolveTo({ items: [global], total: 1 });

      const page = await component.fetchTemplates({ limit: 10, offset: 0 });

      expect(page.items[0].editable).toBeTrue();
    });

    it('makes and edits in the administration, can switch on and off, and duplicates as the platform\'s', async () => {
      const page = component as any;
      service.duplicate.and.resolveTo(readOnly);
      const nameOf = (n: number) => `copy ${n}`;

      component.goToCreate();
      await page.duplicator.duplicate(apiOnly, nameOf);

      expect(component.platform).toBeTrue();
      expect(router.navigate).toHaveBeenCalledWith([AdminPaths.policyTemplates.new()]);
      expect(component.editPath('7')).toBe(AdminPaths.policyTemplates.edit('7'));
      expect(page.switcher).toBe(service);
      expect(service.duplicate).toHaveBeenCalledWith(apiOnly, nameOf, true);
    });
  });
});
