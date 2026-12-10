import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faBagShopping, faHandshake, faMagnifyingGlass, faUser } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';

interface ProcureStep {
  number: number;
  textKey: string;
  icon: IconDefinition;
}

@Component({
    selector: "app-landing-page-providers-procure",
    imports: [TranslatePipe, FontAwesomeModule],
    templateUrl: "./landing-providers-procure.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-providers-procure.component.css"
})
export class LandingPageProvidersProcureComponent {
  url = input.required<string>();

  steps: ProcureStep[] = [
    {
      number: 1,
      textKey: 'LANDINGPAGE.providers.procureSteps.steps.step1',
      icon: faUser
    },
    {
      number: 2,
      textKey: 'LANDINGPAGE.providers.procureSteps.steps.step2',
      icon: faMagnifyingGlass
    },
    {
      number: 3,
      textKey: 'LANDINGPAGE.providers.procureSteps.steps.step3',
      icon: faBagShopping
    },
    {
      number: 4,
      textKey: 'LANDINGPAGE.providers.procureSteps.steps.step4',
      icon: faHandshake
    }
  ];
}
