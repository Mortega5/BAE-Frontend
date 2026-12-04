import { CommonModule } from '@angular/common';
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { BadgeComponent } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { TabDirective } from 'src/app/shared/tabs/tab.directive';
import { TabsComponent } from 'src/app/shared/tabs/tabs.component';
import { NewTabLinkDirective } from 'src/app/shared/new-tab-link/new-tab-link.directive';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';

/** The preview of a predefined policy in the bottom dock of its list: its description, the uses it is meant for and the policy itself as the JSON it
 * is. The list has all of it, so there is no request of its own. */
@Component({
    selector: 'app-policy-template-detail',
    imports: [CommonModule, TranslateModule, BadgeComponent, ButtonComponent, CopyButtonComponent, NewTabLinkDirective, TabsComponent, TabDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    @if (policy) {
    <div class="grid gap-8 md:grid-cols-3" data-cy="policyTemplateDetail">
      <div class="flex flex-col gap-5 md:col-span-2">
        <section>
          <h4 class="mb-1 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'POLICY_TEMPLATES._description' | translate }}</h4>
          @if (policy.description) {
          <p class="line-clamp-4 whitespace-pre-line break-words text-sm text-content-secondary" [attr.title]="policy.description">{{ policy.description }}</p>
          } @else {
          <p class="text-sm italic text-content-muted">{{ 'POLICY_TEMPLATES._no_description' | translate }}</p>
          }
        </section>

        <app-tabs [(activeTab)]="tab" [dense]="true">
          <ng-template appTab="POLICY_TEMPLATES._policy" tabId="policy" dataCy="policyTemplateTabPolicy">
            <pre class="max-h-48 overflow-auto rounded-lg border border-line p-3 text-xs text-content-secondary" data-cy="policyTemplateJson">{{ json }}</pre>
          </ng-template>
          <ng-template appTab="POLICY_TEMPLATES._ph_tab" tabId="parameters" [tabHidden]="policy.placeholders.length === 0"
            [tabCount]="policy.placeholders.length" dataCy="policyTemplateTabParameters">
            <ul class="max-h-48 divide-y divide-line overflow-auto rounded-lg border border-line text-sm" data-cy="policyTemplateParameters">
              @for (one of policy.placeholders; track one.key) {
              <li class="px-3 py-2.5">
                <div class="flex items-center justify-between gap-3">
                  <span class="min-w-0 truncate font-medium text-content" [attr.title]="one.name">{{ one.name }}</span>
                  <span class="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs text-content-muted">{{ typeLabel(one.type) | translate }}</span>
                </div>
                <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <code class="rounded bg-surface-muted px-1.5 py-0.5 text-xs text-primary-100 dark:text-primary-50">{{ marker(one.key) }}</code>
                  @if (one.description) {
                  <span class="text-xs text-content-secondary">{{ one.description }}</span>
                  }
                </div>
                @if (one.options?.length) {
                <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span class="text-xs text-content-muted">{{ 'POLICY_TEMPLATES._ph_options' | translate }}:</span>
                  @for (option of one.options; track option) {
                  <span class="rounded-full bg-surface-muted px-2 py-0.5 text-xs text-content-secondary">{{ option }}</span>
                  }
                </div>
                }
              </li>
              }
            </ul>
          </ng-template>
        </app-tabs>
      </div>

      <aside class="flex flex-col gap-5">
        <dl class="grid content-start grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          <dt class="text-content-muted">{{ 'POLICY_TEMPLATES._applies_to' | translate }}</dt>
          <dd class="text-content">
            @if (policy.appliesTo.length > 0) {
              @for (use of policy.appliesTo; track use; let last = $last) {{{ 'POLICY_TEMPLATES._use_' + use | translate }}{{ last ? '' : ', ' }}}
            } @else {
              {{ 'POLICY_TEMPLATES._applies_to_all' | translate }}
            }
          </dd>

          <dt class="text-content-muted">{{ 'POLICY_TEMPLATES._origin' | translate }}</dt>
          <dd class="flex flex-wrap items-center gap-1.5 text-content" data-cy="policyTemplateDetailOrigin">
            @if (policy.scope === 'platform') {
              <bae-badge variant="plain" status="info" [label]="'POLICY_TEMPLATES._platform' | translate"></bae-badge>
            } @else {
              {{ 'POLICY_TEMPLATES._scope_own' | translate }}
            }
            @if (policy.enabled === false) {
              <bae-badge variant="plain" status="warning" [label]="'POLICY_TEMPLATES._disabled' | translate"></bae-badge>
            }
            @if (policy.readOnly) {
              <bae-badge variant="plain" status="neutral" [label]="'POLICY_TEMPLATES._read_only' | translate"></bae-badge>
            }
          </dd>

          <dt class="text-content-muted">{{ 'OFFERINGS._detail_version' | translate }}</dt>
          <dd class="text-content">{{ policy.version }}</dd>

          <dt class="text-content-muted">{{ 'OFFERINGS._last_update' | translate }}</dt>
          <dd class="text-content">{{ policy.updatedAt ? (policy.updatedAt | date: 'dd/MM/yy, HH:mm') : '-' }}</dd>

          <dt class="text-content-muted">ID</dt>
          <dd class="flex min-w-0 items-center gap-1.5 text-xs text-content-secondary">
            <app-copy-button [value]="policy.id"></app-copy-button>
            <span class="truncate" [attr.title]="policy.id">{{ policy.id }}</span>
          </dd>
        </dl>

        <div class="flex flex-wrap gap-2">
          <app-button variant="primary" size="sm" [prefixIcon]="policy.editable === false ? 'eye' : 'pen-to-square'" [appNewTabLink]="editPath">
            {{ (policy.editable === false ? 'POLICY_TEMPLATES._view' : 'OFFERINGS._detail_open') | translate }}
          </app-button>
        </div>
      </aside>
    </div>
    }
  `
})
export class PolicyTemplateDetailComponent {
  @Input() policy?: PolicyTemplate;
  tab = 'policy';

  /** What the token of a placeholder looks like in the policy. */
  marker(key: string): string {
    return '{{' + key + '}}';
  }

  typeLabel(type: string): string {
    return `POLICY_TEMPLATES._ph_type_${type.replace(':', '_')}`;
  }

  get json(): string {
    return JSON.stringify(this.policy?.odrl ?? {}, null, 2);
  }

  get editPath(): string {
    return SellerOfferingsPaths.policyTemplates.edit(this.policy!.id);
  }
}
