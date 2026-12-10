import { Component, ChangeDetectorRef, OnDestroy, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faLinkedin,
  faXTwitter,
  faYoutube,
} from '@fortawesome/free-brands-svg-icons';
import { Subject, takeUntil } from 'rxjs';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ThemeService } from 'src/app/services/theme.service';
import { EventMessageService } from '../../services/event-message.service';
import { NavHeaderLink, NavLink } from '../../themes';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { EuropeTrademarkComponent } from '../europe-trademark/europe-trademark.component';
import { NgClass } from '@angular/common';
import { FeedbackModalComponent } from '../feedback-modal/feedback-modal.component';
import { TranslatePipe } from '@ngx-translate/core';


import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
@Component({
    selector: 'bae-footer',
    templateUrl: './footer.component.html',
    styleUrls: ['./footer.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ActivateDirective, FaIconComponent, EuropeTrademarkComponent, NgClass, FeedbackModalComponent, TranslatePipe]
})
export class FooterComponent implements OnInit, OnDestroy {
  private themeService = inject(ThemeService);
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  protected readonly faLinkedin = faLinkedin;
  protected readonly faYoutube = faYoutube;
  protected readonly faXTwitter = faXTwitter;
  private unSub = new Subject();

  checkLogged = false;
  feedback = false;
  isDomeTheme = false;

  socialLinks: { icon: IconDefinition; url: string }[] = [];
  footerLinks: NavHeaderLink[] = [];
  defaultFooterLinks: NavLink[] = [];
  columns: number;

  ngOnInit() {
    this.getCurrentThemeData();
    this.checkEventMessages();
    this.checkIfLogged();
  }

  private checkIfLogged() {
    const userInfo = this.localStorage.getValidLoginInfo();
    if (userInfo) {
      this.checkLogged = true;
    }
  }

  private checkEventMessages() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.unSub))
      .subscribe(ev => {
        if (ev.type === 'CloseFeedback') {
          this.feedback = false;
        }

        this.checkIfLogged();
        // Messages from other components, outside this view
        this.cdr.markForCheck();
      })
  }

  private getCurrentThemeData() {
    this.themeService.currentTheme$
      .pipe(takeUntil(this.unSub))
      .subscribe((theme) => {
        this.isDomeTheme = (theme?.name || '').toUpperCase() === 'DOME';
        this.footerLinks = theme?.links?.footerLinks || [];
        this.defaultFooterLinks = this.footerLinks.flatMap((linkGroup) => linkGroup.navLinks || []);
        this.columns = theme?.links?.footerLinksColsNumber || 0;

        this.socialLinks = [];

        if (theme?.links?.linkedin) {
          this.socialLinks.push({
            url: theme.links.linkedin,
            icon: this.faLinkedin,
          });
        }
        if (theme?.links?.twitter) {
          this.socialLinks.push({
            url: theme.links.twitter,
            icon: this.faXTwitter,
          });
        }
        if (theme?.links?.youtube) {
          this.socialLinks.push({
            url: theme.links.youtube,
            icon: this.faYoutube,
          });
        }
        this.cdr.markForCheck();
      });
  }

  goToRoute(path: string) {
    this.router.navigate([path]);
  }

  openNewTab(path: string) {
    window.open(path, '_blank');
  }

  ngOnDestroy() {
    this.unSub.complete();
    this.unSub.unsubscribe();
  }
}
