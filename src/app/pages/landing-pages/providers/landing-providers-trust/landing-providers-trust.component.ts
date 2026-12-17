import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
interface TrustCard {
  titleKey: string;
  descriptionKey: string;
  icon: AppIconName;
  alignEnd?: boolean;
}

@Component({
    selector: "app-landing-page-providers-trust",
    imports: [IconComponent, TranslatePipe],
    templateUrl: "./landing-providers-trust.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-providers-trust.component.css"
})
export class LandingPageProvidersTrustComponent {
  leftCards: TrustCard[] = [
    {
      titleKey: 'LANDINGPAGE.providers.trust.cards.euBasedProviders.title',
      descriptionKey: 'LANDINGPAGE.providers.trust.cards.euBasedProviders.description',
      icon: 'flag',
      alignEnd: true
    },
    {
      titleKey: 'LANDINGPAGE.providers.trust.cards.transparency.title',
      descriptionKey: 'LANDINGPAGE.providers.trust.cards.transparency.description',
      icon: 'shield-check'
    }
  ];

  rightCards: TrustCard[] = [
    {
      titleKey: 'LANDINGPAGE.providers.trust.cards.trustedSourcing.title',
      descriptionKey: 'LANDINGPAGE.providers.trust.cards.trustedSourcing.description',
      icon: 'file-download'
    },
    {
      titleKey: 'LANDINGPAGE.providers.trust.cards.dataSovereignty.title',
      descriptionKey: 'LANDINGPAGE.providers.trust.cards.dataSovereignty.description',
      icon: 'database'
    }
  ];
}
