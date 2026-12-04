import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: "app-landing-page-providers-grow",
    imports: [TranslateModule],
    templateUrl: "./landing-providers-grow.component.html",
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: "./landing-providers-grow.component.css"
})
export class LandingPageProvidersGrowComponent {
  url = input.required<string>();
}
