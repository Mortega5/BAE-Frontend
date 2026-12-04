import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { reveal } from 'src/app/shared/animations/reveal.animation';
import { CharacteristicValueSpecFormComponent } from 'src/app/shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { CredentialsConfigModel } from './credentials-config.model';

/** The credentials configuration of what a form sells, as a section of its step: a title (with a mark when it is mandatory), what it is for, and the
 * selector of saved configurations and the editor of the configuration, which is the one of the characteristics. The texts are the form's. */
@Component({
    selector: 'app-credentials-config-section',
    imports: [TranslateModule, CharacteristicValueSpecFormComponent],
    animations: [reveal],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <div @reveal class="flex flex-col gap-3" [attr.data-cy]="dataCy">
      <div>
        <h3 class="text-xl font-bold text-content">{{ titleKey | translate }}
          @if (model.required) {
          <span class="text-danger" aria-hidden="true" data-cy="credentialsRequiredMark"> *</span>
          }
        </h3>
        <p class="mt-1 text-sm text-content-muted">{{ descKey | translate }}</p>
      </div>
      @if (model.required && !model.text) {
      <p class="text-xs text-danger" role="alert" data-cy="credentialsRequired">{{ requiredKey | translate }}</p>
      }
      <app-characteristic-value-spec-form valueType="credentialsConfiguration" [form]="model.form" [configurable]="true" [startClosed]="true" />
    </div>
  `
})
export class CredentialsConfigSectionComponent {
  @Input({ required: true }) model!: CredentialsConfigModel;
  @Input({ required: true }) titleKey!: string;
  @Input({ required: true }) descKey!: string;
  /** What is said while it is mandatory and missing. */
  @Input({ required: true }) requiredKey!: string;
  @Input() dataCy = 'credentialsConfiguration';
}
