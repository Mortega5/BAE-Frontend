import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: 'app-loading-spinner',
    imports: [TranslateModule],
    templateUrl: './loading-spinner.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './loading-spinner.component.css'
})
export class LoadingSpinnerComponent {
  @Input() containerClass: string = 'w-full h-full flex justify-center align-middle';
  @Input() label: string = "Loading..."
}
