import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnDestroy, ViewChild, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { embedDashboard, type EmbeddedDashboard } from '@superset-ui/embedded-sdk';
import { firstValueFrom, Subscription } from 'rxjs';
import { environment } from 'src/environments/environment';
import { AnalyticsDashboardsService } from 'src/app/services/analytics-dashboards.service';
import { AnalyticsPaths } from '../analytics.paths';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';

/** One dashboard of the analytics: the route says which (the first of the ones the user can see when it does not), and this component
 * embeds it. The menu with the dashboards lives in the dashboard shell. */
@Component({
    selector: 'app-analytics-dashboard',
    imports: [TranslatePipe, ContentCardComponent],
    templateUrl: './analytics-dashboard.component.html',
    styleUrl: './analytics-dashboard.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class AnalyticsDashboardComponent implements AfterViewInit, OnDestroy {
  private dashboards = inject(AnalyticsDashboardsService);
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('supersetMount') supersetMount?: ElementRef<HTMLElement>;

  /** The label of the dashboard that is shown, which is the one of its tab. */
  title = '';
  loading = false;
  errorMessage = '';
  statusMessage = '';

  private embeddedDashboard: EmbeddedDashboard | null = null;
  private embedSequence = 0;
  private routeSub?: Subscription;

  ngAfterViewInit(): void {
    this.routeSub = this.route.paramMap.subscribe(params => {
      void this.embedSelectedDashboard(params.get(AnalyticsPaths.dashboardParam));
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.embedSequence++;
    this.unmountDashboard();
  }

  get supersetDomain(): string {
    return environment.analytics ?? '';
  }

  get analyticsEnabled(): boolean {
    return environment.analyticsEnabled;
  }

  get hasDashboardConfig(): boolean {
    return this.analyticsEnabled && Boolean(this.supersetDomain);
  }

  private async embedSelectedDashboard(requestedId: string | null): Promise<void> {
    const sequence = ++this.embedSequence;
    const mountPoint = this.supersetMount?.nativeElement;

    this.unmountDashboard();
    this.errorMessage = '';

    if (!mountPoint) {
      return;
    }

    mountPoint.innerHTML = '';

    if (!this.analyticsEnabled) {
      this.loading = false;
      this.statusMessage = 'Analytics is disabled.';
      this.cdr.markForCheck();
      return;
    }

    if (!this.supersetDomain) {
      this.loading = false;
      this.statusMessage = 'Dashboard configuration is missing.';
      this.cdr.markForCheck();
      return;
    }

    this.loading = true;
    this.statusMessage = 'Loading dashboard...';
    this.cdr.markForCheck();

    this.cdr.markForCheck();

    try {
      const available = await firstValueFrom(this.dashboards.list());
      const dashboard = available.find(item => item.dashboardId === requestedId) ?? (requestedId === null ? available[0] : undefined);

      if (sequence !== this.embedSequence) {
        return;
      }
      if (!dashboard) {
        this.title = '';
        this.statusMessage = '';
        this.errorMessage = requestedId === null ? 'There are no dashboards for you.' : 'This dashboard does not exist or is not for you.';
        return;
      }
      this.title = dashboard.label;
      this.cdr.markForCheck();

      const guestToken = await this.fetchGuestToken(dashboard.dashboardId);

      if (sequence !== this.embedSequence) {
        return;
      }

      const embeddedDashboard = await embedDashboard({
        id: guestToken.dashboardId,
        supersetDomain: this.supersetDomain,
        mountPoint,
        fetchGuestToken: () => Promise.resolve(guestToken.token),
        dashboardUiConfig: {
          hideTitle: false,
          hideTab: false,
          hideChartControls: true,
          filters: {
            expanded: true,
            visible: true
          },
          urlParams: {}
        },
        iframeSandboxExtras: [
          'allow-top-navigation',
          'allow-popups-to-escape-sandbox'
        ],
        referrerPolicy: '*' as ReferrerPolicy
      });

      if (sequence !== this.embedSequence) {
        embeddedDashboard.unmount();
        return;
      }

      this.embeddedDashboard = embeddedDashboard;
      this.statusMessage = '';
    } catch (error) {
      console.error('Failed to embed Superset dashboard', error);
      if (sequence === this.embedSequence) {
        this.errorMessage = 'Unable to load dashboard.';
        this.statusMessage = '';
      }
    } finally {
      if (sequence === this.embedSequence) {
        this.loading = false;
      }
      this.cdr.markForCheck();
    }
  }

  private async fetchGuestToken(dashboardId: string): Promise<{ dashboardId: string; token: string }> {
    const response = await firstValueFrom(this.dashboards.guestToken(dashboardId));
    if (!response?.token) {
      throw new Error('Guest token endpoint did not return a token.');
    }
    return { dashboardId: response.dashboardId || dashboardId, token: response.token };
  }

  private unmountDashboard(): void {
    this.embeddedDashboard?.unmount();
    this.embeddedDashboard = null;
  }
}
