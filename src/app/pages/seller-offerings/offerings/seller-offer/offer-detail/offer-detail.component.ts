import { CommonModule, formatDate } from '@angular/common';
import { NewTabLinkDirective } from 'src/app/shared/new-tab-link/new-tab-link.directive';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarkdownModule } from 'ngx-markdown';
import { TranslateModule } from '@ngx-translate/core';
import { OFFER_KIND_API, OFFER_KIND_SOFTWARE, offerKindLabelKey, offerKindOf } from 'src/app/models/offer-kind.model';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { BadgeComponent, BadgeStatus } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { ExpandableList } from 'src/app/shared/show-more/expandable-list';
import { ShowMoreComponent } from 'src/app/shared/show-more/show-more.component';
import { TabDirective } from 'src/app/shared/tabs/tab.directive';
import { TabsComponent } from 'src/app/shared/tabs/tabs.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { OfferKindDetailComponent } from '../offer-kind-detail/offer-kind-detail.component';
import { productSpecPathsOf, SellerOfferingsPaths } from '../../../seller-offerings.paths';

/** The detail of an offer shown in the bottom dock of the offers list: its own data plus jumps to the
 * resources it is made of (specification, service/resource specs, categories, bundled offers). What the
 * list does not carry (spec, price plans) is fetched when the offer changes. */
@Component({
    selector: 'app-offer-detail',
    imports: [NewTabLinkDirective, CommonModule, RouterLink, TranslateModule, BadgeComponent, ButtonComponent, LoadingSpinnerComponent, CopyButtonComponent, OfferKindDetailComponent, ShowMoreComponent, MarkdownModule, TabsComponent, TabDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './offer-detail.component.html'
})
export class OfferDetailComponent {
  /** Asks the page to start a custom offer from the open one (only offered when its first price plan is of type custom). */
  @Output() createCustom = new EventEmitter<any>();

  offer: any;
  /** Which long lists are open past their first items. */
  readonly vis = new ExpandableList();
  spec: any;
  /** The address of the file of a dataset offer, once the dataset is read. */
  fileUrl?: string;
  /** The open tab of the detail; each offer starts on the general one. */
  activeTab = 'general';
  prices: any[] = [];
  loading = false;
  /** Discards the answer of a request made for an offer that is no longer the open one. */
  private requestId = 0;

  @Input() set value(offer: any) {
    this.offer = offer;
    this.vis.reset();
    this.activeTab = 'general';
    this.load(offer);
  }

  constructor(private api: ApiServiceService) { }

  get kindLabelKey(): string | null {
    const kind = offerKindOf(this.offer);
    return kind ? offerKindLabelKey(kind) : null;
  }

  /** An API offer shows what it sells (where it is served, its operations) in a tab of its own. */
  get isApi(): boolean {
    return offerKindOf(this.offer) === OFFER_KIND_API;
  }

  /** A software offer shows how it is deployed and its configuration in a tab of its own. */
  get isSoftware(): boolean {
    return offerKindOf(this.offer) === OFFER_KIND_SOFTWARE;
  }

  /** The offer's license, a term named `License` whose description is markdown. */
  get license(): any {
    return (this.offer?.productOfferingTerm ?? []).find((term: any) => term.name === 'License' && term.description);
  }

  /** The terms other than the license, which has its own tab. */
  get otherTerms(): any[] {
    return (this.offer?.productOfferingTerm ?? []).filter((term: any) => term.name !== 'License');
  }

  /** Whether the offer is in force today, told from `validFor` alone (it does not touch the lifecycle status). Null without a validity. */
  get validity(): { status: BadgeStatus; label: string; params?: { date: string } } | null {
    const start = this.offer?.validFor?.startDateTime ? new Date(this.offer.validFor.startDateTime) : null;
    const end = this.offer?.validFor?.endDateTime ? new Date(this.offer.validFor.endDateTime) : null;
    if (!start && !end) return null;
    const now = new Date();
    if (end && end < now) return { status: 'warning', label: 'OFFERINGS._validity_expired' };
    if (start && start > now) {
      return { status: 'info', label: 'OFFERINGS._validity_upcoming', params: { date: formatDate(start, 'dd/MM/yy', 'en-US') } };
    }
    return { status: 'success', label: 'OFFERINGS._validity_active' };
  }

  /** Same rule the list used to apply per row: the first price plan being `custom` makes the offer customizable. */
  get isCustomizable(): boolean {
    return this.prices[0]?.priceType?.toLowerCase() === 'custom';
  }

  editPath = (id: string) => SellerOfferingsPaths.offers.edit(id);
  serviceSpecPath = (id: string) => SellerOfferingsPaths.serviceSpecs.edit(id);
  resourceSpecPath = (id: string) => SellerOfferingsPaths.resourceSpecs.edit(id);

  get specPath(): string | null {
    const id = this.offer?.productSpecification?.id;
    return id ? productSpecPathsOf(offerKindOf(this.offer)).edit(id) : null;
  }

  /** The amount of a price plan: "9.99 EUR", empty when it has none. */
  amountLabel(plan: any): string {
    return plan?.price?.value != null ? `${plan.price.value} ${plan.price.unit ?? ''}`.trim() : '-';
  }

  private async load(offer: any) {
    const request = ++this.requestId;
    this.spec = undefined;
    this.fileUrl = undefined;
    this.prices = [];
    if (!offer) return;
    this.loading = true;
    const specId = offer.productSpecification?.id;
    const priceIds = (offer.productOfferingPrice ?? []).map((p: any) => p.id);
    const [spec, prices] = await Promise.all([
      specId ? this.api.getProductSpecification(specId).catch(() => undefined) : undefined,
      this.api.getProductPrices(priceIds).catch(() => []),
    ]);
    if (request !== this.requestId) return;
    this.spec = spec;
    this.prices = prices;
    this.loading = false;
  }
}
