import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { EmptyStateComponent } from '../../../shared/empty-state/empty-state.component';
import { TranslatePipe } from '@ngx-translate/core';

/** Placeholder for a workspace section that is not built yet. The route data gives it a `title` and `subtitle` (i18n keys). */
@Component({
    selector: 'app-dashboard-coming-soon',
    templateUrl: './dashboard-coming-soon.component.html',
    imports: [ContentCardComponent, EmptyStateComponent, TranslatePipe]
})
export class DashboardComingSoonComponent {
  private route = inject(ActivatedRoute);

  readonly title: string = this.route.snapshot.data['title'];
  readonly subtitle: string = this.route.snapshot.data['subtitle'];
}
