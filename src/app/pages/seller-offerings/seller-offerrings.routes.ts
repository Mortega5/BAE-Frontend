import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { unsavedChangesGuard } from 'src/app/guard/unsaved-changes.guard';
import { environment } from 'src/environments/environment';
import { CredentialConfigFormComponent } from './offerings/seller-credential-configs/credential-config-form/credential-config-form.component';
import { SellerCredentialConfigsComponent } from './offerings/seller-credential-configs/seller-credential-configs.component';
import { PolicyTemplateFormComponent } from './offerings/seller-policy-templates/policy-template-form/policy-template-form.component';
import { SellerPolicyTemplatesComponent } from './offerings/seller-policy-templates/seller-policy-templates.component';
import { CreateCatalogComponent } from './offerings/seller-catalogs/create-catalog/create-catalog.component';
import { SellerCatalogsComponent } from './offerings/seller-catalogs/seller-catalogs.component';
import { UpdateCatalogComponent } from './offerings/seller-catalogs/update-catalog/update-catalog.component';
import { CreateCustomOfferComponent } from './offerings/seller-offer/create-custom-offer/create-custom-offer.component';
import { OfferPageComponent } from './offerings/seller-offer/offer-page/offer-page.component';
import { SellerOfferComponent } from './offerings/seller-offer/seller-offer.component';
import { SellerDatasetListComponent } from './offerings/seller-datasets/seller-dataset-list/seller-dataset-list.component';
import { SellerSoftwareOfferListComponent } from './offerings/seller-software-offers/seller-software-offer-list/seller-software-offer-list.component';
import { SellerBlueprintListComponent } from './offerings/seller-blueprints/seller-blueprint-list/seller-blueprint-list.component';
import { SellerApiListComponent } from './offerings/seller-apis/seller-api-list/seller-api-list.component';
import { CreateProductSpecComponent } from './offerings/seller-product-spec/create-product-spec/create-product-spec.component';
import { SellerProductSpecComponent } from './offerings/seller-product-spec/seller-product-spec.component';
import { UpdateProductSpecComponent } from './offerings/seller-product-spec/update-product-spec/update-product-spec.component';
import { ResourceSpecFormComponent } from './offerings/seller-resource-spec/resource-spec-form/resource-spec-form.component';
import { SellerResourceSpecComponent } from './offerings/seller-resource-spec/seller-resource-spec.component';
import { ServiceSpecFormComponent } from './offerings/seller-service-spec/service-spec-form/service-spec-form.component';
import { SellerServiceSpecComponent } from './offerings/seller-service-spec/seller-service-spec.component';
import { CreateUsageSpecComponent } from './offerings/seller-usage-spec/create-usage-spec/create-usage-spec.component';
import { SellerUsageSpecComponent } from './offerings/seller-usage-spec/seller-usage-spec.component';
import { UpdateUsageSpecComponent } from './offerings/seller-usage-spec/update-usage-spec/update-usage-spec.component';
import { SellerOfferingsPaths } from './seller-offerings.paths';

const { segments } = SellerOfferingsPaths;

/** The templates of credential configuration exist only while the feature is on; without it the page is not there. */
const credentialTemplatesEnabled: CanActivateFn = () =>
  environment.CREDENTIAL_TEMPLATES_ENABLED || inject(Router).createUrlTree(['/']);
const policyTemplatesEnabled: CanActivateFn = () =>
  environment.POLICY_TEMPLATES_ENABLED || inject(Router).createUrlTree(['/']);

/** The product specifications of a kind: the same list, form and edit as all of them, with the kind in `data` (the list is filtered by it and
 * the form is opened with its template, not changeable). */
const productSpecKindRoutes = (segment: string, kind: 'dataset' | 'api' | 'blueprint'): Routes[number] => ({
  path: segment,
  children: [
    { path: '', component: SellerProductSpecComponent, data: { kind } },
    { path: segments.new, component: CreateProductSpecComponent, data: { kind }, canDeactivate: [unsavedChangesGuard] },
    { path: segments.id, component: UpdateProductSpecComponent, data: { kind }, canDeactivate: [unsavedChangesGuard] },
  ],
});

