import { Component, ChangeDetectionStrategy } from '@angular/core';
import { environment } from 'src/environments/environment';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
@Component({
    selector: 'app-about-dome',
    imports: [IconComponent,
        TranslatePipe
    ],
    templateUrl: './about-dome.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './about-dome.component.css'
})
export class AboutDomeComponent {
  domePublish: string = environment.DOME_PUBLISH_LINK
}
