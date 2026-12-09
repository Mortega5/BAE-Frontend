import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { ReactiveFormsModule } from "@angular/forms";
import { Router } from '@angular/router';
import { TranslatePipe } from "@ngx-translate/core";
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { UsageSpecComponent } from 'src/app/shared/forms/usage-spec/usage-spec.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';

@Component({
    selector: 'create-usage-spec',
    imports: [
        UsageSpecComponent,
        TranslatePipe,
        ReactiveFormsModule,
        ButtonComponent
    ],
    templateUrl: './create-usage-spec.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './create-usage-spec.component.css'
})

export class CreateUsageSpecComponent implements OnInit, LeaveConfirmable {
  private cdr = inject(ChangeDetectorRef);
  private el = inject(ElementRef);
  private localStorage = inject(LocalStorageService);
  private router = inject(Router);

  @ViewChild(UsageSpecComponent) private usageSpecForm?: UsageSpecComponent;
  partyId: any = '';

  confirmLeave(): boolean | Promise<boolean> {
    return this.usageSpecForm?.confirmLeave() ?? true;
  }

  ngOnInit() {
    this.initPartyInfo();
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: any; }) => element.id == aux.logged_as)
        this.partyId = loggedOrg.partyId
      }
    }
  }

  goBack() {
    this.router.navigate([SellerOfferingsPaths.usageSpecs.list()]);
  }

}
