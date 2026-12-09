
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';

/** Card around the routed page. The menu lives in the dashboard shell, which mounts these routes. */
@Component({
    selector: 'app-analytics',
    imports: [RouterModule],
    templateUrl: './analytics.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './analytics.component.css'
})
export class AnalyticsComponent {}
