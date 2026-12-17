import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ClaimModel, emptyClaim } from './credential-config.codec';
import { CredentialClaimModalComponent } from './credential-claim-modal.component';
import { CredentialDescription } from './credential-schema-editor.component';
import { SchemaNode } from './credential-schema';

const SCHEMA: SchemaNode[] = [
    { name: 'email', type: 'string' },
    { name: 'age', type: 'number' },
    { name: 'vip', type: 'boolean' },
    { name: 'roles', type: 'role' },
    { name: 'cnf', type: 'object', children: [{ name: 'jwk', type: 'object', children: [{ name: 'crv', type: 'string' }] }] },
    { name: 'orgs', type: 'array', items: { type: 'object', children: [{ name: 'name', type: 'string' }] } },
];
const DESCRIBED: CredentialDescription = { format: 'dc+sd-jwt', basePath: '', schema: SCHEMA };
const UNDESCRIBED: CredentialDescription = { format: '', basePath: '', schema: [] };

const key = (...ref: string[]) => JSON.stringify(ref);
const MANUAL = '*manual*';

describe('CredentialClaimModalComponent', () => {
    let fixture: ComponentFixture<CredentialClaimModalComponent>;
    let component: CredentialClaimModalComponent;
    let saved: ClaimModel[];
    const names = () => component.fields.map((field) => field.name);
    const set = (value: Record<string, unknown>) => component.group?.patchValue(value);

    const open = (description: CredentialDescription, claim?: ClaimModel) => {
        TestBed.configureTestingModule({ imports: [CredentialClaimModalComponent], providers: [provideTranslateService()] });
        fixture = TestBed.createComponent(CredentialClaimModalComponent);
        component = fixture.componentInstance;
        saved = [];
        component.saved.subscribe((made) => saved.push(made));
        fixture.componentRef.setInput('description', description);
        fixture.componentRef.setInput('claim', claim);
        fixture.componentRef.setInput('visible', true);
        fixture.detectChanges();
    };

    describe('with no description of the credential', () => {
        it('asks for the path, the kind of value and the values, as it always did', () => {
            open(UNDESCRIBED);

            expect(component.manual).toBe(true);
            expect(names()).toEqual(['name', 'path', 'valueType', 'allowedText']);
            expect(component.choices).toEqual([]);
        });

        it('cannot be saved until it has a name and a value, and then saves what was written', () => {
            open(UNDESCRIBED);
            expect(component.canSave).toBe(false);

            set({ name: 'level', path: ' $.level ', allowedText: ['gold'] });
            expect(component.canSave).toBe(true);
            component.save();

            expect(saved).toEqual([{ name: 'level', path: '$.level', valueType: 'text', values: ['gold'], ref: [], target: '', rest: {} }]);
        });

        it('asks for numbers when the kind is number, and for true or false when it is boolean', () => {
            open(UNDESCRIBED);

            set({ name: 'age', path: '$.age', valueType: 'number', allowedText: ['18', 'old'] });
            expect(component.canSave).toBe(false);
            set({ allowedText: ['18'] });
            expect(component.canSave).toBe(true);

            set({ valueType: 'boolean', allowedBool: ['true'] });
            expect(names()).toContain('allowedBool');
            expect(names()).not.toContain('allowedText');
            component.save();
            expect(saved[0].valueType).toBe('boolean');
            expect(saved[0].values).toEqual(['true']);
        });

        it('warns of a path that cannot be read, without stopping it from being saved', () => {
            open(UNDESCRIBED);
            set({ name: 'a', path: '$.roles[?(', allowedText: ['x'] });

            expect(component.pathWarning).toBeDefined();
            expect(component.canSave).toBe(true);
            set({ path: '$.roles' });
            expect(component.pathWarning).toBeUndefined();
        });

        it('keeps what the form does not know of the requirement that it edits', () => {
            open(UNDESCRIBED, { ...emptyClaim(), name: 'a', path: '$.a', values: ['x'], rest: { comment: 'kept' } });

            component.save();

            expect(saved[0].rest).toEqual({ comment: 'kept' });
        });
    });

    describe('with a description of the credential', () => {
        it('offers every field that holds a value, however deep, and writing the path by hand', () => {
            open(DESCRIBED);

            expect(component.choices.map((choice) => choice.ref.join('.'))).toEqual(['email', 'age', 'vip', 'roles', 'cnf.jwk.crv', 'orgs.name']);
            // Until a field is chosen there is no path, nor a kind of value to ask the values of
            expect(names()).toEqual(['name', 'field']);
            expect(component.manual).toBe(false);
        });

        it('cannot be saved until a field is chosen', () => {
            open(DESCRIBED);
            set({ name: 'x', allowedText: ['a'] });

            expect(component.canSave).toBe(false);
        });

        it('works out the path of the field that is chosen, names the requirement after it and asks for the values of its kind', () => {
            open(DESCRIBED);

            set({ field: key('cnf', 'jwk', 'crv') });
            expect(component.derivedPath).toBe('$.cnf.jwk.crv');
            expect(component.group?.get('name')?.value).toBe('crv');
            expect(names()).toEqual(['name', 'field', 'derived', 'allowedText']);
            expect(component.group?.get('derived')?.value).toBe('$.cnf.jwk.crv');

            set({ allowedText: ['P-256'] });
            component.save();

            expect(saved).toEqual([{ name: 'crv', path: '$.cnf.jwk.crv', valueType: 'text', values: ['P-256'], ref: ['cnf', 'jwk', 'crv'], target: '', rest: {} }]);
        });

        it('does not rename a requirement that already has a name', () => {
            open(DESCRIBED);
            set({ name: 'mine' });

            set({ field: key('email') });

            expect(component.group?.get('name')?.value).toBe('mine');
        });

        it('takes the kind of value from the field: a number asks for numbers, a boolean for true or false', () => {
            open(DESCRIBED);

            set({ field: key('age'), allowedText: ['18', 'old'] });
            expect(component.canSave).toBe(false);
            set({ allowedText: ['18'] });
            expect(component.canSave).toBe(true);

            set({ field: key('vip') });
            expect(names()).toContain('allowedBool');
            set({ allowedBool: ['true'] });
            component.save();
            expect(saved[0]).toEqual(expect.objectContaining({ valueType: 'boolean', values: ['true'], ref: ['vip'], path: '$.vip' }));
        });

        it('goes through the lists of objects', () => {
            open(DESCRIBED);

            set({ field: key('orgs', 'name'), allowedText: ['one'] });

            expect(component.derivedPath).toBe('$.orgs[*].name');
        });

        it('asks for a target for the roles, and works the path out with it', () => {
            open(DESCRIBED);

            set({ field: key('roles'), allowedText: ['seller'] });
            expect(names()).toContain('target');
            expect(component.derivedPath).toBe('$.roles[*].names[*]');

            set({ target: ' did:web:a ' });
            expect(component.derivedPath).toBe('$.roles[?(@.target=="did:web:a")].names[*]');
            component.save();
            expect(saved[0]).toEqual(expect.objectContaining({ ref: ['roles'], target: 'did:web:a', path: '$.roles[?(@.target=="did:web:a")].names[*]' }));
        });

        it('does not ask for a target for what is not the roles', () => {
            open(DESCRIBED);

            set({ field: key('email') });

            expect(names()).not.toContain('target');
        });

        it('starts the path from the base path of the description', () => {
            open({ ...DESCRIBED, basePath: '$.data' });

            set({ field: key('email') });

            expect(component.derivedPath).toBe('$.data.email');
        });

        it('lets the path be written by hand, which is a path and a kind of value again', () => {
            open(DESCRIBED);

            set({ field: MANUAL });
            expect(component.manual).toBe(true);
            expect(names()).toEqual(['name', 'field', 'path', 'valueType', 'allowedText']);

            set({ name: 'other', path: '$.other', allowedText: ['x'] });
            component.save();
            expect(saved[0]).toEqual({ name: 'other', path: '$.other', valueType: 'text', values: ['x'], ref: [], target: '', rest: {} });
        });
    });

    describe('editing', () => {
        it('starts on the field that the requirement was asked of, with its target and values', () => {
            open(DESCRIBED, { name: 'roles', path: 'old', valueType: 'text', values: ['seller'], ref: ['roles'], target: 'did:web:a', rest: {} });

            expect(component.group?.get('field')?.value).toBe(key('roles'));
            expect(component.group?.get('target')?.value).toBe('did:web:a');
            expect(component.derivedPath).toBe('$.roles[?(@.target=="did:web:a")].names[*]');
            expect(component.missingField).toBe('');
            expect(component.canSave).toBe(true);
        });

        it('starts with the path written when the requirement had one of its own', () => {
            open(DESCRIBED, { ...emptyClaim(), name: 'a', path: '$.anything', values: ['x'] });

            expect(component.manual).toBe(true);
            expect(component.group?.get('path')?.value).toBe('$.anything');
        });

        it('says that the field is not in the description any more, and keeps the path that the requirement had', () => {
            open(DESCRIBED, { name: 'gone', path: '$.gone', valueType: 'text', values: ['x'], ref: ['gone'], target: '', rest: {} });

            expect(component.missingField).toBe('gone');
            expect(component.manual).toBe(true);
            expect(component.group?.get('path')?.value).toBe('$.gone');
            component.save();
            expect(saved[0]).toEqual(expect.objectContaining({ path: '$.gone', ref: [] }));
        });

        it('starts again from what the requirement has each time it is opened', () => {
            open(UNDESCRIBED, { ...emptyClaim(), name: 'a', path: '$.a', values: ['x'] });
            set({ name: 'changed' });

            fixture.componentRef.setInput('visible', false);
            fixture.detectChanges();
            fixture.componentRef.setInput('visible', true);
            fixture.detectChanges();

            expect(component.group?.get('name')?.value).toBe('a');
        });
    });
});
