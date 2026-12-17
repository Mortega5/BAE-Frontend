import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { VerticalScrollCardsComponent } from '../../../../shared/vertical-scroll-cards/vertical-scroll-cards.component';
import { VerticalScrollCardsDirective } from '../../../../shared/vertical-scroll-cards/vertical-scroll-cards-directive';

import { IconComponent } from 'src/app/shared/icon/icon.component';
interface ProviderGoodFitCard {
  titleKey: string;
  descKey: string;
  icon: AppIconName;
}

@Component({
    selector: "app-landing-page-providers-fit",
    imports: [IconComponent, TranslatePipe, VerticalScrollCardsComponent, VerticalScrollCardsDirective],
    templateUrl: "./landing-providers-fit.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-providers-fit.component.css"
})
export class LandingPageProvidersFitComponent {
  get scrollHeight(): number {
    if (window.innerWidth < 768) return 460
    if (window.innerWidth < 1280) return 540
    return 636
  }

  cards: ProviderGoodFitCard[] = [
    {
      titleKey: "LANDINGPAGE.providers.goodFit.cards.cloud.title",
      descKey: "LANDINGPAGE.providers.goodFit.cards.cloud.desc",
      icon: 'cloud'
    },
    {
      titleKey: "LANDINGPAGE.providers.goodFit.cards.saas.title",
      descKey: "LANDINGPAGE.providers.goodFit.cards.saas.desc",
      icon: 'puzzle'
    },
    {
      titleKey: "LANDINGPAGE.providers.goodFit.cards.deepTech.title",
      descKey: "LANDINGPAGE.providers.goodFit.cards.deepTech.desc",
      icon: 'rocket'
    },
    {
      titleKey: "LANDINGPAGE.providers.goodFit.cards.publicSector.title",
      descKey: "LANDINGPAGE.providers.goodFit.cards.publicSector.desc",
      icon: 'building-bank'
    }
  ];
}
