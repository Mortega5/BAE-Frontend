import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';

import { IconComponent } from 'src/app/shared/icon/icon.component';
@Component({
    selector: 'app-not-found-state',
    imports: [IconComponent, ButtonComponent, TranslatePipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './not-found-state.component.html'
})
export class NotFoundStateComponent {
  @Input() message = 'COMMON._not_found_default';
  @Input() backLabel = 'COMMON._back_to_list';
  @Output() back = new EventEmitter<void>();

}
