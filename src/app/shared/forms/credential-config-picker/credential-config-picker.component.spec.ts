import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { CredentialConfigPickerComponent } from './credential-config-picker.component';

const template = (id: string, config: Record<string, unknown>): CredentialConfigTemplate => ({
    id, name: `Template ${id}`, config, credentialsType: String(config['credentialsType'] ?? ''), version: 1,
    scope: 'own', editable: true, readOnly: false, enabled: true,
    createdAt: '2026-11-30T10:00:00.000Z', updatedAt: '2026-11-30T10:00:00.000Z',
});

describe('CredentialConfigPickerComponent', () => {
    let fixture: ComponentFixture<CredentialConfigPickerComponent>;
    let component: CredentialConfigPickerComponent;
    let target: FormGroup;
    const operator = template('op', { credentialsType: 'OperatorCredential', claims: [{ name: 'roles', allowedValues: ['OPERATOR'] }] });
    const other = template('other', { credentialsType: 'Other' });

    const create = async (listAll: (filters?: unknown) => Promise<CredentialConfigTemplate[]>, current = '') => {
        TestBed.configureTestingModule({
            imports: [CredentialConfigPickerComponent],
            providers: [provideTranslateService(), { provide: CredentialConfigService, useValue: { listAll } }],
        });
        fixture = TestBed.createComponent(CredentialConfigPickerComponent);
        component = fixture.componentInstance;
        target = new FormGroup({ value: new FormControl(current) });
        component.target = target;
        fixture.detectChanges();
        await fixture.whenStable();
        // The box is drawn once the list is known, which is after the first pass
        fixture.detectChanges();
    };
    const pick = (id: string) => component.pickForm.controls.template.setValue(id);

    it('asks only for what is switched on, and says in the option that a configuration is global', async () => {
        const asked: unknown[] = [];
        const global = { ...template('g', { credentialsType: 'G' }), scope: 'platform' as const, description: 'For all' };
        await create((filters?: unknown) => {
            asked.push(filters);
            return Promise.resolve([global, other]);
        });

        expect(asked).toEqual([{ enabled: true }]);
        const options = (component.fields[0] as {
            options: {
                value: string;
                subtitle?: string;
            }[];
        }).options;
        expect(options.find((option) => option.value === 'g')?.subtitle).toBe('CREDENTIAL_CONFIGS._platform · For all');
        expect(options.find((option) => option.value === 'other')?.subtitle).toBeUndefined();
    });

    it('copies the JSON of the template into an empty field, and asks nothing', async () => {
        await create(() => Promise.resolve([operator, other]));

        pick('op');

        expect(target.get('value')?.value).toBe(JSON.stringify(operator.config, null, 2));
        expect(target.get('value')?.dirty).toBe(true);
        expect(component.pending).toBeUndefined();
        expect(component.pickForm.controls.template.value).toBe('op');
    });

    it('copies text, not a reference: changing the template afterwards does not change the field', async () => {
        const live = template('live', { credentialsType: 'A', claims: [] });
        await create(() => Promise.resolve([live]));

        pick('live');
        const copied = target.get('value')?.value;
        (live.config as any)['credentialsType'] = 'Changed';

        expect(target.get('value')?.value).toBe(copied);
        expect(JSON.parse(copied).credentialsType).toBe('A');
    });

    it('asks before replacing what the field already has, and copies only when the user agrees', async () => {
        await create(() => Promise.resolve([operator, other]), '{"mine": true}');

        pick('op');
        expect(component.pending?.id).toBe('op');
        expect(target.get('value')?.value).toBe('{"mine": true}');

        component.onReplaceResolved(true);

        expect(component.pending).toBeUndefined();
        expect(target.get('value')?.value).toBe(JSON.stringify(operator.config, null, 2));
    });

    it('keeps the field as it was when the user does not agree to replace it', async () => {
        await create(() => Promise.resolve([operator]), '{"mine": true}');

        pick('op');
        component.onReplaceResolved(false);

        expect(component.pending).toBeUndefined();
        expect(target.get('value')?.value).toBe('{"mine": true}');
        expect(component.pickForm.controls.template.value).toBe('');
    });

    it('offers the templates by name, with the description under it', async () => {
        await create(() => Promise.resolve([{ ...operator, description: 'For operators' }]));

        const field: any = component.fields[0];
        expect(field.showSearch).toBe(true);
        expect(field.options).toEqual([{ value: 'op', label: 'Template op', subtitle: 'For operators' }]);
    });

    it('offers nothing, and does not fail, when the templates cannot be loaded', async () => {
        await create(() => Promise.reject(new Error('down')));

        expect(component.templates).toEqual([]);
        expect(fixture.nativeElement.querySelector('[data-cy="credentialConfigPickerBox"]')).toBeNull();
    });
});
