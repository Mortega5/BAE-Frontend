import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { Component, input, ChangeDetectionStrategy } from "@angular/core";
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faBagShopping, faHandshake, faMagnifyingGlass, faUser } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';

interface ProcureStep {
  key: string;
  icon: IconDefinition;
}


@Component({
    selector: "app-landing-customers-procure-steps",
    imports: [TranslatePipe, FontAwesomeModule],
    templateUrl: "./landing-customers-procure-steps.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-customers-procure-steps.component.css"
})
export class LandingCustomersProcureStepsComponent {
  url = input.required<string>();

  steps: ProcureStep[] = [
    { key: 'step1', icon: faUser },
    { key: 'step2', icon: faMagnifyingGlass },
    { key: 'step3', icon: faBagShopping },
    { key: 'step4', icon: faHandshake }
  ];
}
