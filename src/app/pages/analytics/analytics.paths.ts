/**
 * Single source of truth for every analytics route. Both analytics.routes.ts
 * and every component that navigates here import from this file instead of
 * hardcoding path strings.
 */
import { DashboardPaths } from '../dashboard/dashboard.paths';

const rootSegment = DashboardPaths.segments.analytics;
const root = DashboardPaths.analytics();

export const AnalyticsPaths = {
  rootSegment,
  root: () => root,
  /** The route parameter that holds the id of a dashboard. */
  dashboardParam: 'dashboardId',
  dashboard: (dashboardId: string) => `${root}/${encodeURIComponent(dashboardId)}`,
} as const;
