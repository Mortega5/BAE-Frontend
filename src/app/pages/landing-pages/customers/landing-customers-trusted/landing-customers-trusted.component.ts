import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, ChangeDetectionStrategy } from "@angular/core";
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
interface ValueItem {
  key: string;
}

interface InfoCard {
  titleKey: string;
  descKey: string;
  icon: AppIconName;
}

@Component({
    selector: "app-landing-customers-trusted",
    imports: [IconComponent, TranslatePipe],
    templateUrl: "./landing-customers-trusted.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-customers-trusted.component.css"
})
export class LandingCustomersTrustedComponent {

  values: ValueItem[] = [
    { key: "LANDINGPAGE.customers.trusted.values.trustStandardised" },
    { key: "LANDINGPAGE.customers.trusted.values.evidenceVisible" },
    { key: "LANDINGPAGE.customers.trusted.values.comparisonSimplified" },
  ];

  leftCards: InfoCard[] = [
    {
      titleKey: "LANDINGPAGE.customers.trusted.cards.verifiedServices.title",
      descKey: "LANDINGPAGE.customers.trusted.cards.verifiedServices.desc",
      icon: 'table',
    },
    {
      titleKey: "LANDINGPAGE.customers.trusted.cards.trustIndicators.title",
      descKey: "LANDINGPAGE.customers.trusted.cards.trustIndicators.desc",
      icon: 'thumb-up',
    },
  ];

  rightCards: InfoCard[] = [
    {
      titleKey: "LANDINGPAGE.customers.trusted.cards.documentation.title",
      descKey: "LANDINGPAGE.customers.trusted.cards.documentation.desc",
      icon: 'file-text',
    },
    {
      titleKey: "LANDINGPAGE.customers.trusted.cards.crossBorderAccess.title",
      descKey: "LANDINGPAGE.customers.trusted.cards.crossBorderAccess.desc",
      icon: 'world',
    },
  ];
}
