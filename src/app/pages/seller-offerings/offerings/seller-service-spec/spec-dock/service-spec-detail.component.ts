import type { ServiceSpecification } from 'src/app/models/tmf/service-catalog';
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
import { isReservedServiceCharacteristic, serviceSpecKind, serviceSpecTypeLabel } from '../service-spec-type';

/** The detail of a service specification shown in the bottom dock of its list: what it carries (the list has all of it, so no request of
 * its own) and, for a dataset or an API, what it is, read from its own service. */
@Component({
    selector: 'app-service-spec-detail',
    imports: [NewTabLinkDirective, CommonModule, RouterLink, TranslatePipe, ButtonComponent, CopyButtonComponent, OfferKindDetailComponent, TabsComponent, TabDirective, ShowMoreComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './service-spec-detail.component.html'
})
export class ServiceSpecDetailComponent implements OnChanges {
  @Input() spec?: ServiceSpecification;
  tab = 'general';

  /** The strip of tabs only when there is something besides General to switch to. */
  get showTabs(): boolean {
    return this.options.length > 0;
  }
  readonly vis = new ExpandableList();

  ngOnChanges(): void {
    this.vis.reset();
  }

  get kind(): OfferKind | null {
    return serviceSpecKind(this.spec);
  }

  get typeLabel(): string {
    return serviceSpecTypeLabel(this.spec);
  }

  get editPath(): string {
    return SellerOfferingsPaths.serviceSpecs.edit(this.spec?.id ?? '');
  }

  /** The characteristics the seller made, not the ones that make the service a dataset or an API. */
  get options(): { name: string; values: string }[] {
    return (this.spec?.specCharacteristic ?? [])
      .filter(c => !isReservedServiceCharacteristic(c))
      .map(c => ({
        name: c.name ?? '',
        values: valuesText(c.characteristicValueSpecification),
      }));
  }

  get hasLinked(): boolean {
    return !!(this.spec?.resourceSpecification?.length || this.spec?.serviceSpecRelationship?.length);
  }

  serviceSpecPath = (id: string) => SellerOfferingsPaths.serviceSpecs.edit(id);
  resourceSpecPath = (id: string) => SellerOfferingsPaths.resourceSpecs.edit(id);
}
