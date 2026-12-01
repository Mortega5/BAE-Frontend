import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { NewTabLinkDirective } from 'src/app/shared/new-tab-link/new-tab-link.directive';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';

/** The preview of a predefined policy in the bottom dock of its list: its description, the uses it is meant for and the policy itself as the JSON it
 * is. The list has all of it, so there is no request of its own. */
@Component({
  selector: 'app-policy-template-detail',
  standalone: true,
  imports: [CommonModule, TranslateModule, ButtonComponent, CopyButtonComponent, NewTabLinkDirective],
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

        <section>
          <h4 class="mb-1 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'POLICY_TEMPLATES._policy' | translate }}</h4>
          <pre class="max-h-48 overflow-auto rounded-lg border border-line p-3 text-xs text-content-secondary" data-cy="policyTemplateJson">{{ json }}</pre>
        </section>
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
          <app-button variant="primary" size="sm" prefixIcon="pen-to-square" [appNewTabLink]="editPath">
            {{ 'OFFERINGS._detail_open' | translate }}
          </app-button>
        </div>
      </aside>
    </div>
    }
  `,
})
export class PolicyTemplateDetailComponent {
  @Input() policy?: PolicyTemplate;

  get json(): string {
    return JSON.stringify(this.policy?.policy ?? {}, null, 2);
  }

  get editPath(): string {
    return SellerOfferingsPaths.policyTemplates.edit(this.policy!.id);
  }
}
