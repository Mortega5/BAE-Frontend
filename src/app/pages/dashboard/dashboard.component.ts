import { Component, OnDestroy, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { IconName } from '@fortawesome/fontawesome-svg-core';
import { firstValueFrom, Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { QuoteService } from 'src/app/features/quotes/services/quote.service';
import { AnalyticsDashboard, AnalyticsDashboardsService } from 'src/app/services/analytics-dashboards.service';
import { AuthGuard } from 'src/app/guard/auth.guard';
import { EventMessageService } from 'src/app/services/event-message.service';
import { ThemeService } from 'src/app/services/theme.service';
import { SideNavSection } from 'src/app/shared/side-nav/side-nav.model';
import { WorkspaceHelpConfig } from 'src/app/themes';
import { environment } from 'src/environments/environment';
import { AnalyticsPaths } from '../analytics/analytics.paths';
import { ProductInventoryPaths } from '../product-inventory/product-inventory.paths';
import { ProductOrdersPaths } from '../product-orders/product-orders.paths';
import { SellerOfferingsPaths } from '../seller-offerings/seller-offerings.paths';
import { DashboardPaths } from './dashboard.paths';
import { SideNavComponent } from '../../shared/side-nav/side-nav.component';
import { ButtonComponent } from '../../shared/button/button.component';
import { TranslatePipe } from '@ngx-translate/core';

/** Shell of the user workspace: a side menu with everything the user owns and the routed page next to it. */
@Component({
    selector: 'app-dashboard',
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css',
    imports: [SideNavComponent, RouterOutlet, ButtonComponent, TranslatePipe]
})
export class DashboardComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private quoteService = inject(QuoteService);
  private themeService = inject(ThemeService);
  private authGuard = inject(AuthGuard);
  private eventMessage = inject(EventMessageService);
  private analyticsService = inject(AnalyticsDashboardsService);


  catalogManagementEnabled: boolean = environment.CATALOG_MANAGEMENT_ENABLED;
  /** False on the create/edit pages of an offering, which take the full width (the mobile menu stays). */
  isListView = true;

  workspaceHelpAction?: WorkspaceHelpConfig;

  /** The dashboards of the analytics that the active session can see; they are the entries of the Analytics menu. */
  private analyticsDashboards: AnalyticsDashboard[] = [];

  // After the fields that buildSections reads: the initializers run in the order they are written
  sections: SideNavSection[] = this.buildSections();

  private destroy$ = new Subject<void>();

  constructor() {
    this.router.events
      .pipe(
        filter((ev): ev is NavigationEnd => ev instanceof NavigationEnd),
        takeUntil(this.destroy$),
      )
      .subscribe(() => {
        this.updateIsListView();
        this.cdr.markForCheck();
      });
    // The menu depends on the roles of the active session
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.sections = this.buildSections();
          this.loadAnalyticsDashboards();
          this.cdr.markForCheck();
        }
      });
    this.updateIsListView();
    this.loadAnalyticsDashboards();
  }

  async ngOnInit() {
    const theme = this.themeService.getCurrentThemeConfig();
    this.workspaceHelpAction = theme?.workspace?.sellerOfferingsHelp;

    const state = history.state as { quoteId?: string };
    if (state && state.quoteId) {
      const quote = await firstValueFrom(this.quoteService.getQuoteById(state.quoteId));
      const offerId = quote?.quoteItem?.[0]?.productOffering?.id;
      const quoteBuyer = quote?.relatedParty?.find(party => party.role!.toLowerCase() === environment.BUYER_ROLE.toLowerCase());
      if (offerId) {
        this.router.navigate([SellerOfferingsPaths.offers.custom()], {
          queryParams: { offerId, partyId: quoteBuyer?.id },
        });
      }
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  goToResources() {
    const targetUrl = environment.KNOWLEDGE_BASE_URL || environment.KB_GUIDELNES_URL;
    if (!targetUrl) return;
    window.open(targetUrl, '_blank', 'noopener');
  }

  private loadAnalyticsDashboards(): void {
    if (!environment.analyticsEnabled) {
      return;
    }
    this.analyticsService.list().pipe(takeUntil(this.destroy$)).subscribe({
      next: dashboards => {
        this.analyticsDashboards = dashboards;
        this.sections = this.buildSections();
        this.cdr.markForCheck();
      },
      error: () => {
        this.analyticsDashboards = [];
        this.sections = this.buildSections();
        this.cdr.markForCheck();
      },
    });
  }

  private updateIsListView() {
    const path = this.router.url.split('?')[0];
    // <area>/<section>/<id|new> is a form; anything else is a list
    const areas = [DashboardPaths.offerings()];
    this.isListView = !areas.some(area =>
      path.startsWith(`${area}/`) && path.slice(area.length + 1).split('/').filter(Boolean).length > 1);
  }

  private buildSections(): SideNavSection[] {
    const isSeller = this.authGuard.hasAnyRole(['seller']);
    const tendersEnabled = environment.TENDER_ENABLED && environment.QUOTES_ENABLED;

    const sections: SideNavSection[] = [
      {
        items: [
          { label: 'WORKSPACE._overview', routerLink: DashboardPaths.overview(), icon: 'chart-pie' as IconName, dataCy: 'overviewSection' },
          // One entry: products, services and resources are tabs inside the page
          { label: 'PRODUCT_INVENTORY._inventory', routerLink: ProductInventoryPaths.root(), icon: 'layer-group' as IconName, dataCy: 'inventorySection' },
        ],
      },
    ];

    if (isSeller) {
      sections.push(
        {
          label: 'WORKSPACE._offers',
          items: [
            // The product list: the offers the seller sells
            { label: 'WORKSPACE._all_offers', routerLink: SellerOfferingsPaths.offers.list(), icon: 'box' as IconName, dataCy: 'offerSection' },
            ...(environment.DATASETS_ENABLED
              ? [{ label: 'WORKSPACE._datasets', routerLink: SellerOfferingsPaths.datasets.list(), icon: 'database' as IconName, dataCy: 'datasetSection' }]
              : []),
            ...(environment.API_ACCESS_ENABLED
              ? [{ label: 'WORKSPACE._apis', routerLink: SellerOfferingsPaths.apis.list(), icon: 'code' as IconName, dataCy: 'apiSection' }]
              : []),
            ...(environment.BLUEPRINTS_ENABLED
              ? [{ label: 'WORKSPACE._blueprints', routerLink: SellerOfferingsPaths.blueprints.list(), icon: 'server' as IconName, dataCy: 'blueprintSection' }]
              : []),
            ...(environment.SOFTWARE_ENABLED
              ? [{ label: 'WORKSPACE._software', routerLink: SellerOfferingsPaths.software.list(), icon: 'laptop-code' as IconName, dataCy: 'softwareSection' }]
              : []),
          ],
        },
      );
    }

    if (isSeller) {
      sections.push(
        {
          // The product specifications, divided like the offers: all of them, and the ones of each kind
          label: 'WORKSPACE._specs',
          items: [
            { label: 'WORKSPACE._all_specs', routerLink: SellerOfferingsPaths.productSpecs.list(), icon: 'layer-group' as IconName, dataCy: 'prdSpecSection' },
            ...(environment.DATASETS_ENABLED
              ? [{ label: 'WORKSPACE._datasets', routerLink: SellerOfferingsPaths.datasetSpecs.list(), icon: 'database' as IconName, dataCy: 'datasetSpecSection' }]
              : []),
            ...(environment.API_ACCESS_ENABLED
              ? [{ label: 'WORKSPACE._apis', routerLink: SellerOfferingsPaths.apiSpecs.list(), icon: 'code' as IconName, dataCy: 'apiSpecSection' }]
              : []),
            ...(environment.BLUEPRINTS_ENABLED
              ? [{ label: 'WORKSPACE._blueprints', routerLink: SellerOfferingsPaths.blueprintSpecs.list(), icon: 'server' as IconName, dataCy: 'blueprintSpecSection' }]
              : []),
          ],
        },
        {
          label: 'WORKSPACE._product_specs',
          defaultCollapsed: true,
          items: [
            ...(this.catalogManagementEnabled
              ? [{
                label: 'OFFERINGS._catalogs',
                routerLink: SellerOfferingsPaths.catalogues.list(),
                icon: 'bars' as IconName,
                dataCy: 'catalogSection',
              }]
              : []),
            { label: 'WORKSPACE._service_spec', routerLink: SellerOfferingsPaths.serviceSpecs.list(), icon: 'plug-circle-plus' as IconName, dataCy: 'servSpecSection' },
            { label: 'WORKSPACE._resource_spec', routerLink: SellerOfferingsPaths.resourceSpecs.list(), icon: 'server' as IconName, dataCy: 'resSpecSection' },
            { label: 'USAGE_SPECS._usage_spec', routerLink: SellerOfferingsPaths.usageSpecs.list(), icon: 'chart-line' as IconName, dataCy: 'usageSpecSection' },
            ...(environment.CREDENTIAL_TEMPLATES_ENABLED
              ? [{ label: 'WORKSPACE._credential_configs', routerLink: SellerOfferingsPaths.credentialConfigs.list(), icon: 'id-card' as IconName, dataCy: 'credentialConfigSection' }]
              : []),
            ...(environment.POLICY_TEMPLATES_ENABLED
              ? [{ label: 'WORKSPACE._policy_templates', routerLink: SellerOfferingsPaths.policyTemplates.list(), icon: 'shield-halved' as IconName, dataCy: 'policyTemplateSection' }]
              : []),
          ],
        },
      );
    }

    sections.push(
      {
        label: 'WORKSPACE._billing',
        items: [
          { label: 'PRODUCT_ORDERS._orders', routerLink: ProductOrdersPaths.orders(), icon: 'clipboard-list' as IconName, dataCy: 'ordersSection' },
          { label: 'PRODUCT_ORDERS._invoices', routerLink: ProductOrdersPaths.invoice(), icon: 'file-lines' as IconName, dataCy: 'invoices' },
        ],
      },
    );

    // Only what is enabled: without quotes nor tenders there is nothing to negotiate, so the section is not shown
    const negotiation = [
      ...(tendersEnabled
        ? [{ label: 'WORKSPACE._tenders', routerLink: DashboardPaths.tenders(), icon: 'scale-balanced' as IconName, dataCy: 'tendersSection' }]
        : []),
      ...(environment.QUOTES_ENABLED
        ? [{ label: 'WORKSPACE._quotes', routerLink: DashboardPaths.quotes(), icon: 'handshake' as IconName, dataCy: 'quotesSection' }]
        : []),
    ];
    if (negotiation.length > 0) {
      sections.push({ label: 'WORKSPACE._negotiation', items: negotiation });
    }

    // The entries are the dashboards that the proxy says the user can see; with none there is nothing to show
    if (environment.analyticsEnabled && this.analyticsDashboards.length > 0) {
      sections.push({
        label: 'ANALYTICS._analytics',
        defaultCollapsed: true,
        items: this.analyticsDashboards.map((dashboard, index) => ({
          label: dashboard.label,
          routerLink: AnalyticsPaths.dashboard(dashboard.dashboardId),
          icon: 'chart-line' as IconName,
          dataCy: `analyticsDashboard${index}`,
        })),
      });
    }

    // Every titled group can be folded and is set off by a rule
    return sections.map(section => section.label ? { ...section, collapsible: true, divider: true } : section);
  }
}
