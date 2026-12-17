import { Component, input, ChangeDetectionStrategy } from "@angular/core";
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: "app-landing-customers-finalCta",
    imports: [TranslatePipe],
    templateUrl: "./landing-customers-finalCta.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: "./landing-customers-finalCta.component.css"
})
export class LandingCustomersFinalCtaComponent {
  url = input.required<string>();
}
