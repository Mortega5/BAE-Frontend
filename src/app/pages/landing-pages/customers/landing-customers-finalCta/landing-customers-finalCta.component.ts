import { Component, input, ChangeDetectionStrategy } from "@angular/core";
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: "app-landing-customers-finalCta",
    imports: [TranslateModule],
    templateUrl: "./landing-customers-finalCta.component.html",
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: "./landing-customers-finalCta.component.css"
})
export class LandingCustomersFinalCtaComponent {
  url = input.required<string>();
}
