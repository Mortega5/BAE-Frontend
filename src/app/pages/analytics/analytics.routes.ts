import { Routes } from '@angular/router';
import { AnalyticsPaths } from './analytics.paths';
import { AnalyticsDashboardComponent } from './analytics-dashboard/analytics-dashboard.component';

// The dashboards are the ones that the proxy says the user can see, so the menu and the pages come from that list and not from fixed routes
export const analyticsRoutes: Routes = [
  { path: '', pathMatch: 'full', component: AnalyticsDashboardComponent },
  { path: `:${AnalyticsPaths.dashboardParam}`, component: AnalyticsDashboardComponent },
];
