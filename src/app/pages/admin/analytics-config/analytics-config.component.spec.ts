import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AnalyticsConfigComponent } from './analytics-config.component';
import { environment } from 'src/environments/environment';

describe('AnalyticsConfigComponent', () => {
  let component: AnalyticsConfigComponent;
  let httpMock: HttpTestingController;

  const analyticsConfig: any = {
    analytics: 'https://superset.example.com',
    analyticsEnabled: true,
    analyticsDashboards: [
      { label: 'Traffic Analysis', dashboardId: 'traffic-dashboard', roles: ['seller'] },
      { label: 'Usage Monitor', dashboardId: 'usage-monitor-dashboard', roles: ['admin', 'orgAdmin'] }
    ],
    analyticsSuperset: {
      guestTokenPath: '/api/v1/dome/guest_token/'
    }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
    imports: [],
    providers: [{ provide: ChangeDetectorRef, useValue: { markForCheck: () => {} } }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
});

    component = TestBed.runInInjectionContext(() => new AnalyticsConfigComponent());
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('renders GET /config/analytics using the new guest token config shape', async () => {
    const promise = component.loadConfig();

    const req = httpMock.expectOne(`${environment.BASE_URL}/config/analytics`);
    expect(req.request.method).toBe('GET');
    req.flush(analyticsConfig);

    await promise;

    expect(component.analyticsForm.getRawValue()).toEqual(analyticsConfig);
    expect(JSON.parse(component.providedJson)).toEqual(analyticsConfig);
  });

  it('sends exactly the new analytics config shape when saving the form', async () => {
    component.providedJson = JSON.stringify(analyticsConfig);
    component.loadProvidedJsonIntoForm();

    const promise = component.saveConfig();

    const patchReq = httpMock.expectOne(`${environment.BASE_URL}/config/analytics`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual(analyticsConfig);
    expect(patchReq.request.body.analyticsSuperset).toEqual({
      guestTokenPath: '/api/v1/dome/guest_token/'
    });
    patchReq.flush(analyticsConfig);
    await waitForPendingRequests();

    const getReq = httpMock.expectOne(`${environment.BASE_URL}/config/analytics`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush(analyticsConfig);

    await promise;
  });

  it('drops obsolete Superset auth and RLS fields when saving provided JSON', async () => {
    component.providedJson = JSON.stringify({
      ...analyticsConfig,
      analyticsSuperset: {
        ...analyticsConfig.analyticsSuperset,
        username: 'admin',
        password: 'secret',
        provider: 'db',
        passwordConfigured: true,
        rls: {
          traffic: [
            {
              datasets: [1],
              clauseTemplate: 'party_id = {{ partyId }}'
            }
          ]
        }
      }
    });

    const promise = component.saveProvidedJson();

    const patchReq = httpMock.expectOne(`${environment.BASE_URL}/config/analytics`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual(analyticsConfig);
    patchReq.flush(analyticsConfig);
    await waitForPendingRequests();

    const getReq = httpMock.expectOne(`${environment.BASE_URL}/config/analytics`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush(analyticsConfig);

    await promise;
  });

  it('adds, edits and removes dashboards, and a role of all leaves it alone', () => {
    component.addDashboard();
    expect(component.dashboards.length).toBe(1);
    expect(component.hasRole(0, 'all')).toBe(true);

    component.toggleRole(0, 'seller');
    expect(component.dashboards.at(0).controls.roles.value).toEqual(['seller']);
    component.toggleRole(0, 'admin');
    expect(component.dashboards.at(0).controls.roles.value).toEqual(['seller', 'admin']);
    component.toggleRole(0, 'all');
    expect(component.dashboards.at(0).controls.roles.value).toEqual(['all']);

    component.removeDashboard(0);
    expect(component.dashboards.length).toBe(0);
  });

  it('does not save a dashboard with no id nor role', async () => {
    component.providedJson = JSON.stringify({ ...analyticsConfig, analyticsDashboards: [{ label: 'A', dashboardId: '', roles: ['all'] }] });
    await component.saveProvidedJson();
    httpMock.expectNone(`${environment.BASE_URL}/config/analytics`);

    component.providedJson = JSON.stringify({ ...analyticsConfig, analyticsDashboards: [{ label: 'A', dashboardId: 'x', roles: [] }] });
    await component.saveProvidedJson();
    httpMock.expectNone(`${environment.BASE_URL}/config/analytics`);
  });
});

function waitForPendingRequests(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve));
}
