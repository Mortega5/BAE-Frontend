import { Component, EventEmitter, Input, OnChanges, Output, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { lastValueFrom } from 'rxjs';
import { Dataset, DatasetService, datasetFormat, datasetReferenceIds, datasetSize } from 'src/app/services/dataset.service';
import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { BadgeComponent } from 'src/app/shared/badge/badge.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { datasetVisibility, datasetVisibilityBadgeVariant } from '../../seller-datasets/dataset-table';

/** The dataset an offer sells: whether it is a file or an address (and which), format, size and who can read it. One request, to the dataset service. */
@Component({
    selector: 'app-dataset-detail',
    imports: [TranslatePipe, BadgeComponent, CopyButtonComponent, LoadingSpinnerComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <section>
      <h4 class="mb-2 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'OFFER_KIND_DETAIL._dataset' | translate }}</h4>
      @if (dataset; as d) {
        <dl class="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
          @if (isFile(d)) {
            @if (d.originalName || d.filename) {
              <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._file' | translate }}</dt>
              <dd class="truncate text-content" [attr.title]="d.originalName || d.filename">{{ d.originalName || d.filename }}</dd>
            }
            @if (d.url && !urlInAside) {
              <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._file_url' | translate }}</dt>
              <dd class="flex min-w-0 items-center gap-1.5">
                <app-copy-button [value]="d.url"></app-copy-button>
                <a [href]="d.url" target="_blank" rel="noopener noreferrer" class="truncate font-mono text-xs text-primary-100 hover:underline dark:text-primary-50" [attr.title]="d.url">{{ d.url }}</a>
              </dd>
            }
          } @else {
            <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._url' | translate }}</dt>
            <dd class="flex min-w-0 items-center gap-1.5">
              @if (d.url) {
                <app-copy-button [value]="d.url"></app-copy-button>
                <span class="truncate font-mono text-xs text-content" [attr.title]="d.url">{{ d.url }}</span>
              } @else { - }
            </dd>
          }
          <dt class="text-content-muted">
            {{ 'DATASETS._format' | translate }}@if (d.size != null) { / {{ 'DATASETS._size' | translate }}}
          </dt>
          <dd class="text-content">{{ format(d) }}@if (d.size != null) { · {{ size(d) }}}</dd>
          <dt class="text-content-muted">{{ 'DATASETS._visibility' | translate }}</dt>
          <dd><bae-badge variant="status" [status]="visibilityStatus(d)" [label]="visibilityLabel(d) | translate"></bae-badge></dd>
          @if (isFile(d) && d.checksum) {
            <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._checksum' | translate }}</dt>
            <dd class="flex min-w-0 items-center gap-1.5">
              <app-copy-button [value]="d.checksum"></app-copy-button>
              <span class="truncate font-mono text-xs text-content-secondary" [attr.title]="d.checksum">{{ d.checksum }}</span>
            </dd>
          }
        </dl>
        @if (d.incomplete) {
          <p class="mt-2 text-xs text-content-muted">{{ 'OFFER_KIND_DETAIL._incomplete' | translate }}</p>
        }
      } @else if (loading) {
        <app-loading-spinner containerClass="flex items-center gap-2 py-2" label="" />
      } @else if (failed) {
        <p class="text-sm italic text-content-muted">{{ 'OFFER_KIND_DETAIL._load_error' | translate }}</p>
      } @else {
        <p class="text-sm italic text-content-muted">{{ 'OFFER_KIND_DETAIL._none' | translate }}</p>
      }
    </section>
  `
})
export class DatasetDetailComponent implements OnChanges {
  private datasets = inject(DatasetService);
  private cdr = inject(ChangeDetectorRef);

  /** The product specification that sells the dataset. */
  @Input() spec?: ProductSpecification;
  /** The id of the dataset itself, for whoever shows the dataset's own specification (which has no product to follow). */
  @Input() specId?: string;
  /** The address of a file is shown by whoever hosts this component (e.g. beside the offer's other facts), not in this section. */
  @Input() urlInAside = false;
  /** The dataset once read, or undefined while it is not known. */
  @Output() loadedDataset = new EventEmitter<Dataset | undefined>();
  dataset?: Dataset;
  loading = false;
  failed = false;
  /** Discards the answer for a specification that is no longer the open one. */
  private requestId = 0;

  /** A dataset is a file the marketplace keeps when it has the id of one, and an address its seller serves otherwise. */
  isFile = (d: Dataset) => !!d.fileId;
  format = datasetFormat;
  size = datasetSize;
  visibilityStatus = (d: Dataset) => datasetVisibilityBadgeVariant(datasetVisibility(d));
  visibilityLabel = (d: Dataset) => `DATASETS._visibility_${datasetVisibility(d)}`;

  ngOnChanges(): void {
    this.load();
  }

  private async load(): Promise<void> {
    const request = ++this.requestId;
    this.dataset = undefined;
    this.loadedDataset.emit(undefined);
    this.failed = false;
    this.loading = false;
    const ids = this.specId ? [this.specId] : datasetReferenceIds(this.spec);
    if (!ids.length) return;
    this.loading = true;
    // The product may reference specifications that are not datasets next to it (404): the first that answers is the one
    for (const id of ids) {
      try {
        const dataset = await lastValueFrom(this.datasets.get(id));
        if (request !== this.requestId) return;
        this.dataset = dataset;
        this.loadedDataset.emit(dataset);
        break;
      } catch (error: unknown) {
        if ((error as { status?: number } | undefined)?.status === 404) continue;
        if (request !== this.requestId) return;
        this.failed = true;
        break;
      }
    }
    if (request === this.requestId) this.loading = false;
    // What was read above comes after an await, outside any event of this view
    this.cdr.markForCheck();
  }
}
