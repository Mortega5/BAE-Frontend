import { Component, Input, OnChanges } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ApiDefinition } from 'src/app/models/api-access.model';
import { ApiService, apiIdOf } from 'src/app/services/api.service';
import { BadgeComponent } from 'src/app/shared/badge/badge.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { ExpandableList } from 'src/app/shared/show-more/expandable-list';
import { ShowMoreComponent } from 'src/app/shared/show-more/show-more.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';

/** The API an offer sells: where it is served and the access it grants (action and path of each operation). One request, to the API service. */
@Component({
  selector: 'app-api-detail',
  standalone: true,
  imports: [TranslateModule, BadgeComponent, CopyButtonComponent, LoadingSpinnerComponent, ShowMoreComponent],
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
          <div class="overflow-hidden rounded-lg border border-line">
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="text-xs font-semibold uppercase tracking-wider text-content-muted">
                  <th scope="col" class="px-3 py-2">{{ 'OFFER_KIND_DETAIL._operation' | translate }}</th>
                  <th scope="col" class="px-3 py-2">{{ 'OFFER_KIND_DETAIL._url' | translate }}</th>
                  <th scope="col" class="px-3 py-2">{{ 'OFFERINGS._detail_description' | translate }}</th>
                </tr>
              </thead>
              <tbody>
                @for (op of vis.visible('operations', d.operations, 8); track op.id) {
                  <tr class="border-t border-line">
                    <td class="whitespace-nowrap px-3 py-2 align-middle">
                      <bae-badge variant="plain" [label]="'API_ACCESS._action_' + op.action | translate"></bae-badge>
                    </td>
                    <td class="px-3 py-2 align-middle">
                      @if (op.action === 'custom') {
                        <span class="italic text-content-muted">{{ 'OFFER_KIND_DETAIL._custom_policy' | translate }}</span>
                      } @else {
                        <span class="break-all font-mono text-xs text-content">{{ op.path }}</span>
                      }
                    </td>
                    <td class="px-3 py-2 align-middle text-content-secondary">
                      @if (op.description) {
                        <span class="line-clamp-2 break-words" [attr.title]="op.description">{{ op.description }}</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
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
  `,
})
export class ApiDetailComponent implements OnChanges {
  /** The product specification that sells the API. */
  @Input() spec: any;
  /** The id of the API itself (its service specification), for whoever shows that specification (which has no product to follow). */
  @Input() specId?: string;
  definition?: ApiDefinition;
  loading = false;
  failed = false;
  private requestId = 0;

  constructor(private apis: ApiService) { }

  readonly vis = new ExpandableList();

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
  }
}
