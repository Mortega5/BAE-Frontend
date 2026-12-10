import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { ReactiveFormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from "@ngx-translate/core";
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { UsageServiceService, UsageSpecification } from 'src/app/services/usage-service.service';
import { UsageSpecComponent } from 'src/app/shared/forms/usage-spec/usage-spec.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { NotFoundStateComponent } from 'src/app/shared/not-found-state/not-found-state.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';

@Component({
    selector: 'update-usage-spec',
    imports: [
        UsageSpecComponent,
        TranslatePipe,
        ReactiveFormsModule,
        LoadingSpinnerComponent,
        NotFoundStateComponent,
        ButtonComponent,
    ],
    templateUrl: './update-usage-spec.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './update-usage-spec.component.css'
})
export class UpdateUsageSpecComponent implements OnInit, LeaveConfirmable {
  private cdr = inject(ChangeDetectorRef);
  private el = inject(ElementRef);
  private localStorage = inject(LocalStorageService);
  private usageService = inject(UsageServiceService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  @ViewChild(UsageSpecComponent) private usageSpecForm?: UsageSpecComponent;
  partyId = '';
  usageSpec?: UsageSpecification;
  loading = false;

  get notFound(): boolean {
    return !this.loading && !this.usageSpec;
  }

  confirmLeave(): boolean | Promise<boolean> {
    return this.usageSpecForm?.confirmLeave() ?? true;
  }

  async ngOnInit() {
    this.initPartyInfo();
    const id = this.route.snapshot.paramMap.get('id')!;
    this.loading = true;
    try {
      this.usageSpec = await this.usageService.getUsageSpec(id, this.partyId);
    } catch (error) {
      console.error('Error loading usage specification', error);
    } finally {
      this.loading = false;
    }
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element: { id: string }) => element.id == aux.logged_as)!
        this.partyId = loggedOrg.partyId
      }
    }
  }

  goBack() {
    this.router.navigate([SellerOfferingsPaths.usageSpecs.list()]);
  }
}
