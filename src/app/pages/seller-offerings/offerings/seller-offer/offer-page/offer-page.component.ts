import { ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { OfferComponent } from 'src/app/shared/forms/offer/offer.component';
import { belongsToParty } from 'src/app/shared/session-ownership.util';
import { environment } from 'src/environments/environment';
import { ButtonComponent } from '../../../../../shared/button/button.component';
import { NotFoundStateComponent } from '../../../../../shared/not-found-state/not-found-state.component';
import { LoadingSpinnerComponent } from '../../../../../shared/loading-spinner/loading-spinner.component';
import { OfferComponent as OfferComponent_1 } from '../../../../../shared/forms/offer/offer.component';
import { OfferPreviewModalComponent } from '../../../../../shared/forms/offer/offer-preview-modal/offer-preview-modal.component';
import type { ProductOffering } from 'src/app/models/tmf/product-catalog';
import type { StoredOffering } from 'src/app/shared/forms/offer/offer.model';

/** The page of the offer form, to make an offer (`.../new`) or to edit one (`.../:id`), in the section of offers, of
 * datasets or of APIs. The form does the work; the page knows the section it was opened from, the party it works for and,
 * when editing, loads the offer; and it hands the preview over to the form. */
@Component({
    selector: 'offer-page',
    templateUrl: './offer-page.component.html',
    imports: [ButtonComponent, NotFoundStateComponent, LoadingSpinnerComponent, OfferComponent_1, OfferPreviewModalComponent, TranslatePipe]
})
export class OfferPageComponent implements OnInit, OnDestroy, LeaveConfirmable {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(ApiServiceService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private notificationService = inject(NotificationService);
  private translate = inject(TranslateService);
  private cdr = inject(ChangeDetectorRef);

  /** The offer being edited, when there is one */
  offer?: StoredOffering;
  loading = false;
  previewProductOff: ProductOffering | null = null;
  previewSubmitMode: 'create' | 'update' | null = null;
  partyId = '';

  private destroy$ = new Subject<void>();
  @ViewChild(OfferComponent) private offerForm?: OfferComponent;

  constructor() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type !== 'ChangedSession') return;
        this.initPartyInfo();
        this.cdr.markForCheck();
        // Another organization is not the one that owns the offer being edited
        if (this.isUpdate && !belongsToParty(this.offer, this.partyId)) {
          this.notificationService.showInfo(this.translate.instant('UPDATE_OFFER._wrong_org_notice'));
          this.goBack();
        }
      });
  }

  async ngOnInit() {
    this.initPartyInfo();
    if (!this.isUpdate) return;
    this.loading = true;
    try {
      // The form (app-offer-form) loads the product specification, categories and prices of the offer itself
      this.offer = await this.api.getProductById(this.route.snapshot.paramMap.get('id')!);
    } catch (error) {
      console.error('Error loading offer', error);
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** Editing an offer (the route has its id) rather than making one */
  get isUpdate(): boolean {
    return this.route.snapshot.paramMap.has('id');
  }

  get notFound(): boolean {
    return this.isUpdate && !this.loading && !this.offer;
  }

  /** Opened from the APIs section: the offer sells an API */
  get apiOffer(): boolean {
    return environment.API_ACCESS_ENABLED && this.route.snapshot.data['api'] === true;
  }

  /** Opened from the blueprints section: the offer sells a blueprint */
  get blueprintOffer(): boolean {
    return environment.BLUEPRINTS_ENABLED && this.route.snapshot.data['blueprint'] === true;
  }

  /** Opened from the software section: the offer sells a software */
  get softwareOffer(): boolean {
    return environment.SOFTWARE_ENABLED && this.route.snapshot.data['software'] === true;
  }

  /** Opened from the datasets section: the offer sells a dataset */
  get dataset(): boolean {
    return environment.DATASETS_ENABLED && this.route.snapshot.data['dataset'] === true;
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: string }) => element.id == aux.logged_as);
        if (!loggedOrg) return;
        this.partyId = loggedOrg.partyId;
      }
    }
  }

  confirmLeave(): boolean | Promise<boolean> {
    return this.offerForm?.confirmLeave() ?? true;
  }

  /** Back to the section the offer was opened from: offers, datasets or APIs. */
  goBack() {
    this.router.navigate([this.dataset ? SellerOfferingsPaths.datasets.list() : this.apiOffer ? SellerOfferingsPaths.apis.list() : this.blueprintOffer ? SellerOfferingsPaths.blueprints.list() : this.softwareOffer ? SellerOfferingsPaths.software.list() : SellerOfferingsPaths.offers.list()]);
  }

  onPreviewRequested(productOff: ProductOffering, submitMode: 'create' | 'update' | null = null): void {
    this.previewProductOff = productOff;
    this.previewSubmitMode = submitMode;
  }

  onPreviewSubmitted(action: 'draft' | 'publish' | 'update'): void {
    this.closePreview();
    if (action === 'draft') this.offerForm?.saveDraft();
    else if (action === 'publish') this.offerForm?.publish();
    else this.offerForm?.confirmUpdate();
  }

  closePreview(): void {
    this.previewProductOff = null;
    this.previewSubmitMode = null;
  }
}
