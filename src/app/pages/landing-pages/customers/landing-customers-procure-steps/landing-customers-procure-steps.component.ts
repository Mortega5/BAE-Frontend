import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, input, ChangeDetectionStrategy } from "@angular/core";
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
interface ProcureStep {
  key: string;
  icon: AppIconName;
}


@Component({
    selector: "app-landing-customers-procure-steps",
    imports: [IconComponent, TranslatePipe],
    templateUrl: "./landing-customers-procure-steps.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-customers-procure-steps.component.css"
})
export class LandingCustomersProcureStepsComponent {
  url = input.required<string>();

  steps: ProcureStep[] = [
    { key: 'step1', icon: 'user' },
    { key: 'step2', icon: 'search' },
    { key: 'step3', icon: 'shopping-bag' },
    { key: 'step4', icon: 'friends' }
  ];
}
