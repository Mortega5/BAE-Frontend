import type { ResourceSpecification } from 'src/app/models/tmf/resource-catalog';
import { CommonModule } from '@angular/common';
import { NewTabLinkDirective } from 'src/app/shared/new-tab-link/new-tab-link.directive';
import { Component, Input, OnChanges, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { OfferKind } from 'src/app/models/offer-kind.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { ExpandableList } from 'src/app/shared/show-more/expandable-list';
import { ShowMoreComponent } from 'src/app/shared/show-more/show-more.component';
import { TabDirective } from 'src/app/shared/tabs/tab.directive';
import { TabsComponent } from 'src/app/shared/tabs/tabs.component';
import { valuesText } from 'src/app/shared/dock/characteristic-values';
import { OfferKindDetailComponent } from '../../seller-offer/offer-kind-detail/offer-kind-detail.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { isSoftwareResourceSpec, resourceSpecKind, resourceSpecTypeLabel } from '../resource-spec-type';

/** The detail of a resource specification shown in the bottom dock of its list: what it carries (the list has all of it, so no request of
 * its own) and, for a dataset, what it is, read from the dataset service. */
/** What makes a resource the file of a dataset, which the dataset section shows: the seller's own characteristics are every other one. */
const RESERVED = ['fileUrl', 'fileId', 'filename', 'visibility', 'datasetFormat'];

@Component({
    selector: 'app-resource-spec-detail',
    imports: [NewTabLinkDirective, CommonModule, RouterLink, TranslatePipe, ButtonComponent, CopyButtonComponent, OfferKindDetailComponent, TabsComponent, TabDirective, ShowMoreComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './resource-spec-detail.component.html'
})
export class ResourceSpecDetailComponent implements OnChanges {
  @Input() spec?: ResourceSpecification;
  tab = 'general';

  /** The strip of tabs only when there is something besides General to switch to. */
  get showTabs(): boolean {
    return this.options.length > 0 || this.isSoftware;
  }
  readonly vis = new ExpandableList();

  ngOnChanges(): void {
    this.vis.reset();
  }

  get kind(): OfferKind | null {
    return resourceSpecKind(this.spec);
  }

  /** The kind the detail is shown for: dataset for the file of one, software for a software specification. */
  get detailKind(): OfferKind | null {
    return this.kind ?? (isSoftwareResourceSpec(this.spec) ? 'software' : null);
  }

  /** A software specification shows how it is deployed and its configuration in a tab of its own. */
  get isSoftware(): boolean {
    return this.detailKind === 'software';
  }

  get typeLabel(): string {
    return resourceSpecTypeLabel(this.spec);
  }

  get editPath(): string {
    return SellerOfferingsPaths.resourceSpecs.edit(this.spec?.id ?? '');
  }

  /** The characteristics of the resource, without the ones that make it the file of a dataset. */
  get options(): { name: string; values: string }[] {
    return (this.spec?.resourceSpecCharacteristic ?? [])
      .filter(c => !RESERVED.includes(c?.name ?? ''))
      .map(c => ({
        name: c.name ?? '',
        values: valuesText(c.resourceSpecCharacteristicValue),
      }));
  }

  resourceSpecPath = (id: string) => SellerOfferingsPaths.resourceSpecs.edit(id);
}
