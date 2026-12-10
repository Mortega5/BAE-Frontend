import { CommonModule } from '@angular/common';
import { UsageSpecification } from 'src/app/services/usage-service.service';
import { NewTabLinkDirective } from 'src/app/shared/new-tab-link/new-tab-link.directive';
import { Component, Input, OnChanges, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { ExpandableList } from 'src/app/shared/show-more/expandable-list';
import { ShowMoreComponent } from 'src/app/shared/show-more/show-more.component';
import { TabDirective } from 'src/app/shared/tabs/tab.directive';
import { TabsComponent } from 'src/app/shared/tabs/tabs.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';

/** The detail of a pay per use metric (a usage specification) shown in the bottom dock of its list: its description and the metrics it
 * measures. The list has all of it, so there is no request of its own. */
/** The fields the dock reads of a usage specification besides the common ones. */
export interface UsageSpecDetail extends UsageSpecification {
  version?: string;
  lastUpdate?: string;
  specCharacteristic?: { name: string; description?: string }[];
}

@Component({
    selector: 'app-usage-spec-detail',
    imports: [NewTabLinkDirective, CommonModule, TranslatePipe, ButtonComponent, CopyButtonComponent, TabsComponent, TabDirective, ShowMoreComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    @if (spec) {
    <div class="grid gap-8 md:grid-cols-3">
      <div class="md:col-span-2">
        <ng-template #general>
            <div class="flex flex-col gap-5">
              <section>
                <h4 class="mb-1 text-xs font-semibold uppercase tracking-wider text-content-muted">
                  {{ 'OFFERINGS._detail_description' | translate }}
                </h4>
                @if (spec.description) {
                <p class="line-clamp-4 whitespace-pre-line break-words text-sm text-content-secondary" [attr.title]="spec.description">{{ spec.description }}</p>
                } @else {
                <p class="text-sm italic text-content-muted">{{ 'PROD_SPEC_DETAIL._no_description' | translate }}</p>
                }
              </section>
            </div>
          </ng-template>

        @if (showTabs) {
        <app-tabs variant="underline" [activeTab]="tab" (activeTabChange)="tab = $event">
          <ng-template appTab="PROD_SPEC_DETAIL._tab_general" tabId="general">
            <div class="pt-5">
              <ng-container *ngTemplateOutlet="general"></ng-container>
            </div>
          </ng-template>
          <ng-template appTab="USAGE_SPECS._metrics" tabId="metrics" [tabHidden]="!metrics.length" [tabCount]="metrics.length">
            <div class="pt-5">
              <table class="w-full table-fixed text-sm">
                <tbody class="divide-y divide-line">
                  @for (m of vis.visible('metrics', metrics, 8); track $index) {
                  <tr>
                    <td class="w-1/3 break-words py-2 pr-3 align-top font-medium text-content" [attr.title]="m.name">{{ m.name }}</td>
                    <td class="break-words py-2 align-top text-content-secondary">
                      <span class="line-clamp-2" [attr.title]="m.description">{{ m.description || '-' }}</span>
                    </td>
                  </tr>
                  }
                </tbody>
              </table>
              <div class="mt-2">
                <app-show-more [hidden]="vis.hidden('metrics', metrics, 8)" [expanded]="vis.isOpen('metrics')" (toggled)="vis.toggle('metrics')"></app-show-more>
              </div>
            </div>
          </ng-template>
        </app-tabs>
        } @else {
          <ng-container *ngTemplateOutlet="general"></ng-container>
        }
      </div>

      <aside class="flex flex-col gap-5">
        <dl class="grid content-start grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          @if (spec.version) {
          <dt class="text-content-muted">{{ 'OFFERINGS._detail_version' | translate }}</dt>
          <dd class="text-content">{{ spec.version }}</dd>
          }

          <dt class="text-content-muted">{{ 'OFFERINGS._last_update' | translate }}</dt>
          <dd class="text-content">{{ spec.lastUpdate ? (spec.lastUpdate | date: 'dd/MM/yy, HH:mm') : '-' }}</dd>

          <dt class="text-content-muted">ID</dt>
          <dd class="flex min-w-0 items-center gap-1.5 text-xs text-content-secondary">
            <app-copy-button [value]="spec.id ?? ''"></app-copy-button>
            <span class="truncate" [attr.title]="spec.id">{{ spec.id }}</span>
          </dd>
        </dl>

        <div class="flex flex-wrap gap-2">
          <app-button variant="primary" size="sm" prefixIcon="pen-to-square" [appNewTabLink]="editPath">
            {{ 'OFFERINGS._detail_open' | translate }}
          </app-button>
        </div>
      </aside>
    </div>
    }
  `
})
export class UsageSpecDetailComponent implements OnChanges {
  @Input() spec?: UsageSpecDetail;
  tab = 'general';

  /** The strip of tabs only when there is something besides General to switch to. */
  get showTabs(): boolean {
    return this.metrics.length > 0;
  }
  readonly vis = new ExpandableList();

  ngOnChanges(): void {
    this.vis.reset();
  }

  get editPath(): string {
    return SellerOfferingsPaths.usageSpecs.edit(this.spec!.id!);
  }

  /** What the metric measures: each characteristic of the specification. */
  get metrics(): { name: string; description?: string }[] {
    return this.spec?.specCharacteristic ?? [];
  }
}
