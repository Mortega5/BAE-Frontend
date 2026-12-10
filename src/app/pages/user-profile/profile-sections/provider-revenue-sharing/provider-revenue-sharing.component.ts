
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { TranslatePipe } from '@ngx-translate/core';
import { Report } from 'src/app/models/interfaces';
import { LocalStorageService } from "src/app/services/local-storage.service";
import { RevenueSharingService } from 'src/app/services/revenue-sharing.service';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { RevenueReportComponent } from 'src/app/shared/revenue-report/revenue-report.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';

import { AlertComponent } from 'src/app/shared/alert/alert.component';
@Component({
    selector: 'provider-revenue-sharing',
    imports: [AlertComponent, TranslatePipe, FontAwesomeModule, RevenueReportComponent, LoadingSpinnerComponent, ContentCardComponent],
    templateUrl: './provider-revenue-sharing.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './provider-revenue-sharing.component.css'
})

export class ProviderRevenueSharingComponent implements OnInit {
  private localStorage = inject(LocalStorageService);
  private revenueService = inject(RevenueSharingService);

  private cdr = inject(ChangeDetectorRef);

  loading = false;
  subscription: unknown;
  billing: unknown;
  revenue: unknown;
  revenueSummary: unknown;
  referral: unknown;
  support: unknown;
  errorMessage = '';
  showError = false;


  partyId = '';
  report: Report[] = [];


  async ngOnInit() {
    this.loading = true;
    this.initPartyInfo();
    try {
      const info = await this.revenueService.getRevenue(this.partyId);
      this.loading = false;
      console.log('------')
      console.log(info)
      this.report = info;
    } catch (error) {
      this.handleError(error, "There was an error accessing revenue sharing's data, please contact with an administrator.");
      this.loading = false;
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }

  }

  private handleError(error: unknown, defaultMessage: string) {
    console.error(defaultMessage, error);
    const err = error as HttpErrorResponse;
    this.errorMessage = err?.error?.error
      ? `Error: ${err.error.error}`
      : defaultMessage;
    this.showError = true;
    setTimeout(() => {
      this.showError = false;
      this.cdr.markForCheck();
    }, 3000);
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find(element => element.id == aux.logged_as)!;
        this.partyId = loggedOrg.partyId;
      }
    }
  }

}
