import { CommonModule } from '@angular/common';
import { NewTabLinkDirective } from 'src/app/shared/new-tab-link/new-tab-link.directive';
import { Component, Input, OnChanges, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faFile } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { OfferKind } from 'src/app/models/offer-kind.model';
import type { AttachmentRefOrValue, ProductSpecification, ProductSpecificationCharacteristic } from 'src/app/models/tmf/product-catalog';
import { TabDirective } from 'src/app/shared/tabs/tab.directive';
import { TabsComponent } from 'src/app/shared/tabs/tabs.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { ExpandableList } from 'src/app/shared/show-more/expandable-list';
import { ShowMoreComponent } from 'src/app/shared/show-more/show-more.component';
import { valuesText } from 'src/app/shared/dock/characteristic-values';
import { OfferKindDetailComponent } from '../../seller-offer/offer-kind-detail/offer-kind-detail.component';
import { isSoftwareProductSpec, isSoldKindCharacteristic, productSpecKindOf, productSpecTypeLabel } from '../product-spec-type';
import { productSpecPathsOf, SellerOfferingsPaths } from '../../../seller-offerings.paths';

/** The detail of a product specification shown in the bottom dock of its list: what it carries (the list already has all of it, so it
 * makes no request of its own) plus jumps to the specifications it is made of. A dataset, an API or a blueprint also show what they
 * sell, the same way their offers do. */
@Component({
    selector: 'app-product-spec-detail',
    imports: [NewTabLinkDirective, CommonModule, RouterLink, TranslatePipe, ButtonComponent, CopyButtonComponent, OfferKindDetailComponent, TabsComponent, TabDirective, ShowMoreComponent, FaIconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './product-spec-detail.component.html'
})
export class ProductSpecDetailComponent implements OnChanges {
  @Input() spec: ProductSpecification | null | undefined;
  /** The kind of the section of the list, which decides where the edit page lives. */
  @Input() sectionKind: OfferKind | null = null;

  /** Which long lists are open past their first items. */
  readonly vis = new ExpandableList();
  protected readonly faFile = faFile;

  ngOnChanges(): void {
    this.vis.reset();
  }

  /** The tab open; kept when another specification is picked, and the strip falls back to General if it has no such tab. */
  tab = 'general';

  /** The strip of tabs only when there is something besides General to switch to. */
  get showTabs(): boolean {
    return this.characteristics.length > 0 || this.otherAttachments.length > 0 || this.isSoftware;
  }

  get kind(): OfferKind | null {
    return productSpecKindOf(this.spec);
  }

  /** The kind the detail of what the spec sells is shown for: its own, or software for a product that includes one. */
  get detailKind(): OfferKind | null {
    return this.kind ?? (isSoftwareProductSpec(this.spec) ? 'software' : null);
  }

  /** A product that includes a software shows how it is deployed and its configuration in a tab of its own. */
  get isSoftware(): boolean {
    return this.detailKind === 'software';
  }

  get typeLabel(): string {
    return productSpecTypeLabel(this.spec);
  }

  get editPath(): string {
    return productSpecPathsOf(this.sectionKind).edit(this.spec?.id ?? '');
  }

  /** What a dataset, an API or a blueprint sells is shown by its own section, so the links to it would only repeat it. */
  get showServiceAndResourceSpecs(): boolean {
    return this.kind !== 'dataset' && this.kind !== 'api';
  }

  get showRelationships(): boolean {
    return this.kind !== 'blueprint';
  }

  /** The characteristics the seller made, not the ones the portal writes to mark a dataset or an API. */
  get characteristics(): { name: string | undefined; values: string }[] {
    return (this.spec?.productSpecCharacteristic ?? [])
      .filter((c: ProductSpecificationCharacteristic) => !isSoldKindCharacteristic(c))
      .map((c: ProductSpecificationCharacteristic) => ({
        name: c.name,
        values: valuesText(c.productSpecCharacteristicValue),
      }));
  }

  /** The image of the product, kept as the 'Profile Picture' attachment the rest of the app reads, and the other attachments. */
  get image(): AttachmentRefOrValue | undefined {
    return (this.spec?.attachment ?? []).find((a: AttachmentRefOrValue) => a?.name === 'Profile Picture' && a?.url);
  }

  get otherAttachments(): AttachmentRefOrValue[] {
    return (this.spec?.attachment ?? []).filter((a: AttachmentRefOrValue) => a?.name !== 'Profile Picture' && a?.url);
  }

  specPath = (id: string) => productSpecPathsOf(null).edit(id);
  serviceSpecPath = (id: string) => SellerOfferingsPaths.serviceSpecs.edit(id);
  resourceSpecPath = (id: string) => SellerOfferingsPaths.resourceSpecs.edit(id);
}
