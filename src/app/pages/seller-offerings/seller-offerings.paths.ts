/**
 * Single source of truth for every seller-offerings ("offerings", mounted under the dashboard) route.
 * Both seller-offerrings.routes.ts (the Routes config) and every component that
 * navigates here import from this file instead of hardcoding path strings -
 * change `rootSegment` or any entry in `segments` and every consumer updates.
 */
import { DashboardPaths } from '../dashboard/dashboard.paths';

const rootSegment = DashboardPaths.segments.offerings;
const root = DashboardPaths.offerings();

const segments = {
  catalogues: 'catalogues',
  offers: 'offers',
  softwares: 'softwares',
  datasets: 'datasets',
  apis: 'apis',
  blueprints: 'blueprints',
  software: 'software',
  productSpecs: 'productSpecs',
  datasetSpecs: 'datasetSpecs',
  apiSpecs: 'apiSpecs',
  blueprintSpecs: 'blueprintSpecs',
  serviceSpecs: 'serviceSpecs',
  resourceSpecs: 'resourceSpecs',
  usageSpecs: 'usageSpecs',
  credentialConfigs: 'credentialConfigs',
  policyTemplates: 'policyTemplates',
  new: 'new',
  custom: 'custom',
  id: ':id',
} as const;

function group(segment: string) {
  const base = `${root}/${segment}`;
  return {
    segment,
    list: () => base,
    new: () => `${base}/${segments.new}`,
    edit: (id: string) => `${base}/${id}`,
  };
}

export const SellerOfferingsPaths = {
  rootSegment,
  root: () => root,
  segments,
  catalogues: group(segments.catalogues),
  offers: {
    ...group(segments.offers),
    custom: () => `${root}/${segments.offers}/${segments.custom}`,
  },
  softwares: group(segments.softwares),
  datasets: group(segments.datasets),
  apis: group(segments.apis),
  blueprints: group(segments.blueprints),
  software: group(segments.software),
  productSpecs: group(segments.productSpecs),
  datasetSpecs: group(segments.datasetSpecs),
  apiSpecs: group(segments.apiSpecs),
  blueprintSpecs: group(segments.blueprintSpecs),
  serviceSpecs: group(segments.serviceSpecs),
  resourceSpecs: group(segments.resourceSpecs),
  usageSpecs: group(segments.usageSpecs),
  credentialConfigs: group(segments.credentialConfigs),
  policyTemplates: group(segments.policyTemplates),
} as const;

/** The paths of the product specifications of a kind (dataset, API, blueprint), or of all of them when it has none. */
export function productSpecPathsOf(kind?: string | null) {
  switch (kind) {
    case 'dataset': return SellerOfferingsPaths.datasetSpecs;
    case 'api': return SellerOfferingsPaths.apiSpecs;
    case 'blueprint': return SellerOfferingsPaths.blueprintSpecs;
    default: return SellerOfferingsPaths.productSpecs;
  }
}
