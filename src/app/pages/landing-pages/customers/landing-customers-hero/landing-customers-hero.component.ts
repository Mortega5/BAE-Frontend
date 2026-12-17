import { Component, input, ChangeDetectionStrategy } from "@angular/core";
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: "app-landing-customers-hero",
    imports: [TranslatePipe],
    templateUrl: "./landing-customers-hero.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-customers-hero.component.css"
})
export class LandingCustomersHeroComponent {
  url = input.required<string>();
}
