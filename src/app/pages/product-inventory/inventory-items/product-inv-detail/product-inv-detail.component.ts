import { ChangeDetectorRef, Component, OnDestroy, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { Location, NgClass } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { faBox } from '@fortawesome/pro-solid-svg-icons';
import type { AttachmentRefOrValue, ProductOffering, ProductOfferingTerm, ProductSpecification } from 'src/app/models/tmf/product-catalog';
import type { ResourceSpecification } from 'src/app/models/tmf/resource-catalog';
import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
import { InventoryProduct } from '../../inventory-product.model';
import { licenseTermOf, TermsFile, termsFilesOf } from 'src/app/models/offering-terms';
import { CharacteristicGroups, characteristicGroupsOf } from 'src/app/models/product-characteristics';
import { TableColumn } from 'src/app/models/table-column.model';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { InventoryItem, ProductInventoryServiceService } from 'src/app/services/product-inventory-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { ProductInventoryPaths } from '../../product-inventory.paths';
import { SoldAccess, soldAccessOf } from 'src/app/shared/access-info/sold-access';
import { inventoryStatusBadgeVariant, inventoryStatusLabel } from 'src/app/shared/badge/badge.component';
import { EventMessageService } from 'src/app/services/event-message.service';
import { environment } from 'src/environments/environment';
import { Subject, takeUntil } from 'rxjs';
import { ButtonComponent } from '../../../../shared/button/button.component';
import { LoadingSpinnerComponent } from '../../../../shared/loading-spinner/loading-spinner.component';
import { ContentCardComponent } from '../../../../shared/content-card/content-card.component';
import { EmptyStateComponent } from '../../../../shared/empty-state/empty-state.component';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { BadgeComponent } from '../../../../shared/badge/badge.component';
import { MarkdownComponent } from 'ngx-markdown';
import { AccessInfoComponent } from '../../../../shared/access-info/access-info.component';
import { TableInputComponent } from '../../../../shared/forms/table-input/table-input.component';
import { TranslatePipe } from '@ngx-translate/core';
import { LocaleDatePipe } from '../../../../shared/pipes/locale-date.pipe';
import { AlertComponent } from '../../../../shared/alert/alert.component';

type Product = ProductOffering;

/** A description longer than this is shown cut, with a button to read the rest. */
const LONG_DESCRIPTION = 320;

/** The detail of a product the user has acquired, at its own address (`products/:id`): what it is, where it is read when it
 * is a dataset or an API, what it is made of and under which terms. Nothing here changes the purchase: that is done from the
 * inventory list. Coming from the list, the item it already has goes along (`state: { inv }`), so it is not read again;
 * opened by its address, it is read by its id. */
@Component({
    selector: 'app-product-inv-detail',
    templateUrl: './product-inv-detail.component.html',
    styleUrl: './product-inv-detail.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ButtonComponent, LoadingSpinnerComponent, ContentCardComponent, EmptyStateComponent, FaIconComponent, BadgeComponent, MarkdownComponent, NgClass, AccessInfoComponent, TableInputComponent, TranslatePipe, LocaleDatePipe, AlertComponent]
})
export class ProductInvDetailComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiServiceService);
  private accountService = inject(AccountServiceService);
  private localStorage = inject(LocalStorageService);
  private inventoryServ = inject(ProductInventoryServiceService);
  private location = inject(Location);
  private eventMessage = inject(EventMessageService);


  id = '';
  loading = true;
  notFound = false;
  partyId = '';
  productOff: Product | undefined;
  check_logged = false;
  /** The pictures of the product; the first one is its thumbnail. */
  images: AttachmentRefOrValue[] = [];
  /** What the product carries that is not a picture: its documents. */
  attatchments: AttachmentRefOrValue[] = [];
  serviceSpecs: ServiceSpecification[] = [];
  resourceSpecs: ResourceSpecification[] = [];
  /** What the product sells that is read at an address (a dataset or an API), from its specifications; null for any other. */
  access: SoldAccess | null = null;
  prod: InventoryProduct = {};
  prodSpec: ProductSpecification = {};
  /** The text of the license and the files of conditions of the offering, and its service level agreement. */
  licenseTerm: ProductOfferingTerm | undefined = undefined;
  termsFiles: TermsFile[] = [];
  sla: string | undefined;
  /** The name of the organization that sells it; empty until read, and when it cannot be. */
  sellerName = '';

  /** What the buyer chose when buying it, and what the product includes. */
  features: CharacteristicGroups = { configured: [], included: [] };

  descriptionOpen = false;

  /** The offering (or its specification) of the item could not be read: the page shows what the inventory has. */
  offeringUnavailable = false;

  readonly faBox = faBox;
  readonly statusBadgeVariant = inventoryStatusBadgeVariant;
  readonly statusLabel = inventoryStatusLabel;

  readonly specColumns: TableColumn<ServiceSpecification | ResourceSpecification>[] = [
    { header: 'OFFERINGS._name', getValue: spec => spec.name, cellClass: spec => this.hasLongWord(spec.name, 20) ? 'break-all' : 'break-words' },
    { header: 'PRODUCT_DETAILS._description', hideOnMobile: true, getValue: spec => spec.description || '-' },
  ];

  constructor() {
    // The product belongs to the organization the user was acting as: with another one it is no longer theirs to see
    this.eventMessage.messages$.pipe(takeUntil(this.destroy$)).subscribe(event => {
      if (event.type === 'ChangedSession') this.router.navigate([ProductInventoryPaths.products()]);
    });
  }

  private destroy$ = new Subject<void>();

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  async ngOnInit() {
    this.handleLoginState();

    this.id = this.route.snapshot.paramMap.get('id') ?? '';
    if (!this.id) {
      this.loading = false;
      return;
    }

    try {
      // Whoever navigated here can hand over the item it already has (`state: { inv }`), which spares the GET by id. A reload
      // or a shared link has no state, and reads it by id.
      const handedOver = history.state?.inv as InventoryProduct | undefined;
      const usingHandedOver = !!handedOver && String(handedOver.id) === String(this.id);
      this.prod = usingHandedOver ? handedOver : await this.inventoryServ.getProduct(this.id, this.partyId) as InventoryProduct;
      // What was handed over is a copy that may be old (the browser keeps it when the page is reloaded): it is what is shown
      // first, and the item is read again meanwhile
      const fresh = usingHandedOver ? this.inventoryServ.getProduct(this.id, this.partyId).catch(() => null) : undefined;

      // The item is the user's even when its offering is gone: what cannot be read is left out and flagged, not hidden
      // behind a "not found"
      let offering: ProductOffering | undefined;
      try {
        offering = await this.api.getProductById(this.prod.productOffering!.id);
      } catch (error) {
        console.error('Error fetching the offering of the inventory item:', error);
        this.offeringUnavailable = true;
      }

      if (offering) {
        try {
          this.prodSpec = await this.api.getProductSpecification(offering.productSpecification!.id!);
        } catch (error) {
          console.error('Error fetching the specification of the inventory item:', error);
          this.offeringUnavailable = true;
        }

        this.productOff = {
          id: offering.id,
          name: offering.name,
          category: offering.category,
          description: offering.description,
          lastUpdate: offering.lastUpdate,
          attachment: this.prodSpec?.attachment ?? [],
          productOfferingTerm: offering.productOfferingTerm,
          serviceLevelAgreement: offering.serviceLevelAgreement,
          version: offering.version
        };

        this.organizeAttachments();
        this.licenseTerm = licenseTermOf(offering.productOfferingTerm);
        this.termsFiles = termsFilesOf(offering.productOfferingTerm);
        this.sla = offering.serviceLevelAgreement?.name;
      }
      this.features = characteristicGroupsOf(this.prod.productCharacteristic, this.prodSpec?.productSpecCharacteristic);

      // Fetch service & resource specs concurrently
      await this.fetchSpecifications();

      this.cdr.detectChanges();
      void this.loadSeller();
      if (fresh) void this.useFresh(fresh);
    } catch (error) {
      console.error('Error fetching product details:', error);
      this.notFound = true;
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  private handleLoginState() {
    const aux = this.localStorage.getValidLoginInfo();

    this.check_logged = !!aux;
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find(element => element.id == aux.logged_as);
        if (loggedOrg) {
          this.partyId = loggedOrg.partyId;
        }
      }
    }
    this.cdr.detectChanges();
  }

  private organizeAttachments() {
    const profile = this.productOff?.attachment?.filter(item => item.name === 'Profile Picture') ?? [];

    if (profile.length === 0) {
      this.images = this.productOff?.attachment?.filter(item => item.attachmentType === 'Picture') ?? [];
      this.attatchments = this.productOff?.attachment?.filter(item => item.attachmentType !== 'Picture') ?? [];
    } else {
      this.images = profile;
      this.attatchments = this.productOff?.attachment?.filter(item => item.name !== 'Profile Picture') ?? [];
    }
  }

  private async fetchSpecifications() {
    // A specification that cannot be read is left out and flagged, the rest of the page is still shown
    const read = <T>(request: Promise<T>): Promise<T | null> => request.catch(error => {
      console.error('Error fetching a specification of the inventory item:', error);
      this.offeringUnavailable = true;
      return null;
    });
    const serviceSpecRequests = this.prodSpec?.serviceSpecification?.map(spec =>
      read(this.api.getServiceSpec(spec.id!))
    ) ?? [];
    const resourceSpecRequests = this.prodSpec?.resourceSpecification?.map(spec =>
      read(this.api.getResourceSpec(spec.id!))
    ) ?? [];

    const [allServiceSpecs, allResourceSpecs] = await Promise.all([
      Promise.all(serviceSpecRequests),
      Promise.all(resourceSpecRequests)
    ]);
    const serviceSpecs = allServiceSpecs.filter((spec): spec is ServiceSpecification => spec != null);
    const resourceSpecs = allResourceSpecs.filter((spec): spec is ResourceSpecification => spec != null);

    this.serviceSpecs = serviceSpecs;
    this.resourceSpecs = resourceSpecs;
    this.access = soldAccessOf(serviceSpecs, resourceSpecs);
  }

  /** The item as it is now, when it could be read: its state and what the buyer chose may have changed since the list. */
  private async useFresh(fresh: Promise<InventoryItem | null>): Promise<void> {
    const item = await fresh as InventoryProduct | null;
    if (!item?.id || String(item.id) !== String(this.prod?.id)) return;
    this.prod = item;
    this.features = characteristicGroupsOf(item.productCharacteristic, this.prodSpec?.productSpecCharacteristic);
    this.cdr.detectChanges();
  }

  /** The seller, told apart in the specification by the configured role. The detail does not wait for it, and it is not
   * missed when it cannot be read. */
  private async loadSeller(): Promise<void> {
    const seller = this.prodSpec?.relatedParty?.find(
      party => party.role == environment.SELLER_ROLE && party.id?.includes('organization')
    );
    if (!seller?.id) return;
    try {
      const organization = await this.accountService.getOrgInfo(seller.id);
      this.sellerName = organization?.tradingName ?? '';
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error reading the seller of the product:', error);
    }
  }

  /** Back to where the user came from, which keeps the filter of the list; with no previous page in the app (opened by its
   * address) to the list of products. */
  back() {
    if (this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
    } else {
      this.router.navigate([ProductInventoryPaths.products()]);
    }
  }

  /** The thumbnail of the product, if it has a picture. */
  get thumbnail(): string | undefined {
    return this.images.at(0)?.url;
  }

  get isLongDescription(): boolean {
    return (this.productOff?.description?.length ?? 0) > LONG_DESCRIPTION;
  }

  hasLongWord(str: string | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

  openLink(url: string | undefined): void {
    if (url) window.open(url, '_blank', 'noopener');
  }

}
