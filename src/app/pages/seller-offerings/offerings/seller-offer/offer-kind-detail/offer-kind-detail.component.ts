import { Component, Input } from '@angular/core';
import { OFFER_KIND_API, OFFER_KIND_BLUEPRINT, OFFER_KIND_DATASET, OfferKind, offerKindOf } from 'src/app/models/offer-kind.model';
import { ApiDetailComponent } from './api-detail.component';
import { BlueprintDetailComponent } from './blueprint-detail.component';
import { DatasetDetailComponent } from './dataset-detail.component';

/** What the detail of an offer shows about the thing it sells when that is a dataset, an API or a blueprint, which the offer itself does
 * not say: it is read from its product specification (`spec`, already loaded by the detail). Nothing for any other offer. */
@Component({
  selector: 'app-offer-kind-detail',
  standalone: true,
  imports: [DatasetDetailComponent, ApiDetailComponent, BlueprintDetailComponent],
  template: `
    @if (spec) {
      @switch (kind) {
        @case ('dataset') { <app-dataset-detail [spec]="spec" /> }
        @case ('api') { <app-api-detail [spec]="spec" /> }
        @case ('blueprint') { <app-blueprint-detail [spec]="spec" /> }
      }
    }
  `,
})
export class OfferKindDetailComponent {
  @Input() offer: any;
  @Input() spec: any;

  protected get kind(): OfferKind | null {
    return offerKindOf(this.offer);
  }
}
