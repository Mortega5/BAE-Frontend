import { AuthGuard } from 'src/app/guard/auth.guard';
import { AdminPaths } from './admin.paths';

/**
 * Roles (AuthGuard route-data keys) allowed into each admin section. Both
 * admin.routes.ts (per-route guard) and AdminComponent (side-nav filtering)
 * read from here, so a section is never listed for a role its route rejects.
 *
 * Mirrors the backend checks: every admin endpoint requires the platform
 * admin role except certificate upload, which certifiers can also use.
 */
export const AdminAccess = {
  categories: ['admin'],
  defaultCatalog: ['admin'],
  verification: ['admin', 'certifier'],
  email: ['admin'],
  analytics: ['admin'],
  plugins: ['admin'],
  searchFilters: ['admin'],
  search: ['admin'],
  features: ['admin'],
  policyTemplates: ['admin'],
  credentialConfigs: ['admin'],
} as const satisfies Record<string, readonly string[]>;

export type AdminSection = keyof typeof AdminAccess;

/**
 * Sections only usable from the personal session: their backends reject requests
 * made on behalf of an organization (email's notify config in charging, the plugins of the platform in charging, and
 * analytics and search config behind the proxy's checkOrganizations; the platform's policy templates and credential configurations, whose
 * proxy asks for the administrator role of whoever acts, which an organization does not have).
 */
const PERSONAL_SESSION_ONLY: readonly AdminSection[] = ['email', 'analytics', 'plugins', 'search', 'policyTemplates', 'credentialConfigs'];

/** Order the /admin landing redirect tries sections in; categories stays the admin default. */
export const ADMIN_SECTION_ORDER: AdminSection[] = [
  'categories',
  'defaultCatalog',
  'verification',
  'email',
  'analytics',
  'plugins',
  'searchFilters',
  'search',
  'features',
  'policyTemplates',
  'credentialConfigs',
];

export function adminSectionUrl(section: AdminSection): string {
  if (section === 'categories') return AdminPaths.categories.list();
  if (section === 'policyTemplates') return AdminPaths.policyTemplates.list();
  if (section === 'credentialConfigs') return AdminPaths.credentialConfigs.list();
  return AdminPaths[section]();
}

export function canOpenAdminSection(auth: AuthGuard, section: AdminSection): boolean {
  return auth.hasAnyRole(AdminAccess[section])
    && (!PERSONAL_SESSION_ONLY.includes(section) || auth.hasAnyRole(['individual']));
}

/**
 * Categories stay listable from an organization session, but creating, updating
 * and deleting them is personal-session only: the backend rejects those writes
 * when made on behalf of an organization.
 */
export function canManageCategories(auth: AuthGuard): boolean {
  return canOpenAdminSection(auth, 'categories') && auth.hasAnyRole(['individual']);
}
