import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { OfferKind, offerKindOf } from 'src/app/models/offer-kind.model';
import type { ProductOffering, ProductSpecification } from 'src/app/models/tmf/product-catalog';
import type { Dataset } from 'src/app/services/dataset.service';
import { ApiDetailComponent } from './api-detail.component';
import { BlueprintDetailComponent } from './blueprint-detail.component';
import { SoftwareDetailComponent } from './software-detail.component';
import { DatasetDetailComponent } from './dataset-detail.component';

/** What the detail of an offer (or of a product specification) shows about the dataset, API or blueprint it sells, which the offer
 * itself does not say: it is read from the product specification (`spec`, already loaded by the detail). Nothing for any other kind. */
@Component({
    selector: 'app-offer-kind-detail',
    // Empty for most items: with no box of its own it does not take a slot (and its gap) in the column it is placed in
    host: { class: 'contents' },
    imports: [DatasetDetailComponent, ApiDetailComponent, BlueprintDetailComponent, SoftwareDetailComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    @if (spec || specId) {
      @switch (resolvedKind) {
        @case ('dataset') { <app-dataset-detail [spec]="spec" [specId]="specId" [urlInAside]="fileUrlInAside" (loadedDataset)="datasetLoaded.emit($event)" /> }
        @case ('api') { <app-api-detail [spec]="spec" [specId]="specId" /> }
        @case ('blueprint') { <app-blueprint-detail [spec]="spec" /> }
        @case ('software') { <app-software-detail [spec]="spec" [specId]="specId" [full]="full" /> }
      }
    }
  `
})
export class OfferKindDetailComponent {
  /** The offer, whose system category tells the kind. */
  @Input() offer?: ProductOffering;
  /** The kind, for whoever knows it without an offer (a product specification). Wins over the offer's. */
  @Input() kind?: OfferKind | null;
  @Input() spec?: ProductSpecification;
  /** The id of the dataset or API itself, when what is shown is its own specification instead of the product that sells it. */
  @Input() specId?: string;
  /** For a software, everything about it (its tab) instead of the basics of its deployment. */
  @Input() full = false;
  /** For a dataset, whoever hosts this shows the address of its file, so it is left out here. */
  @Input() fileUrlInAside = false;
  /** The dataset a dataset kind has read. */
  @Output() datasetLoaded = new EventEmitter<Dataset | undefined>();

  protected get resolvedKind(): OfferKind | null {
    return this.kind ?? offerKindOf(this.offer);
  }
}
