import { ChangeDetectorRef, Component, DoCheck, Input, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HelpIconComponent } from 'src/app/shared/help-icon/help-icon.component';
import { RevealComponent } from 'src/app/shared/animations/reveal.component';
import { CharacteristicValueSpecFormComponent } from 'src/app/shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { CredentialsConfigModel } from './credentials-config.model';

/** The credentials configuration of what a form sells, as a section of its step: a title (with a mark when it is mandatory and a help icon that says what it is for), and the
 * selector of saved configurations and the editor of the configuration, which is the one of the characteristics. The texts are the form's. */
@Component({
    selector: 'app-credentials-config-section',
    imports: [TranslatePipe, CharacteristicValueSpecFormComponent, RevealComponent, HelpIconComponent],
    template: `
    <app-reveal animate.enter="anim-reveal-in" animate.leave="anim-reveal-out"><div class="flex flex-col gap-3" [attr.data-cy]="dataCy">
      <h3 class="flex items-center gap-1 text-xl font-bold text-content">{{ titleKey | translate }}
        @if (model.required) {
        <span class="text-danger" aria-hidden="true" data-cy="credentialsRequiredMark">*</span>
        }
        <app-help-icon [heading]="titleKey | translate" [text]="descKey | translate" dataCy="credentialsHelp" />
      </h3>
      @if (model.required && !model.text) {
      <p class="text-xs text-danger" role="alert" data-cy="credentialsRequired">{{ requiredKey | translate }}</p>
      }
      <app-characteristic-value-spec-form valueType="credentialsConfiguration" [form]="model.form" [configurable]="true" [readonly]="readonly" />
    </div></app-reveal>
  `
})
export class CredentialsConfigSectionComponent implements DoCheck {
  private readonly cdr = inject(ChangeDetectorRef);
  private seen = '';

  /** `model.required` is a closure of the form that owns the model, and the text is a control that the form can set: neither is an input of this
   * view, so they are compared on every check of the parent and the view is marked when they differ. */
  ngDoCheck(): void {
    const seen = `${this.model?.required}|${this.model?.text}`;
    if (seen !== this.seen) {
      this.seen = seen;
      this.cdr.markForCheck();
    }
  }

  @Input({ required: true }) model!: CredentialsConfigModel;
  @Input({ required: true }) titleKey!: string;
  @Input({ required: true }) descKey!: string;
  /** What is said while it is mandatory and missing. */
  @Input({ required: true }) requiredKey!: string;
  @Input() dataCy = 'credentialsConfiguration';
  /** The configuration can be seen and not changed. */
  @Input() readonly = false;
}
