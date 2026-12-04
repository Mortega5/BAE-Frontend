import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { CredentialConfigDetailComponent } from './credential-config-detail.component';

const withConfig = (config: Record<string, unknown>): CredentialConfigTemplate => ({
  id: '1', name: 'Bravo', description: 'For operators', credentialsType: String(config['credentialsType'] ?? ''), version: 3, config,
  scope: 'own', editable: true, readOnly: false, enabled: true,
  createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-02T10:00:00.000Z',
});

describe('CredentialConfigDetailComponent', () => {
  const create = (config?: CredentialConfigTemplate) => {
    TestBed.configureTestingModule({ imports: [CredentialConfigDetailComponent],
    providers: [provideTranslateService()]
});
    const fixture = TestBed.createComponent(CredentialConfigDetailComponent);
    fixture.componentRef.setInput('config', config);
    fixture.detectChanges();
    return fixture;
  };

  it('shows nothing without a configuration', () => {
    expect(create().nativeElement.querySelector('[data-cy="credentialConfigDetail"]')).toBeNull();
  });

  it('shows the claims with the values each allows', () => {
    const fixture = create(withConfig({
      credentialsType: 'OperatorCredential',
      claims: [{ name: 'roles', path: '$.roles[*].names[*]', allowedValues: ['OPERATOR', 'ADMIN'] }],
    }));

    const rows = fixture.nativeElement.querySelectorAll('[data-cy="credentialConfigClaims"] tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('roles');
    expect(rows[0].textContent).toContain('$.roles[*].names[*]');
    expect(rows[0].textContent).toContain('OPERATOR, ADMIN');
    expect(fixture.componentInstance.model).toBeDefined();
    const headers = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('[data-cy="credentialConfigClaims"] th')).map(th => th.textContent?.trim());
    expect(headers).toEqual(['CREDENTIAL_CONFIGS._claim_name', 'CREDENTIAL_CONFIGS._claim_path', 'CREDENTIAL_CONFIGS._claim_values']);
  });

  it('shows the format and the description of the credential, with its fields indented under the objects and the lists', () => {
    const fixture = create(withConfig({
      credentialsType: 'OperatorCredential',
      format: 'dc+sd-jwt',
      schema: [
        { name: 'email', type: 'string' },
        { name: 'cnf', type: 'object', children: [{ name: 'jwk', type: 'object', children: [{ name: 'crv', type: 'string' }] }] },
        { name: 'orgs', type: 'array', items: { type: 'object', children: [{ name: 'id', type: 'string' }] } },
      ],
      claims: [],
    }));
    const host: HTMLElement = fixture.nativeElement;

    expect(host.querySelector('[data-cy="credentialConfigFormat"]')?.textContent?.trim()).toBe('dc+sd-jwt');
    const lines = Array.from(host.querySelectorAll('[data-cy="credentialConfigSchema"] li')).map(li =>
      Array.from(li.querySelectorAll('span')).map(span => span.textContent?.trim()).join(' '));
    expect(lines).toEqual(['email string', 'cnf object', 'jwk object', 'crv string', 'orgs array<object>', 'id string']);
    const depth = (index: number) => (host.querySelectorAll('[data-cy="credentialConfigSchema"] li')[index] as HTMLElement).style.paddingLeft;
    expect(depth(0)).toBe('0rem');
    expect(depth(3)).toBe('2.5rem');
  });

  it('shows no description nor format when the configuration has none', () => {
    const fixture = create(withConfig({ credentialsType: 'OperatorCredential', claims: [] }));
    expect(fixture.nativeElement.querySelector('[data-cy="credentialConfigSchema"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-cy="credentialConfigFormat"]')).toBeNull();
  });

  it('says there are no claims when the configuration has none', () => {
    const fixture = create(withConfig({ credentialsType: 'OperatorCredential' }));

    expect(fixture.nativeElement.querySelector('[data-cy="credentialConfigClaims"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('CREDENTIAL_CONFIGS._claims_empty');
  });

  it('shows the JSON when the builder cannot read the configuration', () => {
    const fixture = create(withConfig({ credentialsType: 42 }));

    expect(fixture.componentInstance.model).toBeUndefined();
    expect(fixture.nativeElement.querySelector('[data-cy="credentialConfigJson"]').textContent).toContain('"credentialsType": 42');
  });

  it('shows its type, its version and the page that edits it', () => {
    const fixture = create(withConfig({ credentialsType: 'OperatorCredential' }));

    expect(fixture.nativeElement.textContent).toContain('OperatorCredential');
    expect(fixture.componentInstance.config?.version).toBe(3);
    expect(fixture.componentInstance.editPath).toContain('/1');
  });
});
