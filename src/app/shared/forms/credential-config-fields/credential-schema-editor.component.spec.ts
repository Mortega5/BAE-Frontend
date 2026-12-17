import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { CredentialConfigFieldsComponent } from './credential-config-fields.component';

/** The editor of the description of the credential, as it is used: inside the fields of the configuration, which write what it edits. */
describe('the description of the credential, in the fields of the configuration', () => {
    let fixture: ComponentFixture<CredentialConfigFieldsComponent>;
    let control: FormControl<string | null>;
    let host: HTMLElement;

    const createFields = (config: unknown) => {
        TestBed.configureTestingModule({ imports: [CredentialConfigFieldsComponent], providers: [provideTranslateService()] });
        fixture = TestBed.createComponent(CredentialConfigFieldsComponent);
        control = new FormControl<string | null>(JSON.stringify(config));
        fixture.componentRef.setInput('control', control);
        fixture.detectChanges();
        host = fixture.nativeElement;
    };
    const create = createFields;
    const written = () => JSON.parse(control.value ?? 'null');
    const one = <T extends HTMLElement>(cy: string, from: ParentNode = host) => from.querySelector(`[data-cy="${cy}"]`) as T;
    const all = <T extends HTMLElement>(cy: string, from: ParentNode = host) => Array.from(from.querySelectorAll(`[data-cy="${cy}"]`)) as T[];
    const click = (cy: string) => {
        one(cy).click();
        fixture.detectChanges();
    };
    const type = (element: HTMLInputElement, value: string) => {
        element.value = value;
        element.dispatchEvent(new Event('input'));
        fixture.detectChanges();
    };
    /** Picks an option of a selector with descriptions: opens it and clicks the one whose name has the text. */
    const pick = (selector: HTMLElement, text: string) => {
        selector.querySelector('input')?.click();
        fixture.detectChanges();
        const option = Array.from(selector.querySelectorAll('li')).find((item) => item.querySelector('span span')?.textContent?.includes(text));
        if (!option)
            throw new Error(`no option ${text}`);
        option.click();
        fixture.detectChanges();
    };
    const shown = (selector: HTMLElement) => selector.querySelector('input')?.value ?? '';

    const BASE = { credentialsType: 'OperatorCredential', claims: [] };

    it('starts empty and writes nothing until it is edited', () => {
        create(BASE);

        expect(all('credentialSchemaNode').length).toBe(0);
        expect(one('credentialSchemaEmpty')).not.toBeNull();
        expect(written()).toEqual(BASE);
    });

    it('shows the description that the configuration has', () => {
        create({ ...BASE, format: 'jwt_vc_json', schema: [{ name: 'email', type: 'string' }, { name: 'roles', type: 'role' }] });

        expect(shown(one('credentialFormat'))).toBe('jwt_vc_json');
        expect(all<HTMLInputElement>('credentialSchemaName').map((input) => input.value)).toEqual(['email', 'roles']);
        expect(all('credentialSchemaType').map(shown)).toEqual(['CREDENTIAL_CONFIGS._type_string', 'CREDENTIAL_CONFIGS._type_role']);
    });

    it('writes the format that is chosen', () => {
        create(BASE);

        pick(one('credentialFormat'), 'dc+sd-jwt');

        expect(written().format).toBe('dc+sd-jwt');
        expect(written().basePath).toBeUndefined();
    });

    it('adds a field, which is not valid until it has a name', () => {
        create(BASE);

        click('credentialSchemaAdd');
        expect(written().schema).toEqual([{ name: '', type: 'string' }]);
        expect(one('credentialSchemaProblem').textContent).toContain('CREDENTIAL_CONFIGS._name_empty');
        expect(control.errors).toEqual(expect.objectContaining({ schemaInvalid: true }));

        type(one<HTMLInputElement>('credentialSchemaName'), 'email');
        expect(written().schema).toEqual([{ name: 'email', type: 'string' }]);
        expect(one('credentialSchemaProblem')).toBeNull();
        expect(control.errors?.['schemaInvalid']).toBeUndefined();
    });

    it('says that a name is repeated, or that the format reserves it', () => {
        create({ ...BASE, format: 'dc+sd-jwt', schema: [{ name: 'a', type: 'string' }, { name: 'a', type: 'number' }, { name: 'iss', type: 'string' }] });

        const problems = all('credentialSchemaProblem').map((element) => element.textContent ?? '');
        expect(problems.length).toBe(3);
        expect(problems[0]).toContain('_name_duplicate');
        expect(problems[2]).toContain('_name_reserved');
        expect(control.errors?.['schemaInvalid']).toBe(true);
    });

    it('removes a field', () => {
        create({ ...BASE, schema: [{ name: 'a', type: 'string' }, { name: 'b', type: 'string' }] });

        all('credentialSchemaRemove')[0].click();
        fixture.detectChanges();

        expect(written().schema).toEqual([{ name: 'b', type: 'string' }]);
    });

    it('makes a field the roles of the credential, with a name that cannot be changed, and only one', () => {
        create({ ...BASE, schema: [{ name: 'a', type: 'string' }, { name: 'b', type: 'string' }] });

        pick(all('credentialSchemaType')[0], '_type_role');

        expect(written().schema).toEqual([{ name: 'roles', type: 'role' }, { name: 'b', type: 'string' }]);
        expect(all<HTMLInputElement>('credentialSchemaName')[0].readOnly).toBe(true);
        // The other field is not offered the roles any more
        const second = all('credentialSchemaType')[1];
        second.querySelector('input')?.click();
        fixture.detectChanges();
        expect(second.textContent).not.toContain('_type_role');
    });

    it('has no button for the roles: they are a type of the field', () => {
        create(BASE);

        expect(one('credentialSchemaAddRole')).toBeNull();
    });

    it('opens the fields of an object, and drops them when it stops being one', () => {
        create({ ...BASE, schema: [{ name: 'cnf', type: 'string' }] });

        pick(one('credentialSchemaType'), '_type_object');
        expect(written().schema).toEqual([{ name: 'cnf', type: 'object', children: [] }]);

        const nested = one('credentialSchemaTree', all('credentialSchemaNode')[0]);
        one('credentialSchemaAdd', nested).click();
        fixture.detectChanges();
        type(all<HTMLInputElement>('credentialSchemaName')[1], 'jwk');
        expect(written().schema).toEqual([{ name: 'cnf', type: 'object', children: [{ name: 'jwk', type: 'string' }] }]);

        pick(all('credentialSchemaType')[0], '_type_string');
        expect(written().schema).toEqual([{ name: 'cnf', type: 'string' }]);
    });

    it('hides the fields of an object with its button, and shows them again, without changing the description', () => {
        create({ ...BASE, schema: [{ name: 'cnf', type: 'object', children: [{ name: 'jwk', type: 'string' }] }] });
        expect(one('credentialSchemaToggle')).toBeTruthy();
        expect(one('credentialSchemaBody').hasAttribute('inert')).toBe(false);

        click('credentialSchemaToggle');
        expect(one('credentialSchemaBody').hasAttribute('inert')).toBe(true);

        click('credentialSchemaToggle');
        expect(one('credentialSchemaBody').hasAttribute('inert')).toBe(false);
        expect(control.dirty).toBe(false);
    });

    it('has no button to hide the fields of a field that has none', () => {
        create({ ...BASE, schema: [{ name: 'email', type: 'string' }] });
        expect(one('credentialSchemaToggle')).toBeNull();
    });

    it('asks what the elements of a list are, and opens the fields of the objects', () => {
        create({ ...BASE, schema: [{ name: 'orgs', type: 'string' }] });

        pick(one('credentialSchemaType'), '_type_array');
        expect(written().schema).toEqual([{ name: 'orgs', type: 'array', items: { type: 'string' } }]);

        pick(one('credentialSchemaItemsType'), '_type_object');
        expect(written().schema).toEqual([{ name: 'orgs', type: 'array', items: { type: 'object', children: [] } }]);
        expect(all('credentialSchemaAdd').length).toBe(2);
    });

    describe('where the paths start', () => {
        const create = (config: unknown) => {
            createFields(config);
            fixture.componentRef.setInput('basePathEditable', true);
            fixture.detectChanges();
        };

        it('is not edited unless it is turned on: the paths start where the format says', () => {
            createFields({ ...BASE, format: 'dc+sd-jwt' });
            expect(one('credentialBasePath')).toBeNull();
            expect(written().basePath).toBeUndefined();
        });

        it('shows the one of the format, and does not write it', () => {
            create({ ...BASE, format: 'dc+sd-jwt' });

            expect(one<HTMLInputElement>('credentialBasePath').value).toBe('$');
            expect(one('credentialBasePathCustom')).toBeNull();
            expect(written().basePath).toBeUndefined();
        });

        it('writes another one and warns that it is not the one of the format, and goes back with the button', () => {
            create({ ...BASE, format: 'dc+sd-jwt' });

            type(one<HTMLInputElement>('credentialBasePath'), '$.data.person');
            expect(written().basePath).toBe('$.data.person');
            expect(one('credentialBasePathCustom')).not.toBeNull();

            click('credentialBasePathRestore');
            expect(written().basePath).toBeUndefined();
            expect(one<HTMLInputElement>('credentialBasePath').value).toBe('$');
            expect(one('credentialBasePathCustom')).toBeNull();
        });

        it('does not write one that does not start from the claims, and says so', () => {
            create({ ...BASE, basePath: '$.data' });

            type(one<HTMLInputElement>('credentialBasePath'), 'data');

            expect(one('credentialBasePathInvalid')).not.toBeNull();
            expect(written().basePath).toBe('$.data');
        });
    });
});
