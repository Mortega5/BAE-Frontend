import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: 'dome-catalogs-hero',
    imports: [TranslateModule],
    templateUrl: './dome-catalogs-hero.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './dome-catalogs-hero.component.css'
})
export class DomeCatalogsHeroComponent {}
