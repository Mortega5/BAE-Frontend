import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faQuestion } from '@fortawesome/pro-solid-svg-icons';
import { TooltipDirective } from '../tooltip/tooltip.directive';

/** The small "?" that sits beside a label and explains it in a tooltip card: `heading` is its title bar, `text` its body. Both are already
 * translated. Not named `title`: bound as a plain attribute that would also be the native tooltip of the element. */
@Component({
    selector: 'app-help-icon',
    imports: [FaIconComponent, TooltipDirective],
    template: `
    <button type="button" [appTooltip]="text" [appTooltipHeading]="heading" [attr.aria-label]="heading ? heading + ': ' + text : text"
      [attr.data-cy]="dataCy"
      class="ms-0.5 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-current bg-transparent text-content-muted hover:text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-100">
      <fa-icon [icon]="faQuestion" class="text-[0.5rem] leading-none"></fa-icon>
    </button>`,
    changeDetection: ChangeDetectionStrategy.OnPush,
    styles: [':host { display: inline-flex; align-items: center; }']
})
export class HelpIconComponent {
  @Input({ required: true }) text = '';
  @Input() heading = '';
  @Input() dataCy: string | null = null;

  protected readonly faQuestion = faQuestion;
}
