import { jwtDecode } from 'jwt-decode';

const ALLOWED_COMPLIANCE_LEVELS = ['NL', 'BL', 'P', 'PP'];

interface VerifiableCredentialLike {
  credentialSubject?: Record<string, unknown>;
}

interface DecodedVcToken extends VerifiableCredentialLike {
  verifiableCredential?: VerifiableCredentialLike;
  vc?: VerifiableCredentialLike;
}

function extractCredential(decoded: DecodedVcToken | null | undefined): VerifiableCredentialLike | null {
  if (!decoded) return null;

  if (decoded.verifiableCredential) return decoded.verifiableCredential;
  if (decoded.vc) return decoded.vc;
  if (decoded.credentialSubject) return decoded;

  return null;
}

export function extractComplianceLevelFromVcToken(vcToken: unknown): string {
  if (!vcToken || typeof vcToken !== 'string') return 'NL';

  try {
    const credential = extractCredential(jwtDecode(vcToken));
    const level = credential?.credentialSubject?.['gx:labelLevel'];

    return typeof level === 'string' && ALLOWED_COMPLIANCE_LEVELS.includes(level) ? level : 'NL';
  } catch {
    return 'NL';
  }
}
