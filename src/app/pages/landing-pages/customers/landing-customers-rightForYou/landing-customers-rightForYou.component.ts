import { AppIconName } from 'src/app/shared/icon/icons';
import { Component, ChangeDetectionStrategy } from "@angular/core";
import { TranslatePipe } from "@ngx-translate/core";

import { VerticalScrollCardsComponent } from "../../../../shared/vertical-scroll-cards/vertical-scroll-cards.component";
import { VerticalScrollCardsDirective } from "../../../../shared/vertical-scroll-cards/vertical-scroll-cards-directive";

import { IconComponent } from 'src/app/shared/icon/icon.component';
interface RightForYouCard {
  titleKey: string;
  descKey: string;
  icon: AppIconName;
}

@Component({
    selector: "app-landingpage-customers-right-for-you",
    imports: [IconComponent, 
    TranslatePipe,
    VerticalScrollCardsComponent,
    VerticalScrollCardsDirective
],
    templateUrl: "./landing-customers-rightForYou.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-customers-rightForYou.component.css"
})
export class LandingpageCustomersRightForYouComponent {

  get scrollHeight(): number {
    if (window.innerWidth < 768) return 460
    if (window.innerWidth < 1280) return 540
    return 636
  }

  cards: RightForYouCard[] = [
    {
      titleKey: "LANDINGPAGE.customers.rightForYou._regulatedIndustriesTitle",
      descKey: "LANDINGPAGE.customers.rightForYou._regulatedIndustriesDesc",
      icon: 'shield-half'
    },
    {
      titleKey: "LANDINGPAGE.customers.rightForYou._enterprisesTitle",
      descKey: "LANDINGPAGE.customers.rightForYou._enterprisesDesc",
      icon: 'building'
    },
    {
      titleKey: "LANDINGPAGE.customers.rightForYou._publicSectorTitle",
      descKey: "LANDINGPAGE.customers.rightForYou._publicSectorDesc",
      icon: 'building-bank'
    },
    {
      titleKey: "LANDINGPAGE.customers.rightForYou._complianceTeamsTitle",
      descKey: "LANDINGPAGE.customers.rightForYou._complianceTeamsDesc",
      icon: 'scale'
    },
    {
      titleKey: "LANDINGPAGE.customers.rightForYou._structuredProcurementTitle",
      descKey: "LANDINGPAGE.customers.rightForYou._structuredProcurementDesc",
      icon: 'file-check'
    }
  ];
}
