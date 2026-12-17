import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
@Component({
    selector: 'app-landing-whatsdome',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './landing-whatsdome.component.html',
    styleUrls: ['./landing-whatsdome.component.css'],
    imports: [IconComponent, TranslatePipe]
})
export class LandingWhatsDome {
}
