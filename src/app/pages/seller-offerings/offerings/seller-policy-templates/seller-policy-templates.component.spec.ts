import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { NotificationService } from 'src/app/services/notification.service';
import { PolicyTemplateService } from 'src/app/services/policy-template.service';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { SellerPolicyTemplatesComponent } from './seller-policy-templates.component';

const base = { version: 1, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', odrl: {}, placeholders: [] };
const readOnly: PolicyTemplate = { ...base, id: '1', name: 'Read only', appliesTo: [] };
const apiOnly: PolicyTemplate = { ...base, id: '2', name: 'API', appliesTo: ['api', 'dsp-access'] };

describe('SellerPolicyTemplatesComponent', () => {
  let service: jasmine.SpyObj<PolicyTemplateService>;
  let notifications: jasmine.SpyObj<NotificationService>;
  let router: jasmine.SpyObj<Router>;
  let component: SellerPolicyTemplatesComponent;

  beforeEach(() => {
    service = jasmine.createSpyObj('PolicyTemplateService', ['listPage', 'remove']);
    notifications = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    service.listPage.and.resolveTo({ items: [readOnly, apiOnly], total: 2 });
    TestBed.configureTestingModule({
      imports: [SellerPolicyTemplatesComponent, TranslateModule.forRoot()],
      providers: [
        { provide: PolicyTemplateService, useValue: service },
        { provide: NotificationService, useValue: notifications },
        { provide: Router, useValue: router },
      ],
    });
    component = TestBed.createComponent(SellerPolicyTemplatesComponent).componentInstance;
  });

  it('asks the proxy for the page, and sends the search by name when there is one', async () => {
    const params = { limit: 10, offset: 0, orderBy: 'name', orderDirection: 'asc' as const };

    await component.fetchTemplates(params);
    await component.fetchTemplates(params, { q: 'read' });

    expect(service.listPage.calls.argsFor(0)).toEqual([params]);
    expect(service.listPage.calls.argsFor(1)).toEqual([params, { q: 'read' }]);
  });

  it('offers a search by name in the filter bar', () => {
    expect(component.filters.map((filter) => filter.name)).toEqual(['q']);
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
});
