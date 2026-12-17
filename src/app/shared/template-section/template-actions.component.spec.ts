import type { MockedObject } from "vitest";
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { LifecycleActionsComponent } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';
import { provideTranslateService } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { NotificationService } from 'src/app/services/notification.service';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { copyNameOf, TemplateActionsComponent } from './template-actions.component';

const operator: CredentialConfigTemplate = {
    id: '1', name: 'Bravo', credentialsType: 'OperatorCredential', version: 1, config: { credentialsType: 'OperatorCredential' },
    scope: 'own', editable: true, readOnly: false, enabled: true,
    createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z',
};

describe('TemplateActionsComponent', () => {
    let service: MockedObject<CredentialConfigService>;
    let notifications: MockedObject<NotificationService>;
    let component: TemplateActionsComponent;

    beforeEach(() => {
        service = {
            remove: vi.fn().mockName("CredentialConfigService.remove")
        } as unknown as MockedObject<CredentialConfigService>;
        notifications = {
            showSuccess: vi.fn().mockName("NotificationService.showSuccess"),
            showError: vi.fn().mockName("NotificationService.showError")
        } as unknown as MockedObject<NotificationService>;
        service.remove.mockResolvedValue();
        TestBed.configureTestingModule({
            imports: [TemplateActionsComponent],
            providers: [provideTranslateService(),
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
        expect(component.acting()).toBe(false);
    });

    it('tells it when the template could not be removed, and does not reload', async () => {
        service.remove.mockRejectedValue({ status: 500 });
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

    describe('a template that the user cannot change', () => {
        const menuOf = () => {
            const fixture = TestBed.createComponent(TemplateActionsComponent);
            Object.assign(fixture.componentInstance, { template: operator, service, textKey: 'CREDENTIAL_CONFIGS', editPath: component.editPath });
            return fixture;
        };

        it('is viewed and not edited, and has no Delete, though the entry still opens the same page', () => {
            const fixture = menuOf();
            fixture.componentInstance.template = { ...operator, editable: false };
            fixture.detectChanges();

            const menu = fixture.debugElement.query(By.directive(LifecycleActionsComponent)).componentInstance as LifecycleActionsComponent;
            expect(menu.editLabel).toBe('CREDENTIAL_CONFIGS._view');
            expect(menu.canDelete).toBe(false);
            expect(menu.editPath).toBe(component.editPath('1'));
        });

        it('is edited and deleted as any other when it can be changed', () => {
            const fixture = menuOf();
            fixture.componentInstance.template = { ...operator, editable: true };
            fixture.detectChanges();

            const menu = fixture.debugElement.query(By.directive(LifecycleActionsComponent)).componentInstance as LifecycleActionsComponent;
            expect(menu.editLabel).toBeUndefined();
            expect(menu.canDelete).toBe(true);
        });
    });

    describe('what a kind can add', () => {
        let duplicator: MockedObject<{
            duplicate: (template: any, nameOf: (attempt: number) => string) => Promise<any>;
        }>;
        let switcher: MockedObject<{
            setEnabled: (id: string, enabled: boolean) => Promise<unknown>;
        }>;

        beforeEach(() => {
            duplicator = {
                duplicate: vi.fn().mockName("duplicator.duplicate")
            };
            switcher = {
                setEnabled: vi.fn().mockName("switcher.setEnabled")
            };
            duplicator.duplicate.mockImplementation(async (_template, nameOf) => ({ ...operator, id: '2', name: nameOf(2) }));
            switcher.setEnabled.mockResolvedValue({});
        });

        it('has no extra action unless the kind gives what makes it', () => {
            component.ngOnChanges();

            expect(component.extraActions).toEqual([]);
        });

        it('offers to duplicate, and makes the copy under the name of its attempt, says so and reloads', async () => {
            component.duplicator = duplicator;
            component.ngOnChanges();
            let changed = 0;
            component.changed.subscribe(() => changed++);

            component.onExtra('duplicate');
            await new Promise((resolve) => setTimeout(resolve));

            expect(component.extraActions.map((action) => action.id)).toEqual(['duplicate']);
            expect(duplicator.duplicate).toHaveBeenCalledWith(operator, expect.any(Function));
            const nameOf = vi.mocked(duplicator.duplicate).mock.lastCall![1];
            expect(nameOf(1)).toBe('Bravo CREDENTIAL_CONFIGS._copy_suffix');
            expect(notifications.showSuccess).toHaveBeenCalled();
            expect(changed).toBe(1);
        });

        it('tells it when the copy could not be made', async () => {
            duplicator.duplicate.mockRejectedValue({ error: { error: 'Every name that was tried is taken' } });
            component.duplicator = duplicator;
            component.ngOnChanges();

            await component.duplicate();

            expect(notifications.showError).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._duplicate_error', { details: 'Every name that was tried is taken' });
        });

        it('offers to disable what is enabled and to enable what is not, and switches it', async () => {
            component.switcher = switcher;
            component.ngOnChanges();
            expect(component.extraActions.map((action) => action.id)).toEqual(['disable']);

            component.template = { ...operator, enabled: false };
            component.ngOnChanges();
            expect(component.extraActions.map((action) => action.id)).toEqual(['enable']);

            await component.switchTo(true);

            expect(switcher.setEnabled).toHaveBeenCalledWith('1', true);
            expect(notifications.showSuccess).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._enabled_success');
        });

        it('tells it when it could not be switched', async () => {
            switcher.setEnabled.mockRejectedValue({ status: 403 });
            component.switcher = switcher;
            component.ngOnChanges();

            await component.switchTo(false);

            expect(notifications.showError).toHaveBeenCalledWith('CREDENTIAL_CONFIGS._switch_error', { details: undefined });
        });
    });
});

describe('copyNameOf', () => {
    it('puts the suffix after the name', () => {
        expect(copyNameOf('Read only', '(copy)')).toBe('Read only (copy)');
    });

    it('cuts a name that would be too long, so that the suffix always fits', () => {
        const copy = copyNameOf('x'.repeat(100), '(copy 12)');

        expect(copy.length).toBeLessThanOrEqual(100);
        expect(copy.endsWith(' (copy 12)')).toBe(true);
    });
});
