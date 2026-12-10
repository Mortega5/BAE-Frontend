import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { FormControl } from '@angular/forms';

import { ActivatedRoute, NavigationStart, Router, RouterLink } from '@angular/router';
import { faChevronRight, faMagnifyingGlassPlus } from '@fortawesome/pro-solid-svg-icons';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { FeedbackInfo } from 'src/app/models/interfaces';
import { LoginServiceService } from "src/app/services/login-service.service";
import { ApiServiceService } from 'src/app/services/product-service.service';
import { environment } from 'src/environments/environment';
import { Category } from "../../models/interfaces";
import type { ProductOffering } from 'src/app/models/tmf/product-catalog';
import { EventMessageService } from "../../services/event-message.service";
import { LocalStorageService } from "../../services/local-storage.service";
import { SearchStateService } from "../../services/search-state.service";

import { fetchAllPages } from 'src/app/models/pagination.model';
import { SelectOption } from 'src/app/models/formFields/form-field.model';
import { searchCategoriesConfig } from 'src/app/data/availableFilters';
import { ThemeService } from 'src/app/services/theme.service';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { SearchInputComponent } from '../../shared/search-input/search-input.component';
import { SearchSelectComponent } from '../../shared/search-select/search-select.component';
import { ButtonComponent } from '../../shared/button/button.component';
import { NgTemplateOutlet, NgClass } from '@angular/common';
import { ViewToggleComponent } from '../../shared/view-toggle/view-toggle.component';
import { ContentCardComponent } from '../../shared/content-card/content-card.component';
import { TabsComponent } from '../../shared/tabs/tabs.component';
import { TabDirective } from '../../shared/tabs/tab.directive';
import { SortDropdownComponent } from '../../shared/sort-dropdown/sort-dropdown.component';
import { LoadingSpinnerComponent } from '../../shared/loading-spinner/loading-spinner.component';
import { CardComponent } from '../../shared/card/card.component';
import { FeedbackModalComponent } from '../../shared/feedback-modal/feedback-modal.component';
import { TranslatePipe } from '@ngx-translate/core';
import { addDuration, nowEpochSeconds } from 'src/app/shared/date-utils';

@Component({
    selector: 'bae-search',
    templateUrl: './search.component.html',
    styleUrl: './search.component.css',
    imports: [RouterLink, FaIconComponent, SearchInputComponent, SearchSelectComponent, ButtonComponent, NgTemplateOutlet, ViewToggleComponent, ContentCardComponent, TabsComponent, TabDirective, SortDropdownComponent, LoadingSpinnerComponent, NgClass, CardComponent, FeedbackModalComponent, TranslatePipe]
})
export class SearchComponent implements OnInit, OnDestroy {
  private api = inject(ApiServiceService);
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private loginService = inject(LoginServiceService);
  private state = inject(SearchStateService);
  private themeService = inject(ThemeService);


  loading = false;
  PRODUCT_LIMIT: number = environment.PRODUCT_LIMIT;
  DFT_CATALOG: string = environment.DFT_CATALOG_ID;
  showDrawer = false;
  keywords: string | undefined = undefined;
  searchField = new FormControl();
  feedback = false;
  providerThemeName = environment.providerThemeName;
  private navigatingToDetail = false;
  private destroy$ = new Subject<void>();

  viewMode: 'grid' | 'list' = 'grid';

  protected readonly faChevronRight = faChevronRight;
  protected readonly faMagnifyingGlassPlus = faMagnifyingGlassPlus;
  marketplaceHomeUrl = '/search';

  // Sidebar filters
  rootCategories: Category[] = [];
  categoryOptions: SelectOption[] = [];
  selectedCategoryId: string | null = null;
  activeCategoryName: string | null = null;
  catalogOptions: SelectOption[] = [];
  selectedCatalogId: string | null = null;
  // With catalog management off, catalogs aren't something buyers browse by — hide the filter
  // and never send a catalogId (a stale one could still be sitting in the saved search state).
  readonly catalogFilterEnabled: boolean = environment.CATALOG_MANAGEMENT_ENABLED;
  primaryCategoriesMode = searchCategoriesConfig.primaryCategoriesMode;
  primaryRootName = searchCategoriesConfig.primaryRootName;

  // Private offerings section 
  privateItems: ProductOffering[] = [];
  privatePage = 1;
  privateTotal = 0;
  privateLoading = true;
  privateLoadingMore = false;
  readonly PRIVATE_LIMIT = 6;

  // Public offerings section 
  publicItems: ProductOffering[] = [];
  publicPage = 1;
  publicTotal = 0;
  publicLoading = true;
  publicLoadingMore = false;
  readonly PUBLIC_LIMIT = 6;

