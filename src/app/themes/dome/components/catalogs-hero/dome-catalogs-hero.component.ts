import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'dome-catalogs-hero',
    imports: [TranslatePipe],
    templateUrl: './dome-catalogs-hero.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './dome-catalogs-hero.component.css'
})
export class DomeCatalogsHeroComponent {}
