import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { OfferKind } from 'src/app/models/offer-kind.model';
import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { BadgeComponent, lifecycleStatusBadgeVariant, lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';
import { DockComponent } from 'src/app/shared/dock/dock.component';
import { productSpecPathsOf } from '../../../seller-offerings.paths';
import { ProductSpecActionsComponent } from './product-spec-actions.component';
import { ProductSpecDetailComponent } from './product-spec-detail.component';

/** The dock of a list of product specifications: the one open in it with its actions and its detail, whatever the kind. The list owns
 * which one is open (see DockSelectionState). */
@Component({
    selector: 'app-product-spec-dock',
    imports: [TranslatePipe, BadgeComponent, DockComponent, ProductSpecActionsComponent, ProductSpecDetailComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <app-dock [isOpen]="!!spec" (closed)="closed.emit()">
      <div dockHeader class="flex min-w-0 items-center gap-3">
        @if (spec; as s) {
          <h3 class="truncate text-lg font-bold text-content">{{ s.name }}</h3>
          <bae-badge class="shrink-0" variant="status" [status]="statusVariant(s)" [label]="statusLabel(s) | translate"></bae-badge>
        }
      </div>

      <div dockActions>
        <app-product-spec-actions [spec]="spec" [editPath]="spec ? editPath(spec.id!) : ''" (changed)="changed.emit()"></app-product-spec-actions>
      </div>

      <app-product-spec-detail [spec]="spec" [sectionKind]="sectionKind"></app-product-spec-detail>
    </app-dock>
  `
})
export class ProductSpecDockComponent {
  /** The specification to show; the dock is closed without one. */
  @Input() spec?: ProductSpecification | null;
  /** The kind of the section of the list (dataset, API, blueprint), or none in the list of all of them. */
  @Input() sectionKind: OfferKind | null = null;
  @Output() closed = new EventEmitter<void>();
  /** The specification was published or deleted from the dock: the list has to reload. */
  @Output() changed = new EventEmitter<void>();

  editPath = (id: string) => productSpecPathsOf(this.sectionKind).edit(id);
  statusVariant = (spec: ProductSpecification | null | undefined) => lifecycleStatusBadgeVariant(spec?.lifecycleStatus ?? '');
  statusLabel = (spec: ProductSpecification | null | undefined) => lifecycleStatusLabel(spec?.lifecycleStatus ?? '');
}
