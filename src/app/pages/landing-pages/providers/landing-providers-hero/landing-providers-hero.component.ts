import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: "app-landing-page-providers-hero",
    imports: [TranslatePipe],
    templateUrl: "./landing-providers-hero.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-providers-hero.component.css"
})
export class LandingPageProvidersHeroComponent {
  url = input.required<string>();
}
