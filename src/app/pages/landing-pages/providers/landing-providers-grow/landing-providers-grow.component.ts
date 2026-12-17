import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: "app-landing-page-providers-grow",
    imports: [TranslatePipe],
    templateUrl: "./landing-providers-grow.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-providers-grow.component.css"
})
export class LandingPageProvidersGrowComponent {
  url = input.required<string>();
}
