import { Component, input, ChangeDetectionStrategy } from "@angular/core";

import { RouterLink } from "@angular/router";
import { TranslateModule } from '@ngx-translate/core';

type Milestone = {
  title: string;
  desc: string;
  active: boolean;
};

@Component({
    selector: "app-landing-ecosystem",
    templateUrl: "./landing-ecosystem.component.html",
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [TranslateModule, RouterLink]
})
export class LandingEcosystemComponent {

  milestones: Milestone[] = [
    {
      title: "DASHBOARD.ecosystem._milestones._live._title",
      desc: "DASHBOARD.ecosystem._milestones._live._desc",
      active: true,
    },
    {
      title: "DASHBOARD.ecosystem._milestones._tools._title",
      desc: "DASHBOARD.ecosystem._milestones._tools._desc",
      active: false,
    },
    {
      title: "DASHBOARD.ecosystem._milestones._federation._title",
      desc: "DASHBOARD.ecosystem._milestones._federation._desc",
      active: false,
    },
  ];
}
