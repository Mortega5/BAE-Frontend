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
