import type { MockedObject } from "vitest";
import { HttpResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { PluginInfo } from 'src/app/models/asset-type.model';
import { PluginManagementService } from 'src/app/services/plugin-management.service';
import { PluginsComponent } from './plugins.component';

const plugin = (name: string, version = '1.0', type: 'service' | 'resource' = 'service'): PluginInfo => ({ id: name.toLowerCase().replace(' ', '-'), href: '', name, version, type, author: 'author', categoryId: 'cat-' + name, mediaTypes: [], requiresFile: false, overrides: [] });

const zip = () => new File(['zip'], 'plugin.zip', { type: 'application/zip' });

describe('PluginsComponent', () => {
    let component: PluginsComponent;
    let fixture: ComponentFixture<PluginsComponent>;
    let api: MockedObject<PluginManagementService>;

    /** The file that the field of the package holds once the user picks it. */
    const pick = (file: File | null) => component.installForm.get('package')!.setValue(file ? { name: file.name, url: '', attachmentType: '', file } : null);

    beforeEach(async () => {
        api = {
            listPlugins: vi.fn().mockName("PluginManagementService.listPlugins"),
            installPlugin: vi.fn().mockName("PluginManagementService.installPlugin"),
            deletePlugin: vi.fn().mockName("PluginManagementService.deletePlugin")
        } as unknown as MockedObject<PluginManagementService>;
        api.listPlugins.mockReturnValue(of([]));
        await TestBed.configureTestingModule({
            imports: [PluginsComponent],
            providers: [provideTranslateService(), { provide: PluginManagementService, useValue: api }]
        }).compileComponents();
        fixture = TestBed.createComponent(PluginsComponent);
        component = fixture.componentInstance;
    });

    describe('the page of the table', () => {
        const all = [plugin('Beta', '2.0'), plugin('alpha', '10.0'), plugin('Gamma', '1.5')];

        it('is ordered by name, ignoring case, and cut in pages', async () => {
            api.listPlugins.mockReturnValue(of(all));

            const first = await component.fetchPlugins({ limit: 2, offset: 0 });
            const second = await component.fetchPlugins({ limit: 2, offset: 2 });

            expect(first.total).toBe(3);
            expect(first.items.map(item => item.name)).toEqual(['alpha', 'Beta']);
            expect(second.items.map(item => item.name)).toEqual(['Gamma']);
        });

        it('follows the order that the table asks for, with the versions in numeric order', async () => {
            api.listPlugins.mockReturnValue(of(all));

            const page = await component.fetchPlugins({ limit: 10, offset: 0, orderBy: 'version', orderDirection: 'desc' });

            expect(page.items.map(item => item.version)).toEqual(['10.0', '2.0', '1.5']);
        });

        it('is empty, with the reason, when the plugins cannot be read', async () => {
            api.listPlugins.mockReturnValue(throwError(() => ({ status: 500 })));

            const page = await component.fetchPlugins({ limit: 10, offset: 0 });

            expect(page).toEqual({ items: [], total: 0 });
            expect(component.listError).toBe('ADMIN_PLUGINS._list_error');
        });

        it('does not keep the list of an earlier failure once it can be read', async () => {
            api.listPlugins.mockReturnValueOnce(throwError(() => ({ status: 500 }))).mockReturnValueOnce(of(all));

            await component.fetchPlugins({ limit: 10, offset: 0 });
            await component.fetchPlugins({ limit: 10, offset: 0 });

            expect(component.listError).toBe('');
        });
    });

    describe('the install', () => {
        it('is not possible without a package, and is once one is picked', () => {
            expect(component.canInstall).toBe(false);

            pick(zip());

            expect(component.canInstall).toBe(true);
        });

        it('is not possible while something else is going on', () => {
            pick(zip());
            component.pendingDeletion = plugin('Beta');

            expect(component.canInstall).toBe(false);
        });

        it('sends the file, says what was installed and leaves the field empty', () => {
            api.installPlugin.mockReturnValue(of(new HttpResponse({ body: plugin('Beta', '2.0') })));
            const file = zip();
            pick(file);

            component.install();

            expect(api.installPlugin).toHaveBeenCalledTimes(1);

            expect(api.installPlugin).toHaveBeenCalledWith(file);
            expect(component.successMessage).toBe('ADMIN_PLUGINS._success');
            expect(component.installError).toBe('');
            expect(component.packageFile).toBeNull();
            expect(component.installing).toBe(false);
        });

        for (const [status, key] of [[409, '_conflict'], [422, '_invalid_package'], [413, '_too_large']] as const) {
            it(`says what a ${status} is, and keeps the package so that it can be tried again`, () => {
                api.installPlugin.mockReturnValue(throwError(() => ({ status })));
                pick(zip());

                component.install();

                expect(component.installError).toBe('ADMIN_PLUGINS.' + key);
                expect(component.uncertain).toBe(false);
                expect(component.successMessage).toBe('');
                expect(component.packageFile).not.toBeNull();
                expect(component.installing).toBe(false);
            });
        }

        it('adds the reason that the proxy gives on its own line', () => {
            api.installPlugin.mockReturnValue(throwError(() => ({ status: 422, error: { error: 'Missing package.json file' } })));
            pick(zip());

            component.install();

            expect(component.installError).toBe('ADMIN_PLUGINS._invalid_package\nMissing package.json file');
        });

        it('does not know what happened when the backend fails or is not reached', () => {
            for (const status of [0, 500, 503]) {
                api.installPlugin.mockReturnValue(throwError(() => ({ status })));
                pick(zip());

                component.install();

                expect(component.uncertain).toBe(true);
            }
        });

        it('does nothing when it cannot be done', () => {
            component.install();

            expect(api.installPlugin).not.toHaveBeenCalled();
        });
    });

    describe('the removal', () => {
        const beta = plugin('Beta', '2.0');

        it('asks first, and does nothing when the answer is no', () => {
            component.requestDelete(beta);
            expect(component.pendingDeletion).toBe(beta);

            component.onDeleteResolved(false);

            expect(component.pendingDeletion).toBeNull();
            expect(api.deletePlugin).not.toHaveBeenCalled();
        });

        it('removes the plugin once it is confirmed, and says so', () => {
            api.deletePlugin.mockReturnValue(of(void 0));
            component.requestDelete(beta);

            component.onDeleteResolved(true);

            expect(api.deletePlugin).toHaveBeenCalledTimes(1);

            expect(api.deletePlugin).toHaveBeenCalledWith(beta.id);
            expect(component.deleteSuccess).toBe('ADMIN_PLUGINS._delete_success');
            expect(component.pendingDeletion).toBeNull();
            expect(component.deletingId).toBe('');
        });

        it('says that a plugin in use is not removed', () => {
            api.deletePlugin.mockReturnValue(throwError(() => ({ status: 409 })));
            component.requestDelete(beta);

            component.onDeleteResolved(true);

            expect(component.deleteError).toBe('ADMIN_PLUGINS._delete_conflict');
            expect(component.deleteUncertain).toBe(false);
            expect(component.deleteSuccess).toBe('');
        });

        it('does not know what happened when the backend fails', () => {
            api.deletePlugin.mockReturnValue(throwError(() => ({ status: 500 })));
            component.requestDelete(beta);

            component.onDeleteResolved(true);

            expect(component.deleteUncertain).toBe(true);
        });

        it('does not ask while an install is going on', () => {
            component.installing = true;

            component.requestDelete(beta);

            expect(component.pendingDeletion).toBeNull();
        });
    });
});
