import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faCircleXmark } from '@fortawesome/pro-regular-svg-icons';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';

@Component({
    selector: 'app-not-found-state',
    imports: [ButtonComponent, FontAwesomeModule, TranslateModule],
    changeDetection: ChangeDetectionStrategy.Eager,
    templateUrl: './not-found-state.component.html'
})
export class NotFoundStateComponent {
  @Input() message = 'COMMON._not_found_default';
  @Input() backLabel = 'COMMON._back_to_list';
  @Output() back = new EventEmitter<void>();

  protected readonly faCircleXmark = faCircleXmark;
}
