import { ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { faBox } from '@fortawesome/pro-solid-svg-icons';
import { components } from 'src/app/models/product-catalog';
import { licenseTermOf, TermsFile, termsFilesOf } from 'src/app/models/offering-terms';
import { CharacteristicGroups, characteristicGroupsOf } from 'src/app/models/product-characteristics';
import { TableColumn } from 'src/app/models/table-column.model';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ProductInventoryServiceService } from 'src/app/services/product-inventory-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { SoldAccess, soldAccessOf } from 'src/app/shared/access-info/sold-access';
import { inventoryStatusBadgeVariant, inventoryStatusLabel } from 'src/app/shared/badge/badge.component';
import { environment } from 'src/environments/environment';

type Product = components['schemas']['ProductOffering'];
type ProductSpecification = components['schemas']['ProductSpecification'];
type AttachmentRefOrValue = components['schemas']['AttachmentRefOrValue'];

/** A description longer than this is shown cut, with a button to read the rest. */
const LONG_DESCRIPTION = 320;

/** The detail of a product the user has acquired: what it is, where it is read when it is a dataset or an API, what it is
 * made of and under which terms. Nothing here changes the purchase: that is done from the inventory list. */
@Component({
  selector: 'app-product-inv-detail',
  templateUrl: './product-inv-detail.component.html',
  styleUrl: './product-inv-detail.component.css'
})
export class ProductInvDetailComponent implements OnInit {

  /** When provided (embedded inline, e.g. from InventoryProductsComponent), used instead
   * of the :id route param, and back() emits closeRequested instead of navigating back. */
  @Input() productId?: string;
  /** When provided, used directly as the inventory item instead of re-fetching it via
   * getProduct() — avoids hitting the same request the caller's own list already made
   * (and, right now, a backend authorization bug on GET-by-id). Takes precedence over
   * productId/the route param. */
  @Input() inv?: any;
  @Output() closeRequested = new EventEmitter<void>();

  id: any;
  partyId: any = '';
  productOff: Product | undefined;
  check_logged = false;
  /** The pictures of the product; the first one is its thumbnail. */
  images: AttachmentRefOrValue[] = [];
  /** What the product carries that is not a picture: its documents. */
  attatchments: AttachmentRefOrValue[] = [];
  serviceSpecs: any[] = [];
  resourceSpecs: any[] = [];
  /** What the product sells that is read at an address (a dataset or an API), from its specifications; null for any other. */
  access: SoldAccess | null = null;
  prod: any = {};
  prodSpec: ProductSpecification = {};
  /** The text of the license and the files of conditions of the offering, and its service level agreement. */
  licenseTerm: any = undefined;
  termsFiles: TermsFile[] = [];
  sla: string | undefined;
  /** The name of the organization that sells it; empty until read, and when it cannot be. */
  sellerName = '';

  /** What the buyer chose when buying it, and what the product includes. */
  features: CharacteristicGroups = { configured: [], included: [] };

  descriptionOpen = false;
  idCopied = false;

  readonly faBox = faBox;
  readonly statusBadgeVariant = inventoryStatusBadgeVariant;
  readonly statusLabel = inventoryStatusLabel;

  readonly specColumns: TableColumn[] = [
    { header: 'OFFERINGS._name', getValue: (spec: any) => spec.name, cellClass: (spec: any) => this.hasLongWord(spec.name, 20) ? 'break-all' : 'break-words' },
    { header: 'PRODUCT_DETAILS._description', hideOnMobile: true, getValue: (spec: any) => spec.description || '-' },
  ];

  constructor(
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private api: ApiServiceService,
    private accountService: AccountServiceService,
    private localStorage: LocalStorageService,
    private notificationService: NotificationService,
    private inventoryServ: ProductInventoryServiceService,
    private location: Location
  ) {
  }

  async ngOnInit() {
    this.handleLoginState();

    if (!this.inv) {
      this.id = this.productId ?? this.route.snapshot.paramMap.get('id');
      if (!this.id) return;
    }

    try {
      if (this.inv) {
        this.prod = this.inv;
      } else {
        // Whoever navigated here can hand over the item it already has (`state: { inv }`), which spares the GET by id,
        // and the backend authorization bug on it. A reload or a shared link has no state, and reads it by id.
        const handedOver = history.state?.inv;
        this.prod = handedOver && String(handedOver.id) === String(this.id)
          ? handedOver
          : await this.inventoryServ.getProduct(this.id, this.partyId);
      }

      const offering = await this.api.getProductById(this.prod.productOffering.id);
      this.prodSpec = await this.api.getProductSpecification(offering.productSpecification.id);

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
      this.features = characteristicGroupsOf(this.prod.productCharacteristic, this.prodSpec?.productSpecCharacteristic);
      this.licenseTerm = licenseTermOf(offering.productOfferingTerm);
      this.termsFiles = termsFilesOf(offering.productOfferingTerm);
      this.sla = offering.serviceLevelAgreement?.name;

      // Fetch service & resource specs concurrently
      await this.fetchSpecifications();

      this.cdr.detectChanges();
      void this.loadSeller();
    } catch (error) {
      console.error('Error fetching product details:', error);
    }
  }

  private handleLoginState() {
    const aux = this.localStorage.getValidLoginInfo();

    this.check_logged = !!aux;
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: any; }) => element.id == aux.logged_as);
        if (loggedOrg) {
          this.partyId = loggedOrg.partyId;
        }
      }
    }
    this.cdr.detectChanges();
  }

  private organizeAttachments() {
    const profile = this.productOff?.attachment?.filter((item: any) => item.name === 'Profile Picture') ?? [];

    if (profile.length === 0) {
      this.images = this.productOff?.attachment?.filter((item: any) => item.attachmentType === 'Picture') ?? [];
      this.attatchments = this.productOff?.attachment?.filter((item: any) => item.attachmentType !== 'Picture') ?? [];
    } else {
      this.images = profile;
      this.attatchments = this.productOff?.attachment?.filter((item: any) => item.name !== 'Profile Picture') ?? [];
    }
  }

  private async fetchSpecifications() {
    const serviceSpecRequests = this.prodSpec?.serviceSpecification?.map((spec: any) =>
      this.api.getServiceSpec(spec.id)
    ) ?? [];
    const resourceSpecRequests = this.prodSpec?.resourceSpecification?.map((spec: any) =>
      this.api.getResourceSpec(spec.id)
    ) ?? [];

    const [serviceSpecs, resourceSpecs] = await Promise.all([
      Promise.all(serviceSpecRequests),
      Promise.all(resourceSpecRequests)
    ]);

    this.serviceSpecs = serviceSpecs;
    this.resourceSpecs = resourceSpecs;
    this.access = soldAccessOf(serviceSpecs, resourceSpecs);
  }

  /** The seller, told apart in the specification by the configured role. The detail does not wait for it, and it is not
   * missed when it cannot be read. */
  private async loadSeller(): Promise<void> {
    const seller = this.prodSpec?.relatedParty?.find(
      (party: any) => party.role == environment.SELLER_ROLE && party.id?.includes('organization')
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

  back(){
    if (this.productId || this.inv) {
      this.closeRequested.emit();
    } else {
      this.location.back();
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

  async copyId(): Promise<void> {
    try {
      await navigator.clipboard.writeText(String(this.prod?.id ?? ''));
      this.idCopied = true;
      setTimeout(() => { this.idCopied = false; this.cdr.markForCheck(); }, 2000);
    } catch {
      this.notificationService.showError('PRODUCT_INVENTORY._id_copy_error');
    }
  }

}