export const sellerOfferingsRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: segments.offers },
  {
    path: segments.catalogues,
    children: [
      { path: '', component: SellerCatalogsComponent },
      { path: segments.new, component: CreateCatalogComponent, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: UpdateCatalogComponent, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  {
    path: segments.offers,
    children: [
      { path: '', component: SellerOfferComponent },
      { path: segments.new, component: OfferPageComponent, canDeactivate: [unsavedChangesGuard] },
      { path: segments.custom, component: CreateCustomOfferComponent, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: OfferPageComponent, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  // Software is now managed inside Resources (SoftwareSpecification / SoftwareSupportPackageSpecification baseTemplate).
  // {
  //   path: segments.softwares,
  //   children: [
  //     { path: '', component: SellerSoftware },
  //     { path: segments.new, component: CreateSoftwareComponent },
  //     { path: segments.id, component: UpdateSoftwareComponent },
  //   ],
  // },
  // A dataset is a product spec: the same forms, opened in dataset mode.
  {
    path: segments.datasets,
    children: [
      { path: '', component: SellerDatasetListComponent },
      // Selling a dataset starts from the offer form: it makes the dataset and its product before the offer
      { path: segments.new, component: OfferPageComponent, data: { dataset: true }, canDeactivate: [unsavedChangesGuard] },
      // The rows of the list are the offers of the datasets: one opens here, so its back button returns to the datasets
      { path: segments.id, component: OfferPageComponent, data: { dataset: true }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  // An API is sold like a dataset served from an address: its offer is made with the API and its product.
  {
    path: segments.apis,
    children: [
      { path: '', component: SellerApiListComponent },
      { path: segments.new, component: OfferPageComponent, data: { api: true }, canDeactivate: [unsavedChangesGuard] },
      // The rows of the list are the offers of the APIs: one opens here, so its back button returns to the APIs
      { path: segments.id, component: OfferPageComponent, data: { api: true }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  // A blueprint is sold from the offer form too: it makes the blueprint product (its orchestration plan) with the offer.
  {
    path: segments.blueprints,
    children: [
      { path: '', component: SellerBlueprintListComponent },
      { path: segments.new, component: OfferPageComponent, data: { blueprint: true }, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: OfferPageComponent, data: { blueprint: true }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  // A software is sold from the offer form too: it makes the software resource spec (its package deployment) and its product with the offer.
  {
    path: segments.software,
    children: [
      { path: '', component: SellerSoftwareOfferListComponent },
      { path: segments.new, component: OfferPageComponent, data: { software: true }, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: OfferPageComponent, data: { software: true }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  {
    path: segments.productSpecs,
    children: [
      { path: '', component: SellerProductSpecComponent },
      { path: segments.new, component: CreateProductSpecComponent, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: UpdateProductSpecComponent, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  productSpecKindRoutes(segments.datasetSpecs, 'dataset'),
  productSpecKindRoutes(segments.apiSpecs, 'api'),
  productSpecKindRoutes(segments.blueprintSpecs, 'blueprint'),
  {
    path: segments.serviceSpecs,
    children: [
      { path: '', component: SellerServiceSpecComponent },
      { path: segments.new, component: ServiceSpecFormComponent, data: { mode: 'create' }, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: ServiceSpecFormComponent, data: { mode: 'update' }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  {
    path: segments.resourceSpecs,
    children: [
      { path: '', component: SellerResourceSpecComponent },
      { path: segments.new, component: ResourceSpecFormComponent, data: { mode: 'create' }, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: ResourceSpecFormComponent, data: { mode: 'update' }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  {
    path: segments.usageSpecs,
    children: [
      { path: '', component: SellerUsageSpecComponent },
      { path: segments.new, component: CreateUsageSpecComponent, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: UpdateUsageSpecComponent, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  {
    path: segments.credentialConfigs,
    canActivate: [credentialTemplatesEnabled],
    children: [
      { path: '', component: SellerCredentialConfigsComponent },
      { path: segments.new, component: CredentialConfigFormComponent, data: { mode: 'create' }, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: CredentialConfigFormComponent, data: { mode: 'update' }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
  {
    path: segments.policyTemplates,
    canActivate: [policyTemplatesEnabled],
    children: [
      { path: '', component: SellerPolicyTemplatesComponent },
      { path: segments.new, component: PolicyTemplateFormComponent, data: { mode: 'create' }, canDeactivate: [unsavedChangesGuard] },
      { path: segments.id, component: PolicyTemplateFormComponent, data: { mode: 'update' }, canDeactivate: [unsavedChangesGuard] },
    ],
  },
];
