import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { pathSyntaxError } from 'src/app/shared/credential-validator/credential-validator';
import { emptyClaim } from './credential-config.codec';
import { CredentialConfigFieldsComponent } from './credential-config-fields.component';

/** The dates are in the time zone of the machine, so what is expected of them is worked out with `Date` and not written down. */
const pad = (value: number) => String(value).padStart(2, '0');
const localOf = (iso: string) => {
    const date = new Date(iso);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};
const utcOf = (local: string) => new Date(local).toISOString().replace(/\.\d{3}Z$/, 'Z');

const OPERATOR = {
    credentialsType: 'OperatorCredential',
    validFor: { from: '2023-07-21T17:32:28Z' },
    claims: [{ name: 'roles', path: '$.roles[*].names[*]', allowedValues: ['OPERATOR'] }],
};

describe('CredentialConfigFieldsComponent', () => {
    let fixture: ComponentFixture<CredentialConfigFieldsComponent>;
    let component: CredentialConfigFieldsComponent;
    let control: FormControl<string | null>;

    const create = (text: string, readonly = false) => {
        TestBed.configureTestingModule({ imports: [CredentialConfigFieldsComponent],
            providers: [provideTranslateService()]
        });
        fixture = TestBed.createComponent(CredentialConfigFieldsComponent);
        component = fixture.componentInstance;
        control = new FormControl<string | null>(text);
        fixture.componentRef.setInput('control', control);
        fixture.componentRef.setInput('readonly', readonly);
        fixture.detectChanges();
    };
    /** The component is checked as a child of its form would be (ngDoCheck, then its OnPush view): the fixture alone does not re-check an OnPush root without Zone.js. */
    const refresh = () => fixture.componentRef.changeDetectorRef.detectChanges();
    const written = () => JSON.parse(control.value ?? 'null');
    const text = (value: unknown) => JSON.stringify(value, null, 2);

    it('starts empty, in the fields, when the configuration is empty, and writes nothing until something is edited', () => {
        create('');

        expect(component.view).toBe('form');
        expect(component.claims).toEqual([]);
        expect(component.topGroup.value).toEqual({ credentialsType: '', format: '', validFrom: '', validTo: '' });
        expect(control.value).toBe('');
        expect(control.dirty).toBe(false);
    });

    it('shows a configuration as fields: the type, how long it is valid and a row for each requirement', () => {
        create(text(OPERATOR));

        expect(component.topGroup.value).toEqual({ credentialsType: 'OperatorCredential', format: '', validFrom: localOf('2023-07-21T17:32:28Z'), validTo: '' });
        expect(component.claims).toEqual([
            { name: 'roles', path: '$.roles[*].names[*]', valueType: 'text', values: ['OPERATOR'], ref: [], target: '', rest: {} },
        ]);
        expect(control.dirty).toBe(false);
    });

    it('writes to the control, as JSON, what is edited in the fields', () => {
        create(text(OPERATOR));

        component.topGroup.patchValue({ credentialsType: 'CustomerCredential', validTo: '2024-01-01T00:00' });

        expect(written()).toEqual({
            credentialsType: 'CustomerCredential',
            validFor: { from: '2023-07-21T17:32:28Z', to: utcOf('2024-01-01T00:00') },
            claims: OPERATOR.claims,
        });
        expect(control.dirty).toBe(true);
    });

    it('keeps the date that was not edited as the configuration had it, and writes the one that was edited in UTC', () => {
        const original = '2023-07-21T17:32:28.123+02:00';
        create(text({ credentialsType: 'T', validFor: { from: original, to: '2024-01-01T00:00:00Z' } }));

        component.topGroup.patchValue({ credentialsType: 'Other' });
        expect(written()['validFor']).toEqual({ from: original, to: '2024-01-01T00:00:00Z' });

        component.topGroup.patchValue({ validTo: '2025-03-01T10:15' });
        expect(written()['validFor']).toEqual({ from: original, to: utcOf('2025-03-01T10:15') });
    });

    it('opens the modal for a new requirement, and writes the one that is saved', () => {
        create(text(OPERATOR));

        component.addClaim();
        expect(component.claimModalOpen).toBe(true);
        expect(component.editingClaim).toBeUndefined();
        component.onClaimSaved({ ...emptyClaim(), name: 'level', path: '$.level', values: ['gold'] });

        expect(component.claimModalOpen).toBe(false);
        expect(written()['claims'][1]).toEqual({ name: 'level', path: '$.level', allowedValues: ['gold'] });
        expect(control.dirty).toBe(true);
    });

    it('opens the modal with the requirement that is edited, and puts what is saved in its place', () => {
        create(text(OPERATOR));

        component.editClaim(0);
        expect(component.claimModalOpen).toBe(true);
        expect(component.editingClaim?.name).toBe('roles');
        component.onClaimSaved({ ...component.claims[0], values: ['OPERATOR', 'ADMIN'] });

        expect(written()['claims']).toEqual([{ name: 'roles', path: '$.roles[*].names[*]', allowedValues: ['OPERATOR', 'ADMIN'] }]);
    });

    it('removes a requirement', () => {
        create(text({ credentialsType: 'T', claims: [{ name: 'a', allowedValues: ['x'] }, { name: 'b', allowedValues: ['y'] }] }));

        component.removeClaim(0);

        expect(written()['claims']).toEqual([{ name: 'b', allowedValues: ['y'] }]);
    });

    it('writes numbers as numbers and booleans as booleans, by the kind of value of the requirement', () => {
        create(text({ credentialsType: 'T' }));

        component.onClaimSaved({ ...emptyClaim(), name: 'age', path: '$.age', valueType: 'number', values: ['18', '21.5'] });
        expect(written()['claims'][0].allowedValues).toEqual([18, 21.5]);

        component.addClaim();
        component.onClaimSaved({ ...emptyClaim(), name: 'vip', path: '$.vip', valueType: 'boolean', values: ['true'] });
        expect(written()['claims'][1].allowedValues).toEqual([true]);
    });

    it('is invalid while a requirement has no name or no allowed value, and valid once it has them', () => {
        create(text({ credentialsType: 'T', claims: [{ name: '', allowedValues: [] }] }));
        expect(control.errors).toEqual({ claimsInvalid: true });
        expect(fixture.nativeElement.querySelector('[data-cy="credentialClaimProblems"]')).not.toBeNull();

        component.editClaim(0);
        component.onClaimSaved({ ...component.claims[0], name: 'roles' });
        expect(control.errors).toEqual({ claimsInvalid: true });

        component.editClaim(0);
        component.onClaimSaved({ ...component.claims[0], values: ['OPERATOR'] });
        expect(control.errors).toBeNull();
    });

    it('is invalid when the values of a number requirement are not numbers', () => {
        create(text({ credentialsType: 'T' }));

        component.onClaimSaved({ ...emptyClaim(), name: 'age', path: '$.age', valueType: 'number', values: ['18', 'old'] });

        expect(control.errors).toEqual({ claimsInvalid: true });
        component.editClaim(0);
        component.onClaimSaved({ ...component.claims[0], values: ['18'] });
        expect(control.errors).toBeNull();
    });

    it('draws a row for each requirement, with its name, its kind, its path and its first values', () => {
        create(text({ credentialsType: 'T', claims: [{ name: 'level', path: '$.level', allowedValues: ['a', 'b', 'c', 'd', 'e'] }] }));
        const host = fixture.nativeElement as HTMLElement;
        const text_ = (cy: string) => host.querySelector(`[data-cy="${cy}"]`)?.textContent?.trim();

        expect(host.querySelectorAll('[data-cy="credentialClaimRow"]').length).toBe(1);
        expect(text_('credentialClaimSummaryName')).toBe('level');
        expect(text_('credentialClaimSummaryType')).toContain('_claim_type_text');
        expect(text_('credentialClaimSummaryPath')).toBe('$.level');
        expect(text_('credentialClaimSummaryValues')).toContain('+2');
    });

    it('opens the modal from the row and from the button', () => {
        create(text(OPERATOR));
        const host = fixture.nativeElement as HTMLElement;

        (host.querySelector('[data-cy="credentialClaimEdit"]') as HTMLElement).click();
        expect(component.claimModalOpen).toBe(true);
        expect(component.editingIndex).toBe(0);

        component.claimModalOpen = false;
        (host.querySelector('[data-cy="credentialClaimAdd"]') as HTMLElement).click();
        expect(component.editingIndex).toBeNull();
        expect(component.claimModalOpen).toBe(true);
    });

    describe('a requirement chosen on the description', () => {
        const DESCRIBED = {
            credentialsType: 'T',
            format: 'dc+sd-jwt',
            schema: [{ name: 'email', type: 'string' }, { name: 'roles', type: 'role' }],
            claims: [{ name: 'roles', ref: ['roles'], target: 'did:web:a', allowedValues: ['seller'], path: '$.roles[?(@.target=="did:web:a")].names[*]' }],
        };

        it('shows the path worked out from the description', () => {
            create(text(DESCRIBED));

            expect(component.pathOfClaim(component.claims[0])).toBe('$.roles[?(@.target=="did:web:a")].names[*]');
            expect(component.problemsOf(component.claims[0])).toEqual([]);
            expect(control.errors).toBeNull();
        });

        it('is broken, and makes the configuration invalid, when its field is taken out of the description', () => {
            create(text(DESCRIBED));
            const host = fixture.nativeElement as HTMLElement;

            component.onDescriptionEdit({ format: 'dc+sd-jwt', basePath: '', schema: [{ name: 'email', type: 'string' }] });
            refresh();

            expect(component.problemsOf(component.claims[0])).toEqual(['broken']);
            expect(control.errors).toEqual({ claimsInvalid: true });
            expect(host.querySelector('[data-cy="credentialClaimBroken"]')).not.toBeNull();
            // The path it had is not lost
            expect(written()['claims'][0].path).toBe('$.roles[?(@.target=="did:web:a")].names[*]');
        });

        it('follows the base path of the description', () => {
            create(text(DESCRIBED));

            component.onDescriptionEdit({ format: 'dc+sd-jwt', basePath: '$.data', schema: DESCRIBED.schema as never });

            expect(written()['claims'][0].path).toBe('$.data.roles[?(@.target=="did:web:a")].names[*]');
        });
    });

    describe('the warning about a path written by hand', () => {
        const BAD = '$.roles[?(';
        const badge = () => (fixture.nativeElement as HTMLElement).querySelector('[data-cy="credentialClaimPathWarningBadge"]');

        it('is in the row for a path that cannot be read, without making the configuration invalid', () => {
            expect(pathSyntaxError(BAD)).toBeDefined();
            create(text({ credentialsType: 'T', claims: [{ name: 'a', path: BAD, allowedValues: ['x'] }] }));

            expect(badge()).not.toBeNull();
            expect(control.errors).toBeNull();
        });

        it('is not there for a path that can be read, for an empty one, nor for one worked out', () => {
            create(text({ credentialsType: 'T', claims: [{ name: 'a', path: '$.a', allowedValues: ['x'] }, { name: 'b', allowedValues: ['y'] }] }));

            expect(badge()).toBeNull();
        });
    });

    describe('what is asked first, and how long it is valid', () => {
        it('asks the type and the format side by side, and how long it is valid with the requirements', () => {
            create(text(OPERATOR));
            const host = fixture.nativeElement as HTMLElement;
            const requirements = host.querySelector('[data-cy="credentialClaims"]') as HTMLElement;

            expect(host.querySelector('[data-cy="credentialConfigType"]')).not.toBeNull();
            expect(host.querySelector('[data-cy="credentialFormat"]')).not.toBeNull();
            expect(requirements.contains(host.querySelector('[data-cy="credentialConfigType"]'))).toBe(false);
            expect(requirements.contains(host.querySelector('[data-cy="credentialFormat"]'))).toBe(false);
            expect(requirements.querySelector('[data-cy="credentialConfigValidFrom"]')).not.toBeNull();
            expect(requirements.querySelector('[data-cy="credentialConfigValidTo"]')).not.toBeNull();
        });

        it('writes the format that is chosen, and the names that it reserves are checked with it', () => {
            create(text({ credentialsType: 'T', schema: [{ name: 'iss', type: 'string' }] }));
            expect(control.errors).toBeNull();

            component.topGroup.patchValue({ format: 'dc+sd-jwt' });

            expect(written().format).toBe('dc+sd-jwt');
            expect(control.errors).toEqual({ schemaInvalid: true });
            component.topGroup.patchValue({ format: '' });
            expect(written().format).toBeUndefined();
            expect(control.errors).toBeNull();
        });

        it('does not draw the type and the format when the one that holds it does, with its own fields and group', () => {
            TestBed.configureTestingModule({ imports: [CredentialConfigFieldsComponent], providers: [provideTranslateService()] });
            fixture = TestBed.createComponent(CredentialConfigFieldsComponent);
            component = fixture.componentInstance;
            control = new FormControl<string | null>(text(OPERATOR));
            fixture.componentRef.setInput('control', control);
            fixture.componentRef.setInput('identityOutside', true);
            fixture.detectChanges();
            const host = fixture.nativeElement as HTMLElement;

            expect(host.querySelector('[data-cy="credentialConfigType"]')).toBeNull();
            expect(host.querySelector('[data-cy="credentialFormat"]')).toBeNull();
            expect(component.typeFields.map((field) => field.name)).toEqual(['credentialsType', 'format']);
            // What is edited in its group is written all the same
            component.topGroup.patchValue({ credentialsType: 'Other' });
            expect(written().credentialsType).toBe('Other');
        });
    });

    describe('where the way to edit it is chosen', () => {
        it('is in the block of the requirements, and not above the credential', () => {
            create(text(OPERATOR));
            const host = fixture.nativeElement as HTMLElement;
            const toggle = host.querySelector('[data-cy="credentialConfigView"]');

            expect(toggle).not.toBeNull();
            expect(host.querySelector('[data-cy="credentialClaims"]')?.contains(toggle)).toBe(true);
            expect(host.querySelector('[data-cy="credentialBlockCredential"]')?.contains(toggle)).toBe(false);
        });

        it('only changes the requirements: the type, the format and the description stay when the JSON is shown', () => {
            create(text(OPERATOR));
            const host = fixture.nativeElement as HTMLElement;

            component.setView('json');
            fixture.detectChanges();

            expect(host.querySelector('[data-cy="credentialBlockCredential"]')).not.toBeNull();
            expect(host.querySelector('[data-cy="credentialConfigType"]')).not.toBeNull();
            expect(host.querySelector('[data-cy="credentialClaimAdd"]')).toBeNull();
            expect(host.querySelector('[data-cy="credentialClaims"] [data-cy="credentialConfigView"]')).not.toBeNull();
        });

        it('has a JSON that makes sense from the start, with no requirements, and follows the type that is written above', () => {
            create('');
            expect(JSON.parse(component.jsonGroup.value.json)).toEqual({ credentialsType: '', claims: [] });

            component.topGroup.patchValue({ credentialsType: 'MyCredential' });
            expect(JSON.parse(component.jsonGroup.value.json)).toEqual({ credentialsType: 'MyCredential', claims: [] });
        });

        it('shows in the fields what the JSON says', () => {
            create(text(OPERATOR));
            component.setView('json');
            component.jsonGroup.patchValue({ json: text({ ...OPERATOR, credentialsType: 'Other' }) });
            expect(component.topGroup.value.credentialsType).toBe('Other');
        });
    });

    it('asks for the type of credential, as the proxy does', () => {
        create('');
        component.topGroup.patchValue({ credentialsType: 'T' });
        expect(control.errors).toBeNull();

        component.topGroup.patchValue({ credentialsType: '   ' });
        expect(control.errors).toEqual({ missingType: true });
    });

    it('follows what is written to the control from outside: a template copied in, a configuration read', () => {
        create(text(OPERATOR));

        control.setValue(text({ credentialsType: 'Copied', claims: [{ name: 'a', allowedValues: [1] }, { name: 'b', allowedValues: [true] }] }));
        refresh();

        expect(component.topGroup.value.credentialsType).toBe('Copied');
        expect(component.claims.map((claim) => claim.valueType)).toEqual(['number', 'boolean']);
    });

    it('follows a value patched without an event, as a form that loads its data does', () => {
        create('');

        control.patchValue(text(OPERATOR), { emitEvent: false });
        refresh();

        expect(component.topGroup.value.credentialsType).toBe('OperatorCredential');
        expect(component.claims.length).toBe(1);
    });

    it('keeps what it does not know and says so, and writes it back when something is edited', () => {
        const config = {
            credentialsType: 'T', note: 'mine', validFor: { unit: 'days' },
            claims: [{ name: 'n', allowedValues: ['v'], comment: 'kept' }],
        };
        create(text(config));
        expect(component.keptFields).toBe(3);

        component.topGroup.patchValue({ credentialsType: 'Other' });

        expect(written()).toEqual({ ...config, credentialsType: 'Other' });
    });

    it('leaves in the JSON a configuration that the fields cannot show, and says why', () => {
        const mixed = text({ credentialsType: 'T', claims: [{ name: 'a', allowedValues: ['x', 1] }] });

        create(mixed);

        expect(component.cannotShow).toBe('valuesShape');
        expect(component.view).toBe('json');
        expect(control.value).toBe(mixed);
        component.setView('form');
        expect(component.view).toBe('json');
    });

    it('writes to the control what is edited in the JSON, and shows it in the fields when they can', () => {
        create(text({ credentialsType: 'T' }));
        component.setView('json');
        expect(component.view).toBe('json');

        component.jsonGroup.patchValue({ json: text(OPERATOR) });
        expect(control.value).toBe(text(OPERATOR));
        expect(control.dirty).toBe(true);

        component.setView('form');
        expect(component.view).toBe('form');
        expect(component.topGroup.value.credentialsType).toBe('OperatorCredential');
        expect(component.claims.length).toBe(1);
    });

    it('cannot go back to the fields from a JSON that does not parse, and says why', () => {
        create(text({ credentialsType: 'T' }));
        component.setView('json');

        component.jsonGroup.patchValue({ json: '{"credentialsType": ' });

        expect(component.cannotShow).toBe('invalidJson');
        expect(control.errors).toEqual({ invalidJson: true });
        component.setView('form');
        expect(component.view).toBe('json');
    });

    it('opens the check of a credential with the configuration as it is now', () => {
        create(text(OPERATOR));
        expect(component.checking).toBe(false);

        component.openCheck();

        expect(component.checking).toBe(true);
        expect(component.checkConfig).toEqual(OPERATOR);
    });

    it('opens the check with no configuration when what is there is not JSON, and with the latest edit when it was edited', () => {
        create('');
        component.openCheck();
        expect(component.checkConfig).toBeUndefined();

        component.topGroup.patchValue({ credentialsType: 'Edited' });
        component.openCheck();
        expect((component.checkConfig as {
            credentialsType: string;
        }).credentialsType).toBe('Edited');
    });

    it('shows only the JSON, with no way to change it, when it is read only', () => {
        create(text(OPERATOR), true);

        expect(component.showForm).toBe(false);
        expect(component.jsonFields[0].readonly).toBe(true);
    });

    it('stops asking about its requirements once it is gone, so that it does not hold the control invalid', () => {
        create(text({ credentialsType: 'T', claims: [{ name: '', allowedValues: [] }] }));
        expect(control.errors).toEqual({ claimsInvalid: true });

        fixture.destroy();

        expect(control.errors).toBeNull();
    });
});
