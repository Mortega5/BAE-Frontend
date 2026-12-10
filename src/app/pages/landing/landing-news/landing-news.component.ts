import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faArrowRight } from '@fortawesome/pro-regular-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { DomeBlogEntry, DomeBlogServiceService } from 'src/app/services/dome-blog-service.service';
import { CarouselComponent } from 'src/app/shared/carousel/carousel.component';
import { TileCardComponent } from 'src/app/shared/tile-card/tile-card.component';
import {
  blogEntryExcerpt, blogEntryFeaturedImage, blogEntryRouteId, extractBlogEntries, matchesBlogContentType
} from '../../dome-blog/blog-entry.util';
import { LocaleDatePipe } from 'src/app/shared/pipes/locale-date.pipe';

export const NEWS_WIDGET_CARD_COUNT = 3;

/** Latest news on the DOME dashboard, one at a time. Hidden when there are none or they fail to load. */
@Component({
    selector: 'app-landing-news',
    templateUrl: './landing-news.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [LocaleDatePipe, TranslatePipe, RouterLink, FontAwesomeModule, CarouselComponent, TileCardComponent]
})
export class LandingNewsComponent implements OnInit {
  private domeBlogService = inject(DomeBlogServiceService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  protected readonly faArrowRight = faArrowRight;
  readonly routeBase = '/news';
  entries: DomeBlogEntry[] = [];

  protected readonly featuredImage = blogEntryFeaturedImage;
  protected readonly excerpt = (entry: DomeBlogEntry) => blogEntryExcerpt(entry, 160);

  async ngOnInit(): Promise<void> {
    try {
      const response = await this.domeBlogService.getBlogEntries({ contentType: 'news', page: 1, limit: NEWS_WIDGET_CARD_COUNT });
      this.entries = extractBlogEntries(response)
        .filter(entry => matchesBlogContentType(entry, 'news'))
        .sort((a, b) => this.timestamp(b) - this.timestamp(a))
        .slice(0, NEWS_WIDGET_CARD_COUNT);
    } catch (error) {
      console.error('Unable to load the dashboard news', error);
      this.entries = [];
    }
    this.cdr.markForCheck();
  }

  openEntry(entry: DomeBlogEntry): void {
    this.router.navigate([this.routeBase, blogEntryRouteId(entry)]);
  }

  entryDate(entry: DomeBlogEntry): Date | null {
    const time = this.timestamp(entry);
    return time ? new Date(time) : null;
  }

  private timestamp(entry: DomeBlogEntry): number {
    const time = new Date(entry?.date as string | number).getTime();
    return Number.isNaN(time) ? 0 : time;
  }
}