  get publicHasMore(): boolean {
    return this.publicItems.length < this.publicTotal;
  }

  get privateHasMore(): boolean {
    return this.privateItems.length < this.privateTotal;
  }

  get hasPrivateOfferings(): boolean {
    return this.privateTotal > 0;
  }

  /** Public catalogue / private offers tabs, same as the catalogue details page. */
  offerTab: 'public' | 'private' = 'public';
  /** Stays visible while the private tab is open even if a filter empties it, so the
   * user isn't stranded on a tab bar that just disappeared. */
  get showOfferTabs(): boolean {
    return this.hasPrivateOfferings || this.offerTab === 'private';
  }

  constructor() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'CloseFeedback') {
          this.feedback = false;
          this.cdr.markForCheck();
        }
      })
  }

  async ngOnInit() {
    this.themeService.currentTheme$
      .pipe(takeUntil(this.destroy$))
      .subscribe(theme => {
        this.marketplaceHomeUrl = theme?.links?.marketplaceHomeUrl || '/search';
        this.cdr.markForCheck();
      });

    this.router.events
      .pipe(takeUntil(this.destroy$))
      .subscribe(event => {
        if (event instanceof NavigationStart) {
          // Detecta navegación al detalle del producto
          if (event.url.startsWith('/search/urn:ngsi-ld:product-offering')) {
            this.navigatingToDetail = true;
          } else {
            this.navigatingToDetail = false;
          }
        }
      });

    // The URL is the source of truth for the search and its filters, so a reload, a shared
    // link or the back button land on the same results. `;keywords=` is the old matrix-param
    // form, still read so existing links keep working (syncUrl() rewrites it to `?keyword=`).
    const query = this.route.snapshot.queryParamMap;
    this.keywords = (query.get('keyword') || this.route.snapshot.paramMap.get('keywords'))?.trim() || undefined;
    this.searchField.setValue(this.keywords ?? null, { emitEvent: false });

    await this.loadCategoryOptions();
    if (this.catalogFilterEnabled) {
      await this.loadCatalogOptions();
    }

    this.selectedCategoryId = query.get('category');
    this.activeCategoryName = this.categoryOptions.find(o => o.value === this.selectedCategoryId)?.label ?? null;
    this.selectedCatalogId = this.catalogFilterEnabled ? query.get('catalog') : null;
    this.offerTab = query.get('tab') === 'private' ? 'private' : 'public';
    const sort = query.get('sort');
    this.sort = this.sortOptions.find(option => option.value === sort)?.value ?? 'recent';

    // The saved state only adds how many "load more" pages were open, and only applies when
    // it was saved for this very search (e.g. back from an offer's details).
    if (this.state.hasState() && this.stateMatchesFilters()) {
      await Promise.all([
        this.loadPublicOfferings(this.state.publicPage || 1),
        this.loadPrivateOfferings(this.state.privatePage || 1),
      ]);
    } else {
      await this.refreshOfferings();
    }
    this.syncUrl();
    this.cdr.markForCheck();

    // Emptying the field (typing it away or the clear button) drops the active search. Only
    // when one is active, so programmatic resets don't loop back here.
    this.searchField.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(async v => {
        if (!v && this.keywords !== undefined) {
          this.keywords = undefined;
          this.syncUrl();
          await this.refreshOfferings();
          this.cdr.markForCheck();
        }
      });
    setTimeout(() => {
      const userInfo = this.localStorage.getValidLoginInfo();

      // The user is logged in
      if (userInfo) {
        if (environment.feedbackCampaign) {
          const feedbackInfo = this.localStorage.getObject('feedback') as FeedbackInfo;

          if (JSON.stringify(feedbackInfo) === '{}') {
            const wantsFeedback = {
              "expire": environment?.feedbackCampaignExpiration ?? Math.floor(addDuration(1, 'weeks').getTime() / 1000),
            }
            this.localStorage.setObject('feedback', wantsFeedback);
            this.feedback = true;
          } else {
            if ("expire" in feedbackInfo) {
              const expiration = feedbackInfo?.expire ?? 0
              if (((expiration - nowEpochSeconds()) - 4) < 0 && ((environment.feedbackCampaignExpiration - nowEpochSeconds()) - 4) > 0) {
                const wantsFeedback: FeedbackInfo = {
                  "expire": environment?.feedbackCampaignExpiration,
                }
                if ("approval" in feedbackInfo) {
                  wantsFeedback.approval = feedbackInfo.approval
                }
                this.localStorage.setObject('feedback', wantsFeedback)
              }
            } else {
              const wantsFeedback: FeedbackInfo = {
                "expire": environment?.feedbackCampaignExpiration,
              }
              if ("approval" in feedbackInfo) {
                wantsFeedback.approval = feedbackInfo.approval
              }
              this.localStorage.setObject('feedback', wantsFeedback)
            }

            if ("approval" in feedbackInfo) {
              this.feedback = false;
            } else {
              this.feedback = true;
            }

          }

        }
      }
      this.cdr.markForCheck();
    });
  }

  @HostListener('document:click')
  onClick() {
    if (this.showDrawer) {
      this.showDrawer = false;
    }
  }

  ngOnDestroy() {
    if (this.navigatingToDetail) {
      return;
    }
    this.state.clear();
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ------------------------------------------------------------------
  // Sidebar filters (category + catalog)
  // ------------------------------------------------------------------

  private async loadCategoryOptions(): Promise<void> {
    try {
      const roots = await this.api.getDefaultCategories();
      const list = Array.isArray(roots) ? roots : [];

      if (this.primaryCategoriesMode === 'catalogFirstLevel') {
        this.rootCategories = list;
      } else {
        const primaryRoot = list.find(c => c?.name === this.primaryRootName);
        const children = primaryRoot?.id
          ? await this.api.getCategoriesByParentId(primaryRoot.id).catch(() => [])
          : [];
        this.rootCategories = Array.isArray(children) ? children : [];
      }

      this.categoryOptions = this.rootCategories
        .filter((c): c is Category & { id: string } => !!c.id)
        .map(c => ({ value: c.id, label: c.name ?? '' }));
    } catch {
      this.rootCategories = [];
      this.categoryOptions = [];
    }
    this.cdr.markForCheck();
  }

  private async loadCatalogOptions(): Promise<void> {
    try {
      const catalogs = await fetchAllPages(params => this.api.getCatalogsPaged(params));
      this.catalogOptions = catalogs
        .filter(c => !!c?.id)
        .map(c => ({ value: c.id, label: c.name ?? '' }));
    } catch {
      this.catalogOptions = [];
    }
    this.cdr.markForCheck();
  }

  async onCategoryChange(value: unknown): Promise<void> {
    this.selectedCategoryId = (value as string | null | undefined) ?? null;
    this.activeCategoryName = this.categoryOptions.find(o => o.value === value)?.label ?? null;
    this.syncUrl();
    await this.refreshOfferings();
  }

  async onCatalogChange(value: unknown): Promise<void> {
    this.selectedCatalogId = (value as string | null | undefined) ?? null;
    this.syncUrl();
    await this.refreshOfferings();
  }

  selectOfferTab(tab: 'public' | 'private'): void {
    if (tab === this.offerTab) return;
    this.offerTab = tab;
    this.syncUrl();
    this.saveStandardState();
  }

  // ------------------------------------------------------------------
  // Offerings loading — classic forward/backward pagination,
  // one independent page per section.
  // ------------------------------------------------------------------

  async refreshOfferings(): Promise<void> {
    this.loading = true;
    try {
      await Promise.all([
        this.loadPublicOfferings(1),
        this.loadPrivateOfferings(1),
      ]);
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  /** `append: true` (a "load more" click) fetches just the next chunk and appends it;
   * otherwise (initial load, filter change, or restoring saved state) it fetches every
   * item from the start up to `page` in one request and replaces the list. */
  /** What the user chose to sort by. "Recently added" is the default: asked for no order, the server answers with the
   * oldest first, which leaves what was just published at the very end. */
  sort: 'recent' | 'name_asc' | 'name_desc' = 'recent';
  readonly sortOptions: { value: 'recent' | 'name_asc' | 'name_desc'; label: string }[] = [
    { value: 'recent', label: 'CATALOGS._sort_recent' },
    { value: 'name_asc', label: 'CATALOGS._sort_name_asc' },
    { value: 'name_desc', label: 'CATALOGS._sort_name_desc' },
  ];

  /** What the sort asks the server for. A search with an engine behind it is ordered by relevance, which "recent"
   * (the default, not a choice) would undo; choosing a name does ask for that order. */
  private get offerOrder(): { orderBy?: string; orderDirection?: 'asc' | 'desc' } {
    switch (this.sort) {
      case 'name_asc': return { orderBy: 'name', orderDirection: 'asc' };
      case 'name_desc': return { orderBy: 'name', orderDirection: 'desc' };
      default: return this.keywords && environment.SEARCH_ENABLED ? {} : { orderBy: 'lastUpdate', orderDirection: 'desc' };
    }
  }

  selectSort(sort: 'recent' | 'name_asc' | 'name_desc'): void {
    this.sort = sort;
    this.syncUrl();
    void this.refreshOfferings();
  }

  async loadPublicOfferings(page: number, options?: { append?: boolean }): Promise<void> {
    const append = options?.append ?? false;
    if (append) {
      this.publicLoadingMore = true;
    } else {
      this.publicLoading = true;
    }
    try {
      const result = await this.api.getOfferingsPaged({
        limit: append ? this.PUBLIC_LIMIT : page * this.PUBLIC_LIMIT,
        offset: append ? this.publicItems.length : 0,
        categoryIds: this.selectedCategoryId ? [this.selectedCategoryId] : undefined,
        catalogId: this.selectedCatalogId ?? undefined,
        keywords: this.keywords,
        visibility: 'public',
        ...this.offerOrder,
      });
      const enriched = await this.api.getProductsDetails(result.items);
      this.publicItems = append ? [...this.publicItems, ...enriched] : enriched;
      this.publicTotal = result.total;
      this.publicPage = page;
      this.saveStandardState();
    } finally {
      if (append) {
        this.publicLoadingMore = false;
      } else {
        this.publicLoading = false;
      }
      this.cdr.markForCheck();
    }
  }

  async loadPrivateOfferings(page: number, options?: { append?: boolean }): Promise<void> {
    const append = options?.append ?? false;
    // Logged-out visitors can't have any private/ad-hoc offers targeted at them —
    // skip the request entirely rather than querying with no resolvable partyId.
    if (!this.localStorage.getValidLoginInfo()) {
      this.privateItems = [];
      this.privateTotal = 0;
      this.privatePage = 1;
      this.offerTab = 'public';
      this.cdr.markForCheck();
      return;
    }
    if (append) {
      this.privateLoadingMore = true;
    } else {
      this.privateLoading = true;
    }
    try {
      const result = await this.api.getOfferingsPaged({
        limit: append ? this.PRIVATE_LIMIT : page * this.PRIVATE_LIMIT,
        offset: append ? this.privateItems.length : 0,
        categoryIds: this.selectedCategoryId ? [this.selectedCategoryId] : undefined,
        catalogId: this.selectedCatalogId ?? undefined,
        keywords: this.keywords,
        visibility: 'private',
        ...this.offerOrder,
      });
      const enriched = await this.api.getProductsDetails(result.items);
      this.privateItems = append ? [...this.privateItems, ...enriched] : enriched;
      this.privateTotal = result.total;
      this.privatePage = page;
      this.saveStandardState();
    } finally {
      if (append) {
        this.privateLoadingMore = false;
      } else {
        this.privateLoading = false;
      }
      this.cdr.markForCheck();
    }
  }

  // Arrow-function class fields (not methods) so they keep `this` bound when used as
  // bare event-handler references from the template.
  loadMorePublicOfferings = async (): Promise<void> => {
    if (this.publicLoadingMore || !this.publicHasMore) return;
    await this.loadPublicOfferings(this.publicPage + 1, { append: true });
  }

  loadMorePrivateOfferings = async (): Promise<void> => {
    if (this.privateLoadingMore || !this.privateHasMore) return;
    await this.loadPrivateOfferings(this.privatePage + 1, { append: true });
  }

  private saveStandardState(): void {
    this.state.save({
      keywords: this.keywords,
      selectedCategoryId: this.selectedCategoryId,
      selectedCatalogId: this.selectedCatalogId,
      activeCategoryName: this.activeCategoryName,
      offerTab: this.offerTab,
      sort: this.sort,
      publicPage: this.publicPage,
      privatePage: this.privatePage,
    });
  }

  // ------------------------------------------------------------------
  // Search bar
  // ------------------------------------------------------------------

  /** Mirrors the search and its filters into the query string (defaults left out). Navigating
   * to the current route with replaceUrl just rewrites the URL: the component is reused, not
   * reloaded, and no history entry is added per keystroke or filter change. */
  syncUrl(): void {
    this.router.navigate(['/search'], {
      queryParams: {
        keyword: this.keywords || null,
        category: this.selectedCategoryId || null,
        catalog: this.selectedCatalogId || null,
        tab: this.offerTab === 'private' ? 'private' : null,
        sort: this.sort === 'recent' ? null : this.sort,
      },
      replaceUrl: true,
    });
  }

  private stateMatchesFilters(): boolean {
    return (this.state.keywords ?? undefined) === this.keywords
      && this.state.selectedCategoryId === this.selectedCategoryId
      && this.state.selectedCatalogId === this.selectedCatalogId
      && this.state.sort === this.sort;
  }

  async onUnifiedSearch(): Promise<void> {
    this.keywords = this.searchField.value?.trim() || undefined;
    this.syncUrl();
    await this.refreshOfferings();
  }

}
