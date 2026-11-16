import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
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

@Component({
  selector: 'update-offer',
  templateUrl: './update-offer.component.html',
  styleUrl: './update-offer.component.css'
})
export class UpdateOfferComponent implements OnInit, OnDestroy, LeaveConfirmable {
  offer: any;
  loading = false;

  get notFound(): boolean {
    return !this.loading && !this.offer;
  }
  previewProductOff: any = null;
  previewSubmitMode: 'create' | 'update' | null = null;
  partyId: any = '';

  errorMessage: any = '';
  showError: boolean = false;

  private destroy$ = new Subject<void>();

  @ViewChild(OfferComponent) private offerForm?: OfferComponent;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private api: ApiServiceService,
    private localStorage: LocalStorageService,
    private eventMessage: EventMessageService,
    private notificationService: NotificationService,
    private translate: TranslateService
  ) {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          if (!belongsToParty(this.offer, this.partyId)) {
            this.notificationService.showInfo(this.translate.instant('UPDATE_OFFER._wrong_org_notice'));
            this.goBack();
          }
        }
      })

  }

  async ngOnInit() {
    this.initPartyInfo();
    this.loading = true;
    const id = this.route.snapshot.paramMap.get('id')!;
    try {
      // The form (app-offer-form) loads the product specification, categories and prices of the offer itself
      this.offer = await this.api.getProductById(id);
    } catch (error) {
      console.error('Error loading offer', error);
    } finally {
      this.loading = false;
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        let loggedOrg = aux.organizations.find((element: { id: any; }) => element.id == aux.logged_as)
        if (!loggedOrg) return;
        this.partyId = loggedOrg.partyId
      }
    }
  }

  confirmLeave(): boolean | Promise<boolean> {
    return this.offerForm?.confirmLeave() ?? true;
  }

  /** Back to the section the offer was opened from: the offers one, or the datasets one for the offer of a dataset. */
  goBack() {
    const inDatasets = environment.DATASETS_ENABLED && this.route.snapshot.data['dataset'] === true;
    const inApis = environment.API_ACCESS_ENABLED && this.route.snapshot.data['api'] === true;
    this.router.navigate([inDatasets ? SellerOfferingsPaths.datasets.list() : inApis ? SellerOfferingsPaths.apis.list() : SellerOfferingsPaths.offers.list()]);
  }

  onPreviewRequested(productOff: any, submitMode: 'create' | 'update' | null = null): void {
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
