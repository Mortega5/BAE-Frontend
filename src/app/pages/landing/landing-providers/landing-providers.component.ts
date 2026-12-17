import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, input, ChangeDetectionStrategy } from "@angular/core";
import { TranslatePipe } from "@ngx-translate/core";

import { IconComponent } from 'src/app/shared/icon/icon.component';
interface FeatureCard { html: string; hoverText: string; icon: AppIconName }
interface Step { num: string; title: string; desc: string }

@Component({
    selector: "app-landing-providers",
    imports: [IconComponent, TranslatePipe],
    templateUrl: "./landing-providers.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-providers.component.css"
})
export class LandingProvidersComponent {
  providersLink = input.required<string>();

  featureCards: FeatureCard[] = [
    {
      html: "DASHBOARD.providers.features.market.title",
      hoverText: "DASHBOARD.providers.features.market.desc",
      icon: 'world'
    },
    {
      html: "DASHBOARD.providers.features.trust.title",
      hoverText: "DASHBOARD.providers.features.trust.desc",
      icon: 'friends'
    },
    {
      html: "DASHBOARD.providers.features.tools.title",
      hoverText: "DASHBOARD.providers.features.tools.desc",
      icon: 'tools'
    },
    {
      html: "DASHBOARD.providers.features.portfolio.title",
      hoverText: "DASHBOARD.providers.features.portfolio.desc",
      icon: 'stack-2'
    }
  ];

  steps: Step[] = [
    {
      num: "01",
      title: "DASHBOARD.providers.steps.onboard.title",
      desc: "DASHBOARD.providers.steps.onboard.desc"
    },
    {
      num: "02",
      title: "DASHBOARD.providers.steps.verify.title",
      desc: "DASHBOARD.providers.steps.verify.desc"
    },
    {
      num: "03",
      title: "DASHBOARD.providers.steps.publish.title",
      desc: "DASHBOARD.providers.steps.publish.desc"
    }
  ];
}
