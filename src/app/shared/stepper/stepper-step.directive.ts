import { Directive, Input, TemplateRef, inject } from '@angular/core';

@Directive({
  selector: '[stepperStep]',
  standalone: true,
})
export class StepperStepDirective {
  templateRef = inject<TemplateRef<void>>(TemplateRef);

  @Input() stepperStep = '';
  @Input() stepId = '';
}
