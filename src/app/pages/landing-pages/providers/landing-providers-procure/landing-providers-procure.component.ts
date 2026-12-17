import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
interface ProcureStep {
  number: number;
  textKey: string;
  icon: AppIconName;
}

@Component({
    selector: "app-landing-page-providers-procure",
    imports: [IconComponent, TranslatePipe],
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
      icon: 'user'
    },
    {
      number: 2,
      textKey: 'LANDINGPAGE.providers.procureSteps.steps.step2',
      icon: 'search'
    },
    {
      number: 3,
      textKey: 'LANDINGPAGE.providers.procureSteps.steps.step3',
      icon: 'shopping-bag'
    },
    {
      number: 4,
      textKey: 'LANDINGPAGE.providers.procureSteps.steps.step4',
      icon: 'friends'
    }
  ];
}
