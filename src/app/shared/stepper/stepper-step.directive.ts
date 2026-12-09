import { Directive, Input, TemplateRef } from '@angular/core';

@Directive({
  selector: '[stepperStep]',
  standalone: true,
})
export class StepperStepDirective {
  @Input() stepperStep = '';
  @Input() stepId = '';
  constructor(public templateRef: TemplateRef<void>) {}
}
