import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: "app-landing-page-providers-hero",
    imports: [TranslateModule],
    templateUrl: "./landing-providers-hero.component.html",
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: "./landing-providers-hero.component.css"
})
export class LandingPageProvidersHeroComponent {
  url = input.required<string>();
}
