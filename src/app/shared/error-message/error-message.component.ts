import { Component, Input } from '@angular/core';
import { AlertComponent } from '../alert/alert.component';

@Component({
    selector: 'error-message',
    templateUrl: './error-message.component.html',
    styleUrl: './error-message.component.css',
    imports: [AlertComponent]
})
export class ErrorMessageComponent {
  @Input() message: any;

}
