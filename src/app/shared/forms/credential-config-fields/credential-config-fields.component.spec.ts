import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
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
  const written = () => JSON.parse(control.value ?? 'null');
  const text = (value: unknown) => JSON.stringify(value, null, 2);

  it('starts empty, in the fields, when the configuration is empty, and writes nothing until something is edited', () => {
    create('');

    expect(component.view).toBe('form');
    expect(component.rows).toEqual([]);
    expect(component.topGroup.value).toEqual({ credentialsType: '', validFrom: '', validTo: '' });
    expect(control.value).toBe('');
    expect(control.dirty).toBeFalse();
  });

  it('shows a configuration as fields: the type, how long it is valid and a row for each claim', () => {
    create(text(OPERATOR));

    expect(component.topGroup.value).toEqual({ credentialsType: 'OperatorCredential', validFrom: localOf('2023-07-21T17:32:28Z'), validTo: '' });
    expect(component.rows.length).toBe(1);
    expect(component.summary(component.rows[0])).toEqual(
      { name: 'roles', path: '$.roles[*].names[*]', valueType: 'text', values: ['OPERATOR'], rest: {} },
    );
    expect(control.dirty).toBeFalse();
  });

  it('writes to the control, as JSON, what is edited in the fields', () => {
    create(text(OPERATOR));

    component.topGroup.patchValue({ credentialsType: 'CustomerCredential', validTo: '2024-01-01T00:00' });

    expect(written()).toEqual({
      credentialsType: 'CustomerCredential',
      validFor: { from: '2023-07-21T17:32:28Z', to: utcOf('2024-01-01T00:00') },
      claims: OPERATOR.claims,
    });
    expect(control.dirty).toBeTrue();
  });

  it('keeps the date that was not edited as the configuration had it, and writes the one that was edited in UTC', () => {
    const original = '2023-07-21T17:32:28.123+02:00';
    create(text({ credentialsType: 'T', validFor: { from: original, to: '2024-01-01T00:00:00Z' } }));

    component.topGroup.patchValue({ credentialsType: 'Other' });
    expect(written()['validFor']).toEqual({ from: original, to: '2024-01-01T00:00:00Z' });

    component.topGroup.patchValue({ validTo: '2025-03-01T10:15' });
    expect(written()['validFor']).toEqual({ from: original, to: utcOf('2025-03-01T10:15') });
  });

  it('adds a claim, which opens to be filled, and removes one', () => {
    create(text(OPERATOR));

    component.addClaim();
    expect(component.rows.length).toBe(2);
    expect(component.rows[1].open).toBeTrue();
    component.rows[1].group.patchValue({ name: 'level', path: '$.level', allowedText: ['gold'] });
    expect(written()['claims'][1]).toEqual({ name: 'level', path: '$.level', allowedValues: ['gold'] });

    component.removeClaim(0);
    expect(written()['claims']).toEqual([{ name: 'level', path: '$.level', allowedValues: ['gold'] }]);
  });

  it('writes numbers as numbers and booleans as booleans, chosen by the kind of value of the claim', () => {
    create(text({ credentialsType: 'T' }));
    component.addClaim();

    component.rows[0].group.patchValue({ name: 'age', valueType: 'number', allowedText: ['18', '21.5'] });
    expect(written()['claims'][0].allowedValues).toEqual([18, 21.5]);

    component.rows[0].group.patchValue({ name: 'vip', valueType: 'boolean', allowedBool: ['true'] });
    expect(written()['claims'][0].allowedValues).toEqual([true]);
    expect(component.rows[0].fields.map((field) => field.name)).toContain('allowedBool');
    expect(component.rows[0].fields.map((field) => field.name)).not.toContain('allowedText');
  });

  it('is invalid while a claim has no name or no allowed value, and valid once it has them', () => {
    create(text({ credentialsType: 'T' }));
    component.addClaim();
    expect(control.errors).toEqual({ claimsInvalid: true });

    component.rows[0].group.patchValue({ name: 'roles' });
    expect(control.errors).toEqual({ claimsInvalid: true });

    component.rows[0].group.patchValue({ allowedText: ['OPERATOR'] });
    expect(control.errors).toBeNull();
  });

  it('puts the "?" with the basics of writing a path beside the label of the path of every claim', () => {
    create(text(OPERATOR));
    component.addClaim();

    for (const row of component.rows) {
      const path: any = row.fields.find((field) => field.name === 'path');
      expect(path.help).toEqual({ text: 'CREDENTIAL_CONFIGS._path_help', title: 'CREDENTIAL_CONFIGS._path_help_title' });
    }
  });

  it('warns of a path that cannot be read, without making the configuration invalid: the verifier may read what the browser does not', () => {
    create(text({ credentialsType: 'T' }));
    component.addClaim();
    component.rows[0].group.patchValue({ name: 'roles', allowedText: ['A'], path: '$[' });

    expect(component.pathWarning(component.rows[0])).toContain('unexpected end of query');
    expect(control.errors).toBeNull();
    expect(written()['claims'][0].path).toBe('$[');
  });

  it('does not warn of a path that can be read, nor of an empty one, and stops warning once it is fixed', () => {
    create(text({ credentialsType: 'T' }));
    component.addClaim();
    const row = component.rows[0];
    row.group.patchValue({ name: 'roles', allowedText: ['A'] });
    expect(component.pathWarning(row)).toBeUndefined();

    row.group.patchValue({ path: 'roles' });
    expect(component.pathWarning(row)).toBeDefined();

    row.group.patchValue({ path: '$.roles[*].names[*]' });
    expect(component.pathWarning(row)).toBeUndefined();
  });

  it('checks a path again only when it changes, not at every change detection', () => {
    create(text({ credentialsType: 'T', claims: [{ name: 'a', path: '$[', allowedValues: ['x'] }] }));
    const row = component.rows[0];

    const first = component.pathWarning(row);
    row.pathError = 'kept by the cache';

    expect(first).toContain('unexpected end of query');
    expect(component.pathWarning(row)).toBe('kept by the cache');
  });

  it('draws the warning in the row, and in its summary when it is folded', () => {
    create(text({ credentialsType: 'T', claims: [{ name: 'a', path: 'roles', allowedValues: ['x'] }] }));
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[data-cy="credentialClaimPathWarning"]')?.textContent).toContain('CREDENTIAL_CONFIGS._path_warning');
    expect(host.querySelector('[data-cy="credentialClaimPathWarningBadge"]')).not.toBeNull();
  });

  it('draws no warning for a path that can be read', () => {
    create(text(OPERATOR));
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[data-cy="credentialClaimPathWarning"]')).toBeNull();
    expect(host.querySelector('[data-cy="credentialClaimPathWarningBadge"]')).toBeNull();
  });

  it('is invalid when the values of a number claim are not numbers', () => {
    create(text({ credentialsType: 'T' }));
    component.addClaim();

    component.rows[0].group.patchValue({ name: 'age', valueType: 'number', allowedText: ['18', 'old'] });

    expect(control.errors).toEqual({ claimsInvalid: true });
    expect(component.rows[0].group.get('allowedText')?.errors).toEqual({ notNumber: true });

    component.rows[0].group.patchValue({ allowedText: ['18'] });
    expect(control.errors).toBeNull();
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
    fixture.detectChanges();

    expect(component.topGroup.value.credentialsType).toBe('Copied');
    expect(component.rows.map((row) => component.summary(row).valueType)).toEqual(['number', 'boolean']);
  });

  it('follows a value patched without an event, as a form that loads its data does', () => {
    create('');

    control.patchValue(text(OPERATOR), { emitEvent: false });
    fixture.detectChanges();

    expect(component.topGroup.value.credentialsType).toBe('OperatorCredential');
    expect(component.rows.length).toBe(1);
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
    expect(control.dirty).toBeTrue();

    component.setView('form');
    expect(component.view).toBe('form');
    expect(component.topGroup.value.credentialsType).toBe('OperatorCredential');
    expect(component.rows.length).toBe(1);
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
    expect(component.checking).toBeFalse();

    component.openCheck();

    expect(component.checking).toBeTrue();
    expect(component.checkConfig).toEqual(OPERATOR);
  });

  it('opens the check with no configuration when what is there is not JSON, and with the latest edit when it was edited', () => {
    create('');
    component.openCheck();
    expect(component.checkConfig).toBeUndefined();

    component.topGroup.patchValue({ credentialsType: 'Edited' });
    component.openCheck();
    expect((component.checkConfig as { credentialsType: string }).credentialsType).toBe('Edited');
  });

  it('shows only the JSON, with no way to change it, when it is read only', () => {
    create(text(OPERATOR), true);

    expect(component.showForm).toBeFalse();
    expect(component.jsonFields[0].readonly).toBeTrue();
  });

  it('stops asking about its rows once it is gone, so that it does not hold the control invalid', () => {
    create(text({ credentialsType: 'T' }));
    component.addClaim();
    expect(control.errors).toEqual({ claimsInvalid: true });

    fixture.destroy();

    expect(control.errors).toBeNull();
  });
});
