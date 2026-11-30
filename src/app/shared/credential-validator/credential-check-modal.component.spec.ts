import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { CredentialCheckModalComponent } from './credential-check-modal.component';

const CONFIG = {
  credentialsType: 'OperatorCredential',
  claims: [{ name: 'roles', path: '$.roles[?(@.target=="did:web:provider")].names[*]', allowedValues: ['OPERATOR'] }],
};
const credential = (names: string[], types = ['VerifiableCredential', 'OperatorCredential']) =>
  JSON.stringify({ type: types, credentialSubject: { id: 'did:web:x', roles: [{ target: 'did:web:provider', names }] } });

describe('CredentialCheckModalComponent', () => {
  let fixture: ComponentFixture<CredentialCheckModalComponent>;
  let component: CredentialCheckModalComponent;

  const create = (config: unknown = CONFIG, visible = false) => {
    TestBed.configureTestingModule({ imports: [CredentialCheckModalComponent, TranslateModule.forRoot()] });
    fixture = TestBed.createComponent(CredentialCheckModalComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('config', config);
    fixture.componentRef.setInput('visible', visible);
    fixture.detectChanges();
  };
  const paste = (text: string) => component.form.controls['credential'].setValue(text);
  /** The modal draws in the overlay of the page, outside the fixture. */
  const drawn = (dataCy: string) => document.querySelector(`[data-cy="${dataCy}"]`);

  afterEach(() => fixture?.destroy());

  it('waits for a credential: nothing is judged and nothing is said until one is pasted', () => {
    create();

    expect(component.read).toEqual({ ok: false, reason: 'empty' });
    expect(component.result).toBeUndefined();
  });

  it('says that a credential passes, as it is pasted', () => {
    create();

    paste(credential(['OPERATOR']));

    expect(component.result?.passed).toBeTrue();
  });

  it('says that a credential does not pass, and which values of which claim are not allowed', () => {
    create();

    paste(credential(['OPERATOR', 'ROOT']));

    expect(component.result?.passed).toBeFalse();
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
    expect(component.result?.passed).toBeFalse();

    fixture.componentRef.setInput('config', { ...CONFIG, claims: [{ ...CONFIG.claims[0], allowedValues: ['OPERATOR', 'ROOT'] }] });
    fixture.detectChanges();

    expect(component.result?.passed).toBeTrue();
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
    expect(values[0].classList.contains('bg-success-soft')).toBeTrue();
    expect(values[0].classList.contains('bg-danger-soft')).toBeFalse();
    expect(values[1].classList.contains('bg-danger-soft')).toBeTrue();
    expect(values[1].classList.contains('bg-success-soft')).toBeFalse();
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
    expect(values.every((value) => value.classList.contains('bg-success-soft'))).toBeTrue();
  });

  it('closes when it is asked to', () => {
    create(CONFIG, true);
    let closed = 0;
    component.closed.subscribe(() => closed++);

    (drawn('credentialCheckClose') as HTMLElement | null)?.click();

    expect(closed).toBe(1);
  });
});
