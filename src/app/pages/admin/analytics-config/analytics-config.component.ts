import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { FormArray, FormControl, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from 'src/app/services/notification.service';
import { environment } from 'src/environments/environment';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { LoadingSpinnerComponent } from '../../../shared/loading-spinner/loading-spinner.component';
import { ButtonComponent } from '../../../shared/button/button.component';
import { TranslatePipe } from '@ngx-translate/core';

/** What a dashboard is open to: everybody, or who has this role of the platform (the proxy resolves each one to the role it is configured with). */
export const DASHBOARD_ROLES = ['all', 'seller', 'orgAdmin', 'admin'] as const;
export type DashboardRole = (typeof DASHBOARD_ROLES)[number];

export interface AnalyticsDashboardConfig {
  label: string;
  dashboardId: string;
  roles: DashboardRole[];
}

type DashboardGroup = FormGroup<{
  label: FormControl<string>;
  dashboardId: FormControl<string>;
  roles: FormControl<DashboardRole[]>;
}>;

const DEFAULT_GUEST_TOKEN_PATH = '/api/v1/dome/guest_token/';

interface AnalyticsConfigPayload {
  analytics: string;
  analyticsEnabled: boolean;
  analyticsDashboards: AnalyticsDashboardConfig[];
  analyticsSuperset: {
    guestTokenPath: string;
  };
}

/** An analytics config as the backend or the administrator's JSON gives it: nothing in it is guaranteed, so every field is read defensively. */
interface RawAnalyticsConfig {
  analytics?: unknown;
  analyticsEnabled?: unknown;
  analyticsDashboards?: unknown;
  analyticsSuperset?: { guestTokenPath?: unknown };
}

@Component({
    selector: 'analytics-config',
    templateUrl: './analytics-config.component.html',
    styleUrl: './analytics-config.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, LoadingSpinnerComponent, FormsModule, ButtonComponent, ReactiveFormsModule, TranslatePipe]
})
export class AnalyticsConfigComponent implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private notificationService = inject(NotificationService);

  readonly dashboardRoles = DASHBOARD_ROLES;

  loading = false;
  saving = false;
  providedJson = '';

  analyticsForm = new FormGroup({
    analyticsEnabled: new FormControl<boolean>(false, { nonNullable: true }),
    analytics: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    analyticsDashboards: new FormArray<DashboardGroup>([]),
    analyticsSuperset: new FormGroup({
      guestTokenPath: new FormControl<string>(DEFAULT_GUEST_TOKEN_PATH, {
        nonNullable: true,
        validators: [Validators.required]
      })
    })
  });

  ngOnInit(): void {
    void this.loadConfig();
  }

  async loadConfig(): Promise<void> {
    this.loading = true;

    try {
      await this.syncFromBackend();
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN.ANALYTICS_CONFIG._load_error');
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  async saveConfig(): Promise<void> {
    if (this.saving) {
      return;
    }

    this.saving = true;

    try {
      const payload = this.buildPayload();
      await this.saveAnalyticsPayload(payload);
      await this.syncFromBackend();

      this.notificationService.showSuccess('ADMIN._analyticsConfigSaveSuccess');
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN._analyticsConfigSaveError');
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  async saveProvidedJson(): Promise<void> {
    if (this.saving) {
      return;
    }

    this.saving = true;

    try {
      const parsed = this.parseProvidedJson(this.providedJson);
      const payload = this.normalizeProvidedAnalyticsForSave(parsed);
      await this.saveAnalyticsPayload(payload);
      await this.syncFromBackend();

      this.notificationService.showSuccess('ADMIN._analyticsJsonSaveSuccess');
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN._analyticsJsonSaveError');
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  loadProvidedJsonIntoForm(): void {
    try {
      const parsed = this.parseProvidedJson(this.providedJson);
      const normalized = this.normalizeProvidedAnalyticsForSave(parsed);
      this.loadAnalyticsConfig(normalized);
      this.providedJson = JSON.stringify(this.normalizeAnalyticsForJson(normalized), null, 2);
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN._load_json_into_form_error');
    }
  }

  get dashboards(): FormArray<DashboardGroup> {
    return this.analyticsForm.controls.analyticsDashboards;
  }

  addDashboard(): void {
    this.dashboards.push(this.newDashboard({ label: '', dashboardId: '', roles: ['all'] }));
  }

  removeDashboard(index: number): void {
    this.dashboards.removeAt(index);
  }

  /** A dashboard is open to everybody or to a set of roles: choosing 'all' leaves only it, and choosing a role takes it out. */
  toggleRole(index: number, role: DashboardRole): void {
    const control = this.dashboards.at(index).controls.roles;
    const current = control.value;
    let next: DashboardRole[];
    if (role === 'all') {
      next = current.includes('all') ? [] : ['all'];
    } else {
      const others = current.filter(item => item !== 'all' && item !== role);
      next = current.includes(role) ? others : [...others, role];
    }
    control.setValue(next);
    control.markAsDirty();
  }

  hasRole(index: number, role: DashboardRole): boolean {
    return this.dashboards.at(index).controls.roles.value.includes(role);
  }

  private newDashboard(dashboard: AnalyticsDashboardConfig): DashboardGroup {
    return new FormGroup({
      label: new FormControl<string>(dashboard.label, { nonNullable: true, validators: [Validators.required] }),
      dashboardId: new FormControl<string>(dashboard.dashboardId, { nonNullable: true, validators: [Validators.required] }),
      roles: new FormControl<DashboardRole[]>(dashboard.roles, { nonNullable: true, validators: [Validators.required] })
    });
  }

  private readDashboards(value: unknown): AnalyticsDashboardConfig[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.map((item: { label?: unknown; dashboardId?: unknown; roles?: unknown } | null) => ({
      label: this.readString(item?.label),
      dashboardId: this.readString(item?.dashboardId),
      roles: Array.isArray(item?.roles) ? item.roles.filter((role: unknown): role is DashboardRole => DASHBOARD_ROLES.includes(role as DashboardRole)) : []
    }));
  }

  private requireDashboards(value: unknown): AnalyticsDashboardConfig[] {
    if (!Array.isArray(value)) {
      throw new Error('Dashboards must be a list.');
    }
    return this.readDashboards(value).map((dashboard, index) => {
      const label = this.requireString(dashboard.label, `The label of the dashboard ${index + 1} is required.`);
      const dashboardId = this.requireString(dashboard.dashboardId, `The id of the dashboard ${index + 1} is required.`);
      if (dashboard.roles.length === 0) {
        throw new Error(`The dashboard ${index + 1} needs at least one role.`);
      }
      return { label, dashboardId, roles: dashboard.roles };
    });
  }

  private async syncFromBackend(): Promise<void> {
    const config = await firstValueFrom(this.http.get<RawAnalyticsConfig>(`${environment.BASE_URL}/config/analytics`));
    this.loadAnalyticsConfig(config);
    this.providedJson = JSON.stringify(this.normalizeAnalyticsForJson(config), null, 2);
  }

  private async saveAnalyticsPayload(payload: AnalyticsConfigPayload): Promise<void> {
    const response = await firstValueFrom(this.http.patch<Partial<AnalyticsConfigPayload>>(`${environment.BASE_URL}/config/analytics`, payload));

    environment.analytics = response?.analytics ?? payload.analytics;
    environment.analyticsEnabled = response?.analyticsEnabled ?? payload.analyticsEnabled;
  }

  private loadAnalyticsConfig(config: RawAnalyticsConfig): void {
    this.analyticsForm.patchValue({
      analyticsEnabled: typeof config?.analyticsEnabled === 'boolean'
        ? config.analyticsEnabled
        : false,
      analytics: this.readAnalyticsUrl(config),
      analyticsSuperset: {
        guestTokenPath: this.readGuestTokenPath(config)
      }
    });
    // A new array, so a form that reads it by reference (OnPush) sees the change
    this.dashboards.clear();
    this.readDashboards(config?.analyticsDashboards).forEach(dashboard => this.dashboards.push(this.newDashboard(dashboard)));
  }

  private buildPayload(): AnalyticsConfigPayload {
    const superset = this.analyticsForm.get('analyticsSuperset') as FormGroup;

    const payload: AnalyticsConfigPayload = {
      analytics: this.requireString(this.analyticsForm.get('analytics')?.value, 'Analytics URL is required.'),
      analyticsEnabled: this.requireBoolean(this.analyticsForm.get('analyticsEnabled')?.value, 'Analytics enabled must be a boolean.'),
      analyticsDashboards: this.requireDashboards(this.dashboards.getRawValue()),
      analyticsSuperset: {
        guestTokenPath: this.requireString(superset.get('guestTokenPath')?.value, 'Guest token path is required.')
      }
    };

    return payload;
  }

  private normalizeProvidedAnalyticsForSave(parsed: RawAnalyticsConfig): AnalyticsConfigPayload {
    const superset: { guestTokenPath?: unknown } = parsed?.analyticsSuperset && typeof parsed.analyticsSuperset === 'object'
      ? parsed.analyticsSuperset
      : {};

    const payload: AnalyticsConfigPayload = {
      analytics: this.requireString(this.readAnalyticsUrl(parsed), 'Analytics URL is required.'),
      analyticsEnabled: this.requireBoolean(parsed?.analyticsEnabled, 'Analytics enabled must be a boolean.'),
      analyticsDashboards: this.requireDashboards(parsed?.analyticsDashboards),
      analyticsSuperset: {
        guestTokenPath: this.requireString(superset.guestTokenPath, 'Guest token path is required.')
      }
    };

    return payload;
  }

  private normalizeAnalyticsForJson(config: RawAnalyticsConfig): AnalyticsConfigPayload {
    const analyticsSuperset: { guestTokenPath?: unknown } = config?.analyticsSuperset && typeof config.analyticsSuperset === 'object'
      ? config.analyticsSuperset
      : {};
    const normalized = {
      analyticsEnabled: config?.analyticsEnabled === true,
      analytics: this.readAnalyticsUrl(config),
      analyticsDashboards: this.readDashboards(config?.analyticsDashboards),
      analyticsSuperset: {
        guestTokenPath: this.readString(analyticsSuperset.guestTokenPath) || DEFAULT_GUEST_TOKEN_PATH
      }
    };

    return normalized;
  }

  private parseProvidedJson(raw: string): RawAnalyticsConfig {
    const text = raw.trim();
    if (!text) {
      throw new Error('Please provide a JSON value.');
    }

    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Provided JSON must be an object.');
      }
      return parsed;
    } catch {
      throw new Error('Provided JSON is invalid.');
    }
  }

  private requireString(value: unknown, message: string): string {
    const normalized = typeof value === 'string' ? value.trim() : '';
    if (!normalized) {
      throw new Error(message);
    }

    return normalized;
  }

  private requireBoolean(value: unknown, message: string): boolean {
    if (typeof value !== 'boolean') {
      throw new Error(message);
    }

    return value;
  }

  private readString(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }

  private readAnalyticsUrl(config: RawAnalyticsConfig): string {
    const analytics = config?.analytics;
    if (typeof analytics === 'string') {
      return analytics.trim();
    }

    if (analytics && typeof analytics === 'object') {
      const source = analytics as { link?: unknown; url?: unknown; domain?: unknown };
      return this.readString(source.link)
        || this.readString(source.url)
        || this.readString(source.domain);
    }

    return '';
  }

  private readGuestTokenPath(config: RawAnalyticsConfig): string {
    const analyticsSuperset: { guestTokenPath?: unknown } = config?.analyticsSuperset && typeof config.analyticsSuperset === 'object'
      ? config.analyticsSuperset
      : {};

    return this.readString(analyticsSuperset.guestTokenPath) || DEFAULT_GUEST_TOKEN_PATH;
  }

  /** `fallbackKey` is an i18n key (resolved by the toast's own `| translate` pipe). The
   * toast always shows that translated message; any raw backend/exception detail goes
   * behind its "view details" toggle instead of being baked into the shown text. */
  private handleError(error: unknown, fallbackKey: string): void {
    const httpError = error as HttpErrorResponse | undefined;
    let details: string | undefined;
    if (httpError?.error?.error) {
      const extra = httpError.error.details
        ? ` ${typeof httpError.error.details === 'string' ? httpError.error.details : JSON.stringify(httpError.error.details)}`
        : '';
      details = `${httpError.error.error}${extra}`;
    } else {
      details = httpError?.message || undefined;
    }

    this.notificationService.showError(fallbackKey, { details });
  }
}
