import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

/**
 * The message under a form control that is not valid. It opens with a short animation (and `prefers-reduced-motion` turns it off), and it is
 * drawn by whoever knows the best place for it: the dynamic form puts it under the field, a control that has more than one part (a code editor
 * with its own buttons, say) puts it next to the part the message is about.
 */
@Component({
    selector: 'app-field-error',
    imports: [TranslateModule],
    template: `
    @if (message) {
    <p class="field-error text-sm text-danger font-medium mt-1" role="alert" [attr.data-cy]="dataCy">{{ message | translate }}</p>
    }
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [`
    :host { display: block; }
    .field-error { animation: field-error-in 0.2s ease-out; }
    @keyframes field-error-in {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @media (prefers-reduced-motion: reduce) { .field-error { animation: none; } }
  `]
})
export class FieldErrorComponent {
  /** The translation key of the message, or nothing when the control is valid. */
  @Input() message?: string | null;
  @Input() dataCy?: string;
}
