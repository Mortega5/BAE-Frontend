import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'app-europe-trademark',
    template: `
    <div class="w-full">
  <div class="mx-auto max-w-[1180px] px-6 py-3 flex items-center gap-3">

    <img
      src="assets/logos/euflag.png"
      alt="EU flag"
      class="h-[18px] w-auto"
    />

    <p class="text-[14px] text-content-muted leading-none">
      {{ 'europeTrademark' | translate }}
    </p>

  </div>
</div>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [TranslatePipe]
})
export class EuropeTrademarkComponent {
  constructor() { }
}
