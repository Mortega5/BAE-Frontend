import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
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


@Component({
    selector: 'bae-footer',
    templateUrl: './footer.component.html',
    styleUrls: ['./footer.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [FaIconComponent, EuropeTrademarkComponent, NgClass, FeedbackModalComponent, TranslatePipe]
})
export class FooterComponent implements OnInit, OnDestroy {
  protected readonly faLinkedin = faLinkedin;
  protected readonly faYoutube = faYoutube;
  protected readonly faXTwitter = faXTwitter;
  private unSub = new Subject();

  checkLogged: boolean = false;
  feedback: boolean = false;
  isDomeTheme: boolean = false;

  socialLinks: { icon: any; url: string }[] = [];
  footerLinks: NavHeaderLink[] = [];
  defaultFooterLinks: NavLink[] = [];
  columns: number;

  constructor(
    private themeService: ThemeService,
    private localStorage: LocalStorageService,
    private eventMessage: EventMessageService,
    private router: Router) { }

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
