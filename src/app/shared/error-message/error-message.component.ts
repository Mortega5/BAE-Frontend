import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { AlertComponent } from '../alert/alert.component';

@Component({
    selector: 'error-message',
    templateUrl: './error-message.component.html',
    styleUrl: './error-message.component.css',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [AlertComponent]
})
export class ErrorMessageComponent {
  @Input() message: any;

}
