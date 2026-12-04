import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { BadgeComponent, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { OfferActionsComponent } from '../offer-actions/offer-actions.component';
import { OfferDetailComponent } from '../offer-detail/offer-detail.component';

/** The dock of a list of offers: the offer open in it with its actions and its detail, whatever the kind of offer (a dataset,
 * an API or a blueprint show what they sell inside the detail). The list owns which offer is open (see DockSelectionState). */
@Component({
    selector: 'app-offer-dock',
    imports: [TranslateModule, BadgeComponent, DockComponent, OfferActionsComponent, OfferDetailComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <app-dock [isOpen]="!!offer" (closed)="closed.emit()">
      <div dockHeader class="flex min-w-0 items-center gap-3">
        @if (offer; as o) {
          <h3 class="truncate text-lg font-bold text-content">{{ o.name }}</h3>
          <bae-badge class="shrink-0" variant="status" [status]="statusVariant(o)" [label]="statusLabel(o) | translate"></bae-badge>
          @if (o.isBundle) {
            <bae-badge class="shrink-0" variant="plain" [label]="'OFFERINGS._bundle' | translate"></bae-badge>
          }
        }
      </div>

      <div dockActions>
        <app-offer-actions [offer]="offer" (changed)="changed.emit()"></app-offer-actions>
      </div>

      <app-offer-detail [value]="offer" (createCustom)="goToCreateCustom($event)"></app-offer-detail>
    </app-dock>
  `
})
export class OfferDockComponent {
  /** The offer to show; the dock is closed without one. */
  @Input() offer?: any;
  /** The party the custom offers are made for the seller of. */
  @Input() partyId: any;
  @Output() closed = new EventEmitter<void>();
  /** The offer was published or deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  constructor(private router: Router) { }

  statusVariant = (offer: any) => lifecycleStatusBadgeVariant(offer?.lifecycleStatus ?? '');
  statusLabel = (offer: any) => lifecycleStatusLabel(offer?.lifecycleStatus ?? '');

  goToCreateCustom(offer: any): void {
    this.router.navigate([SellerOfferingsPaths.offers.custom()], { queryParams: { offerId: offer.id, partyId: this.partyId } });
  }
}
