import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PlatformTemplateFields, TemplateIdentity } from 'src/app/models/template.model';
import { BadgeComponent } from 'src/app/shared/badge/badge.component';

/**
 * What a template is besides its name, as small labels on one line: whose it is (a label for the platform's, in the seller's list), that it is
 * switched off and that it cannot be changed (the last two only in the administration, which is the page that changes them). The texts are
 * in the namespace of the kind (`textKey`): `_platform`, `_disabled` and `_read_only`.
 */
@Component({
    selector: 'app-template-origin',
    imports: [TranslatePipe, BadgeComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    @if (template) {
      <div class="flex flex-wrap items-center gap-1.5" [attr.data-cy]="dataCy">
        @if (template.scope === 'platform' && !platform) {
          <bae-badge variant="plain" size="sm" status="info" [label]="textKey + '._platform' | translate" data-cy="platformLabel"></bae-badge>
        }
        @if (template.enabled === false) {
          <bae-badge variant="plain" size="sm" status="warning" [label]="textKey + '._disabled' | translate" data-cy="disabledLabel"></bae-badge>
        }
        @if (platform && template.readOnly) {
          <bae-badge variant="plain" size="sm" status="neutral" [label]="textKey + '._read_only' | translate" data-cy="readOnlyLabel"></bae-badge>
        }
      </div>
    }
  `
})
export class TemplateOriginComponent {
  @Input() template?: TemplateIdentity & Partial<PlatformTemplateFields>;
  /** The namespace of the texts of the kind, e.g. `POLICY_TEMPLATES`. */
  @Input({ required: true }) textKey!: string;
  /** The page of the administration: the labels that only it needs are shown. */
  @Input() platform = false;
  /** What `data-cy` of the labels' container is, e.g. `policyTemplateOrigin`. */
  @Input() dataCy?: string;
}
