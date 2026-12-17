import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { CredentialCheckModalComponent } from './credential-check-modal.component';

const CONFIG = {
    credentialsType: 'OperatorCredential',
    claims: [{ name: 'roles', path: '$.roles[?(@.target=="did:web:provider")].names[*]', allowedValues: ['OPERATOR'] }],
};
const credential = (names: string[], types = ['VerifiableCredential', 'OperatorCredential']) => JSON.stringify({ type: types, credentialSubject: { id: 'did:web:x', roles: [{ target: 'did:web:provider', names }] } });

const base64url = (value: unknown) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (payload: unknown) => `${base64url({ alg: 'RS256', typ: 'JWT' })}.${base64url(payload)}.the-signature`;

/** The access token that the verifier gives to a user who logs in with a credential: the credential is the verifiableCredential of its payload. */
const sessionToken = (names: string[]) => jwt({
    sub: 'did:web:provider.example',
    verifiableCredential: {
        type: ['LegalPersonCredential'],
        credentialSubject: {
            email: 'employee@provider.example',
            cnf: { jwk: { kty: 'EC', x: 'the-x-value' } },
            roles: [{ names, target: 'did:web:provider.example' }],
        },
    },
});
const LEGAL_CONFIG = {
    credentialsType: 'LegalPersonCredential',
    claims: [{ name: 'roles', path: '$.roles[?(@.target=="did:web:provider.example")].names[*]', allowedValues: ['OPERATOR'] }],
};

