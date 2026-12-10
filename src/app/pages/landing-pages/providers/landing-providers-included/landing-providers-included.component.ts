import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, HostListener } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CarouselComponent } from '../../../../shared/carousel/carousel.component';

import { IconComponent } from 'src/app/shared/icon/icon.component';
interface ProviderIncludedCard {
  titleKey: string;
  descriptionKey: string;
  icon: AppIconName;
}

@Component({
    selector: 'app-landing-page-providers-included',
    templateUrl: './landing-providers-included.component.html',
    styleUrl: './landing-providers-included.component.css',
    imports: [IconComponent, TranslatePipe, CarouselComponent]
})
export class LandingPageProvidersIncludedComponent {
  visibleItems = 3;

  cards: ProviderIncludedCard[] = [
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.onboarding.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.onboarding.description',
      icon: 'circle-check'
    },
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.procurement.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.procurement.description',
      icon: 'rocket'
    },
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.trust.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.trust.description',
      icon: 'shield-half'
    },
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.performance.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.performance.description',
      icon: 'chart-bar'
    },
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.advanced.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.advanced.description',
      icon: 'settings'
    },
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.commercial.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.commercial.description',
      icon: 'credit-card'
    },
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.operational.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.operational.description',
      icon: 'help-circle'
    },
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.marketing.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.marketing.description',
      icon: 'speakerphone'
    },
    {
      titleKey: 'LANDINGPAGE.providers.included.cards.federated.title',
      descriptionKey: 'LANDINGPAGE.providers.included.cards.federated.description',
      icon: 'world'
    }
  ];

  constructor() {
    this.updateVisibleItems();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.updateVisibleItems();
  }

  private updateVisibleItems(): void {

    const width = window.innerWidth;

    if (width < 768) {
      this.visibleItems = 1;
      return;
    }

    if (width < 1280) {
      this.visibleItems = 2;
      return;
    }

    this.visibleItems = 3;
  }
}
