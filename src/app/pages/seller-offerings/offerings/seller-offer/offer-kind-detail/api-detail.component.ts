import { Component, Input, OnChanges, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiDefinition, ApiOperation } from 'src/app/models/api-access.model';
import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { ApiService, apiIdOf } from 'src/app/services/api.service';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { TableColumn } from 'src/app/models/table-column.model';
import { ExpandableList } from 'src/app/shared/show-more/expandable-list';
import { ShowMoreComponent } from 'src/app/shared/show-more/show-more.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';

/** The API an offer sells: where it is served and the access it grants (action and path of each operation). One request, to the API service. */
@Component({
    selector: 'app-api-detail',
    imports: [TranslatePipe, CopyButtonComponent, LoadingSpinnerComponent, ShowMoreComponent, TableInputComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <section>
      <h4 class="mb-2 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'OFFER_KIND_DETAIL._api' | translate }}</h4>
      @if (definition; as d) {
        <div class="mb-3 flex min-w-0 items-center gap-2 text-sm">
          <span class="text-content-muted">{{ 'OFFER_KIND_DETAIL._url' | translate }}</span>
          @if (d.url) {
            <app-copy-button [value]="d.url"></app-copy-button>
            <span class="truncate font-mono text-xs text-content" [attr.title]="d.url">{{ d.url }}</span>
          } @else { - }
        </div>
        @if (d.operations.length) {
          <app-table-input size="xs" [columns]="operationColumns" [items]="vis.visible('operations', d.operations, 8)" [selectable]="false"></app-table-input>
          <div class="mt-2">
            <app-show-more [hidden]="vis.hidden('operations', d.operations, 8)" [expanded]="vis.isOpen('operations')" (toggled)="vis.toggle('operations')"></app-show-more>
          </div>
        } @else {
          <p class="text-sm italic text-content-muted">{{ 'OFFER_KIND_DETAIL._no_operations' | translate }}</p>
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
export class ApiDetailComponent implements OnChanges {
  private apis = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  /** The product specification that sells the API. */
  @Input() spec?: ProductSpecification;
  /** The id of the API itself (its service specification), for whoever shows that specification (which has no product to follow). */
  @Input() specId?: string;
  definition?: ApiDefinition;
  loading = false;
  failed = false;
  private requestId = 0;

  readonly vis = new ExpandableList();

  /** The operations, as the other tables show them: what it grants, where, and what it is for. */
  readonly operationColumns: TableColumn<ApiOperation>[] = [
    { header: 'OFFER_KIND_DETAIL._operation', type: 'badge', width: 'w-32', getValue: operation => 'API_ACCESS._action_' + operation.action },
    {
      header: 'OFFER_KIND_DETAIL._url', width: 'w-1/3',
      getValue: operation => (operation.action === ('custom' as string) ? 'OFFER_KIND_DETAIL._custom_policy' : operation.path),
      cellClass: operation => (operation.action === ('custom' as string) ? 'italic text-content-muted' : 'break-all font-mono text-xs'),
    },
    { header: 'OFFERINGS._detail_description', getValue: operation => operation.description ?? '', cellClass: 'truncate' },
  ];

  ngOnChanges(): void {
    this.vis.reset();
    this.load();
  }

  private async load(): Promise<void> {
    const request = ++this.requestId;
    this.definition = undefined;
    this.failed = false;
    this.loading = false;
    const id = this.specId ?? apiIdOf(this.spec) ?? this.spec?.serviceSpecification?.[0]?.id;
    if (!id) return;
    this.loading = true;
    try {
      const definition = await this.apis.getDefinition(id);
      if (request === this.requestId) this.definition = definition;
    } catch {
      if (request === this.requestId) this.failed = true;
    }
    if (request === this.requestId) this.loading = false;
    // What was read above comes after an await, outside any event of this view
    this.cdr.markForCheck();
  }
}
