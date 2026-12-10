import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AuthGuard } from 'src/app/guard/auth.guard';
import { unsavedChangesGuard } from 'src/app/guard/unsaved-changes.guard';
import { CredentialConfigFormComponent } from 'src/app/pages/seller-offerings/offerings/seller-credential-configs/credential-config-form/credential-config-form.component';
import { SellerCredentialConfigsComponent } from 'src/app/pages/seller-offerings/offerings/seller-credential-configs/seller-credential-configs.component';
import { PolicyTemplateFormComponent } from 'src/app/pages/seller-offerings/offerings/seller-policy-templates/policy-template-form/policy-template-form.component';
import { SellerPolicyTemplatesComponent } from 'src/app/pages/seller-offerings/offerings/seller-policy-templates/seller-policy-templates.component';
import { environment } from 'src/environments/environment';
import { ADMIN_SECTION_ORDER, AdminSection, adminSectionUrl, canManageCategories, canOpenAdminSection } from './admin.access';
import { AdminPaths } from './admin.paths';
import { PluginsComponent } from './plugins/plugins.component';
import { AnalyticsConfigComponent } from './analytics-config/analytics-config.component';
import { CategoriesComponent } from './categories/categories.component';
import { CreateCategoryComponent } from './categories/create-category/create-category.component';
import { UpdateCategoryComponent } from './categories/update-category/update-category.component';
import { DefaultCatalogComponent } from './default-catalog/default-catalog.component';
import { EmailComponent } from './email/email.component';
import { FeaturesConfigComponent } from './features-config/features-config.component';
import { SearchConfigComponent } from './search-config/search-config.component';
import { SearchFiltersConfigComponent } from './search-filters-config/search-filters-config.component';
import { VerificationComponent } from './verification/verification.component';

const { segments } = AdminPaths;

/** /admin lands on the first section the session can open (e.g. a certifier only gets verification). */
const adminLandingGuard: CanActivateFn = () => {
  const auth = inject(AuthGuard);
  const section = ADMIN_SECTION_ORDER.find(s => canOpenAdminSection(auth, s));
  return inject(Router).parseUrl(section ? adminSectionUrl(section) : '/');
};

/** A section the session can't open bounces back to /admin, which lands on an allowed one. */
const adminSectionGuard = (section: AdminSection): CanActivateFn => () =>
  canOpenAdminSection(inject(AuthGuard), section) || inject(Router).parseUrl(AdminPaths.root());

/** Create/update pages are write-only views: a session that can't write lands back on the list. */
const manageCategoriesGuard: CanActivateFn = () =>
  canManageCategories(inject(AuthGuard)) || inject(Router).parseUrl(AdminPaths.categories.list());

/** The platform's predefined policies exist only while the feature is on; without it the page is not there. */
const policyTemplatesEnabled: CanActivateFn = () => environment.POLICY_TEMPLATES_ENABLED || inject(Router).createUrlTree([AdminPaths.root()]);

/** The platform's credential configurations exist only while the feature is on; without it the page is not there. */
const credentialConfigsEnabled: CanActivateFn = () => environment.CREDENTIAL_TEMPLATES_ENABLED || inject(Router).createUrlTree([AdminPaths.root()]);

export const adminRoutes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [adminLandingGuard], children: [] },
  {
    path: segments.categories,
    canActivate: [adminSectionGuard('categories')],
    children: [
      { path: '', component: CategoriesComponent },
      { path: segments.new, component: CreateCategoryComponent, canActivate: [manageCategoriesGuard] },
      { path: segments.id, component: UpdateCategoryComponent, canActivate: [manageCategoriesGuard] },
    ],
  },
  {
    path: segments.policyTemplates,
    canActivate: [adminSectionGuard('policyTemplates'), policyTemplatesEnabled],
    children: [
      { path: '', component: SellerPolicyTemplatesComponent, data: { platform: true } },
      { path: segments.new, component: PolicyTemplateFormComponent, data: { mode: 'create', platform: true }, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: PolicyTemplateFormComponent, data: { mode: 'update', platform: true }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  {
    path: segments.credentialConfigs,
    canActivate: [adminSectionGuard('credentialConfigs'), credentialConfigsEnabled],
    children: [
      { path: '', component: SellerCredentialConfigsComponent, data: { platform: true } },
      { path: segments.new, component: CredentialConfigFormComponent, data: { mode: 'create', platform: true }, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: CredentialConfigFormComponent, data: { mode: 'update', platform: true }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  { path: segments.verification, component: VerificationComponent, canActivate: [adminSectionGuard('verification')] },
  { path: segments.email, component: EmailComponent, canActivate: [adminSectionGuard('email')] },
  { path: segments.searchFilters, component: SearchFiltersConfigComponent, canActivate: [adminSectionGuard('searchFilters')] },
  { path: segments.search, component: SearchConfigComponent, canActivate: [adminSectionGuard('search')] },
  { path: segments.defaultCatalog, component: DefaultCatalogComponent, canActivate: [adminSectionGuard('defaultCatalog')] },
  { path: segments.analytics, component: AnalyticsConfigComponent, canActivate: [adminSectionGuard('analytics')] },
  { path: segments.plugins, component: PluginsComponent, canActivate: [adminSectionGuard('plugins')] },
  { path: segments.features, component: FeaturesConfigComponent, canActivate: [adminSectionGuard('features')] },
];
