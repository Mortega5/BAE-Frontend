import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

/** A dashboard that the user can see: the label is the tab, the id is the one that Superset embeds. */
export interface AnalyticsDashboard {
  label: string;
  dashboardId: string;
}

@Injectable({ providedIn: 'root' })
export class AnalyticsDashboardsService {
  private readonly http = inject(HttpClient);

  /** The dashboards of the active session; the proxy filters them by the roles of who is logged in. */
  list(): Observable<AnalyticsDashboard[]> {
    return this.http.get<AnalyticsDashboard[]>(`${environment.BASE_URL}${environment.analyticsDashboardsEndpoint}`);
  }

  guestToken(dashboardId: string): Observable<{ dashboardId: string; token: string }> {
    return this.http.post<{ dashboardId: string; token: string }>(`${environment.BASE_URL}${environment.analyticsGuestTokenEndpoint}`, { dashboardId });
  }
}
