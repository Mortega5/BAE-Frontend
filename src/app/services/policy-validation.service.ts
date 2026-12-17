import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';

/** A policy the PAP of the contract manager judged: `error` is its reason when it refused it. */
export interface PolicyVerdict {
  error?: string;
}

/** What the proxy puts in front of the PAP's reason when the PAP refuses the request. */
const REJECTED_PREFIX = /^\[pap_rejected_request\]\s*/;
/** The body the PAP answered, which the proxy appends to its own message. */
const DOWNSTREAM_BODY = /body=(\{.*\})\s*$/s;
/** The buyer the policy is tried with: the contract manager adds the real one when an order completes. */
const PROBE_ASSIGNEE = { '@type': 'odrl:Party', '@id': 'did:web:validation.example' };

/**
 * Asks the PAP, through the proxy, whether a policy is technically valid ODRL, when the policy templates are on. It is the PAP who says so,
 * not the portal: the portal only keeps its own rules about what a policy of the marketplace has to be (see `checkDatasetPolicy`).
 *
 * Only the PAP's refusal (a 400) is a verdict. When it cannot be asked (it is down, the user is not allowed, the templates are off) the policy
 * is not judged, so that a fault in the validation never stops a seller from selling.
 */
@Injectable({ providedIn: 'root' })
export class PolicyValidationService {
  private readonly http = inject(HttpClient);

  get enabled(): boolean {
    return !!environment.POLICY_TEMPLATES_ENABLED;
  }

  /** `path` is the one the policy is tried against, which is the one it grants. With `local` it is the marketplace's own PAP that judges it. */
  async validate(policy: Record<string, unknown>, path: string, local = false): Promise<PolicyVerdict> {
    if (!this.enabled) return {};
    const probe = withAssignee({ ...policy, 'odrl:uid': policy['odrl:uid'] ?? 'urn:policy:validation' });
    const testRequest = { method: 'GET', host: 'example.com', path, protocol: 'https' };
    try {
      await firstValueFrom(this.http.post(`${environment.BASE_URL}/policyTemplates/validate`, { policy: probe, testRequest }, { params: local ? { local: true } : {} }));
      return {};
    } catch (error: unknown) {
      const e = error as { status?: number; error?: { error?: string; message?: string } } | null | undefined;
      if (e?.status !== 400) return {};
      const message: string = e?.error?.error || e?.error?.message || '';
      return { error: reasonOf(message) };
    }
  }
}

/** Gives each permission the assignee the PAP needs, keeping the one it has. */
function withAssignee(policy: Record<string, unknown>): Record<string, unknown> {
  const permission = policy['odrl:permission'];
  const give = (item: unknown) =>
    item && typeof item === 'object' && !(item as Record<string, unknown>)['odrl:assignee'] ? { ...item, 'odrl:assignee': PROBE_ASSIGNEE } : item;
  if (permission === undefined) return policy;
  return { ...policy, 'odrl:permission': Array.isArray(permission) ? permission.map(give) : give(permission) };
}

/** The reason of the PAP, which is the `message` of its answer; the proxy's own text when the answer cannot be read. */
function reasonOf(message: string): string | undefined {
  const body = DOWNSTREAM_BODY.exec(message)?.[1];
  if (body) {
    try {
      const reason = JSON.parse(body).message;
      if (typeof reason === 'string' && reason) return reason;
    } catch {
      // The text is shown as it is
    }
  }
  return message.replace(REJECTED_PREFIX, '') || undefined;
}