describe('CredentialCheckModalComponent', () => {
    let fixture: ComponentFixture<CredentialCheckModalComponent>;
    let component: CredentialCheckModalComponent;

    /** The token of the session, which the tests can change between openings of the modal. */
    let session: {
        token?: string;
    };

    const create = (config: unknown = CONFIG, visible = false) => {
        TestBed.configureTestingModule({
            imports: [CredentialCheckModalComponent],
            providers: [provideTranslateService(), { provide: LocalStorageService, useValue: { getValidLoginInfo: () => (session.token ? { token: session.token } : null) } }],
        });
        fixture = TestBed.createComponent(CredentialCheckModalComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('config', config);
        fixture.componentRef.setInput('visible', visible);
        fixture.detectChanges();
    };
    const paste = (text: string) => component.form.controls['credential'].setValue(text);
    /** The modal draws in the overlay of the page, outside the fixture. */
    const drawn = (dataCy: string) => document.querySelector(`[data-cy="${dataCy}"]`);

    beforeEach(() => (session = {}));

    afterEach(() => fixture?.destroy());

    it('waits for a credential: nothing is judged and nothing is said until one is pasted', () => {
        create();

        expect(component.read).toEqual({ ok: false, reason: 'empty' });
        expect(component.result).toBeUndefined();
    });

    it('says that a credential passes, as it is pasted', () => {
        create();

        paste(credential(['OPERATOR']));

        expect(component.result?.passed).toBe(true);
    });

    it('says that a credential does not pass, and which values of which claim are not allowed', () => {
        create();

        paste(credential(['OPERATOR', 'ROOT']));

        expect(component.result?.passed).toBe(false);
        const claim = component.result!.claims[0];
        expect(claim.status).toBe('fail');
        expect(component.showAll(claim.rejected)).toBe('"ROOT"');
        expect(component.showAll(claim.allowed)).toBe('"OPERATOR"');
    });

    it('says that the type does not match, with the types of the credential and the one of the configuration', () => {
        create();

        paste(credential(['OPERATOR'], ['VerifiableCredential', 'CustomerCredential']));

        expect(component.result?.problem).toBe('typeMissing');
        expect(component.credentialTypes).toBe('VerifiableCredential, CustomerCredential');
        expect(component.configType).toBe('OperatorCredential');
    });

    it('says why what was pasted cannot be read, apart from not passing', () => {
        create();

        paste('{nope');
        expect(component.read).toEqual({ ok: false, reason: 'invalidJson' });
        expect(component.result).toBeUndefined();

        paste('{"hello": "world"}');
        expect(component.read).toEqual({ ok: false, reason: 'notCredential' });
    });

    it('says that the configuration is not ready when it is not JSON yet, or has no type', () => {
        // `undefined` would take the default of `create`
        create(null);
        paste(credential(['OPERATOR']));
        expect(component.result?.problem).toBe('configInvalid');

        fixture.componentRef.setInput('config', { claims: [] });
        fixture.detectChanges();
        expect(component.result?.problem).toBe('configInvalid');
    });

    it('judges again by the new configuration when it changes while the credential is the same', () => {
        create();
        paste(credential(['OPERATOR', 'ROOT']));
        expect(component.result?.passed).toBe(false);

        fixture.componentRef.setInput('config', { ...CONFIG, claims: [{ ...CONFIG.claims[0], allowedValues: ['OPERATOR', 'ROOT'] }] });
        fixture.detectChanges();

        expect(component.result?.passed).toBe(true);
    });

    it('shows a value as JSON, and nothing for a value that is not there', () => {
        create();

        expect(component.show('a')).toBe('"a"');
        expect(component.show(5)).toBe('5');
        expect(component.show({ a: [1] })).toBe('{"a":[1]}');
        expect(component.show(undefined)).toBe('');
        expect(component.showAll(undefined)).toBe('');
        expect(component.showAll(['a', 1])).toBe('"a", 1');
    });

    it('draws the result when it is open: the verdict, the types and the claim that fails', () => {
        create(CONFIG, true);

        paste(credential(['OPERATOR', 'ROOT']));
        fixture.detectChanges();

        expect(drawn('credentialCheckFailed')).not.toBeNull();
        expect(drawn('credentialCheckPassed')).toBeNull();
        expect(drawn('credentialCheckTypes')?.children.length).toBe(2);
        expect(document.querySelectorAll('[data-cy="credentialCheckClaim-fail"]').length).toBe(1);
    });

    it('draws that it passes, and no claim that fails, for a credential that passes', () => {
        create(CONFIG, true);

        paste(credential(['OPERATOR']));
        fixture.detectChanges();

        expect(drawn('credentialCheckPassed')).not.toBeNull();
        expect(drawn('credentialCheckFailed')).toBeNull();
        expect(document.querySelectorAll('[data-cy="credentialCheckClaim-fail"]').length).toBe(0);
        expect(document.querySelectorAll('[data-cy="credentialCheckClaim-pass"]').length).toBe(1);
    });

    it('draws that the type does not match, and no claims, since the configuration does not apply', () => {
        create(CONFIG, true);

        paste(credential(['OPERATOR'], ['VerifiableCredential', 'CustomerCredential']));
        fixture.detectChanges();

        expect(drawn('credentialCheckTypeMissing')).not.toBeNull();
        expect(drawn('credentialCheckClaims')).toBeNull();
    });

    it('draws why a credential cannot be read, and says nothing while it is empty', () => {
        create(CONFIG, true);
        expect(drawn('credentialCheckUnreadable')).toBeNull();

        paste('{nope');
        fixture.detectChanges();

        expect(drawn('credentialCheckUnreadable')).not.toBeNull();
    });

    it('explains, for a JWT of the verifier with several roles, that every value found has to be allowed', () => {
        const base64url = (value: unknown) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const token = `${base64url({ alg: 'RS256', typ: 'JWT' })}.${base64url({
            sub: 'did:web:provider.example',
            verifiableCredential: {
                type: ['LegalPersonCredential'],
                credentialSubject: { roles: [{ target: 'did:web:provider.example', names: ['seller', 'OPERATOR', 'admin'] }] },
            },
        })}.signature`;
        create({
            credentialsType: 'LegalPersonCredential',
            claims: [{ name: 'roles', path: '$.roles[?(@.target=="did:web:provider.example")].names[*]', allowedValues: ['OPERATOR'] }],
        }, true);

        paste(token);
        fixture.detectChanges();

        expect(drawn('credentialCheckFailed')).not.toBeNull();
        expect(document.querySelectorAll('[data-cy="credentialCheckClaim-fail"]').length).toBe(1);
        expect(drawn('credentialCheckListNote')).not.toBeNull();
        expect(component.showAll(component.result!.claims[0].rejected)).toBe('"seller", "admin"');
    });

    it('does not add that explanation when what failed is a single value', () => {
        create({ credentialsType: 'T', claims: [{ name: 'age', path: '$.age', allowedValues: [18] }] }, true);

        paste(JSON.stringify({ type: ['T'], credentialSubject: { age: 17 } }));
        fixture.detectChanges();

        expect(document.querySelectorAll('[data-cy="credentialCheckClaim-fail"]').length).toBe(1);
        expect(drawn('credentialCheckListNote')).toBeNull();
    });

    it('shows each value that a claim found on its own, and marks the ones that are not allowed', () => {
        create(CONFIG, true);

        paste(credential(['OPERATOR', 'ROOT', 'ADMIN']));
        fixture.detectChanges();

        const found = drawn('credentialCheckFound')!;
        const values = Array.from(found.querySelectorAll('[data-cy="credentialCheckValue"]'));
        // Texts without quotes: the label already sets each one apart
        expect(values.map((value) => value.textContent?.trim())).toEqual(['OPERATOR', 'ROOT', 'ADMIN']);
        expect(Array.from(drawn('credentialCheckAllowed')!.querySelectorAll('[data-cy="credentialCheckAllowedValue"]')).map((value) => value.textContent?.trim())).toEqual(['OPERATOR']);
        expect(values.map((value) => value.getAttribute('data-rejected'))).toEqual(['false', 'true', 'true']);
        // What matches is green and what does not is red
        expect(values[0].classList.contains('bg-success-soft')).toBe(true);
        expect(values[0].classList.contains('bg-danger-soft')).toBe(false);
        expect(values[1].classList.contains('bg-danger-soft')).toBe(true);
        expect(values[1].classList.contains('bg-success-soft')).toBe(false);
        expect(drawn('credentialCheckAllowed')?.querySelectorAll('span').length).toBe(1);
    });

    it('shows a single value that a claim found as one value, and says none when nothing is allowed', () => {
        create({ credentialsType: 'T', claims: [{ name: 'age', path: '$.age', allowedValues: [] }] }, true);

        paste(JSON.stringify({ type: ['T'], credentialSubject: { age: 17 } }));
        fixture.detectChanges();

        expect(drawn('credentialCheckFound')?.querySelectorAll('[data-cy="credentialCheckValue"]').length).toBe(1);
        expect(drawn('credentialCheckFound')?.textContent?.trim()).toBe('17');
        expect(drawn('credentialCheckAllowedNone')?.textContent).toContain('CREDENTIAL_CHECK._none');
    });

    it('writes a value in its label as a text without quotes, and anything else as JSON, so that 18 and "18" can be told apart', () => {
        create();

        expect(component.display('OPERATOR')).toBe('OPERATOR');
        expect(component.display('')).toBe('""');
        expect(component.display(18)).toBe('18');
        expect(component.display('18')).toBe('18');
        expect(component.display(true)).toBe('true');
        expect(component.display(null)).toBe('null');
        expect(component.display({ id: 'x' })).toBe('{"id":"x"}');
        expect(component.display(undefined)).toBe('');
    });

    it('keeps the quotes in the sentence that says what was rejected, where the values run together', () => {
        create();

        expect(component.showAll(['seller', 'admin'])).toBe('"seller", "admin"');
    });

    it('marks a claim that found nothing, or that the credential does not have, as a warning: it passes, but nothing was checked', () => {
        create();

        expect(component.claimBadge).toEqual({ pass: 'success', noMatch: 'warning', skipped: 'warning', fail: 'danger', badPath: 'danger' });
    });

    it('draws the values of a claim that passes all in green', () => {
        create(CONFIG, true);

        paste(credential(['OPERATOR']));
        fixture.detectChanges();

        const values = Array.from(drawn('credentialCheckFound')!.querySelectorAll('[data-cy="credentialCheckValue"]'));
        expect(values.length).toBe(1);
        expect(values.every((value) => value.classList.contains('bg-success-soft'))).toBe(true);
    });

    describe('using the credential of the session', () => {
        const open = (token?: string) => {
            session.token = token;
            create(LEGAL_CONFIG, true);
            fixture.detectChanges();
        };
        const choose = (source: 'Paste' | 'Mine') => {
            (drawn(`credentialCheckSource${source}`) as HTMLButtonElement).click();
            fixture.detectChanges();
        };
        const pressed = (source: 'Paste' | 'Mine') => drawn(`credentialCheckSource${source}`)?.getAttribute('aria-pressed');

        it('offers the choice, with the pasted credential first, when the session was started with a credential', () => {
            open(sessionToken(['OPERATOR']));

            expect(component.session.ok).toBe(true);
            expect(drawn('credentialCheckSource')).not.toBeNull();
            expect(pressed('Paste')).toBe('true');
            expect(pressed('Mine')).toBe('false');
            expect(drawn('credentialCheckMineUnavailable')).toBeNull();
            expect(drawn('credentialCheckInput')).not.toBeNull();
        });

        it('does not offer the choice, and says why, when nobody is logged in: only a credential can be pasted', () => {
            open(undefined);

            expect(drawn('credentialCheckSource')).toBeNull();
            expect(drawn('credentialCheckMineUnavailable')?.textContent).toContain('CREDENTIAL_CHECK._mine_unavailable_noSession');
            expect(drawn('credentialCheckInput')).not.toBeNull();
        });

        it('does not offer the choice, and says why, when the session was not started with a credential', () => {
            open(jwt({ sub: 'user-id', preferred_username: 'ana', realm_access: { roles: ['seller'] } }));

            expect(drawn('credentialCheckSource')).toBeNull();
            expect(drawn('credentialCheckMineUnavailable')?.textContent).toContain('CREDENTIAL_CHECK._mine_unavailable_noCredentialInToken');
        });

        it('checks it when it is chosen, and says whether it passes and why', () => {
            open(sessionToken(['seller', 'OPERATOR']));

            choose('Mine');

            expect(component.usingSession).toBe(true);
            expect(pressed('Mine')).toBe('true');
            expect(pressed('Paste')).toBe('false');
            expect(component.result?.passed).toBe(false);
            expect(drawn('credentialCheckFailed')).not.toBeNull();
            expect(component.showAll(component.result!.claims[0].rejected)).toBe('"seller"');
        });

        it('does not show it, nor put it in the text area, nor draw anything of it but what the configuration looks at', () => {
            open(sessionToken(['seller', 'OPERATOR']));

            choose('Mine');

            expect(drawn('credentialCheckInput')).toBeNull();
            expect(drawn('credentialCheckUsingMine')).not.toBeNull();
            expect(component.form.controls['credential'].value).toBe('');
            const drawnText = document.body.textContent ?? '';
            for (const secret of ['employee@provider.example', 'the-x-value', 'the-signature']) {
                expect(drawnText, secret).not.toContain(secret);
            }
            // What the claim looks at is shown: it is what the configuration judges
            expect(drawn('credentialCheckFound')?.textContent).toContain('OPERATOR');
        });

        it('does not keep the token, only what is needed to judge the credential', () => {
            open(sessionToken(['OPERATOR']));
            choose('Mine');

            const kept = JSON.stringify([component.session, component.read, component.result]);

            expect(kept).not.toContain('the-signature');
            expect(kept).not.toContain('eyJ');
        });

        it('goes back to pasting with the same toggle, as many times as wanted, and the text pasted is still there', () => {
            open(sessionToken(['OPERATOR']));
            paste(credential(['OPERATOR'], ['VerifiableCredential', 'LegalPersonCredential']));
            choose('Mine');
            expect(drawn('credentialCheckInput')).toBeNull();

            choose('Paste');

            expect(component.usingSession).toBe(false);
            expect(pressed('Paste')).toBe('true');
            expect(drawn('credentialCheckInput')).not.toBeNull();
            expect(drawn('credentialCheckUsingMine')).toBeNull();
            expect(component.form.controls['credential'].value).toContain('LegalPersonCredential');
            expect(component.read.ok).toBe(true);

            choose('Mine');
            expect(component.usingSession).toBe(true);
            choose('Paste');
            expect(component.usingSession).toBe(false);
        });

        it('asks nothing of the session when the choice is asked for without one', () => {
            open(undefined);

            component.setSource('mine');

            expect(component.usingSession).toBe(false);
        });

        it('lets go of it when the modal closes, and reads the session again when it opens, since its token is renewed', () => {
            open(sessionToken(['OPERATOR']));
            choose('Mine');
            expect(component.result?.passed).toBe(true);

            fixture.componentRef.setInput('visible', false);
            fixture.detectChanges();
            expect(component.usingSession).toBe(false);
            expect(component.session.ok).toBe(false);
            expect(component.result).toBeUndefined();

            session.token = sessionToken(['OPERATOR', 'ROOT']);
            fixture.componentRef.setInput('visible', true);
            fixture.detectChanges();
            expect(component.usingSession).toBe(false);
            expect(component.session.ok).toBe(true);
            choose('Mine');
            expect(component.result?.passed).toBe(false);
        });
    });

    it('closes when it is asked to', () => {
        create(CONFIG, true);
        let closed = 0;
        component.closed.subscribe(() => closed++);

        (drawn('credentialCheckClose') as HTMLElement | null)?.click();

        expect(closed).toBe(1);
    });
});
