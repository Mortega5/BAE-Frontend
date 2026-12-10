import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy, inject, AfterViewInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faDownload } from "@fortawesome/pro-solid-svg-icons";
import { TranslatePipe } from '@ngx-translate/core';
import { initFlowbite } from 'flowbite';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { EventMessageService } from "src/app/services/event-message.service";
import { AppliedCustomerBillingRate, Invoice, InvoicesService } from 'src/app/services/invoices-service';
import { HttpErrorResponse } from '@angular/common/http';
import { LocalStorageService } from "src/app/services/local-storage.service";
import { NotificationService } from 'src/app/services/notification.service';
import { ProductInventoryPaths } from 'src/app/pages/product-inventory/product-inventory.paths';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { TabDirective } from 'src/app/shared/tabs/tab.directive';
import { TabsComponent } from 'src/app/shared/tabs/tabs.component';
import { environment } from 'src/environments/environment';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { LocaleDatePipe } from 'src/app/shared/pipes/locale-date.pipe';

/** An invoice with the fields the page shows. */
interface InvoiceRow extends Invoice {
  billDate?: string;
  billNo?: string;
  taxIncludedAmount?: { value?: number; unit?: string };
}

/** A rate applied to an invoice, with the fields the details show. */
interface AppliedRate extends AppliedCustomerBillingRate {
  name?: string;
  description?: string;
  type?: string;
  taxIncludedAmount?: { value?: number; unit?: string };
  product?: { href: string };
  periodCoverage?: { startDateTime: string; endDateTime: string };
}

@Component({
    selector: 'app-invoices-info',
    imports: [LocaleDatePipe, TranslatePipe, FontAwesomeModule, FormsModule, PaginatedTableComponent, LoadingSpinnerComponent, ButtonComponent, ModalComponent, TabsComponent, TabDirective, ContentCardComponent],
    providers: [DatePipe],
    templateUrl: './invoices-info.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './invoices-info.component.css'
})
export class InvoicesInfoComponent implements OnInit, OnDestroy, AfterViewInit {
  private localStorage = inject(LocalStorageService);
  private cdr = inject(ChangeDetectorRef);
  private invoicesService = inject(InvoicesService);
  private eventMessage = inject(EventMessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private notificationService = inject(NotificationService);

  readonly productInventoryPaths = ProductInventoryPaths;

  partyId = '';
  showInvoiceDetails = false;
  invoiceToShow: InvoiceRow | undefined;
  appliedCustomerBillingRates: AppliedRate[] = [];
  loadingACBRs = false;

  sellerRole: string = environment.SELLER_ROLE;
  buyerRole: string = environment.BUYER_ROLE;

  isSeller = false;
  role = this.buyerRole;

  isEditingBillNo = false;
  editableInvoiceName = '';

  @ViewChild(PaginatedTableComponent) paginatedTable?: PaginatedTableComponent<InvoiceRow>;

  private destroy$ = new Subject<void>();

  pageSizeOptions: number[] = [10, 20, 50];
  defaultSort: TableSort = { key: 'billDate', direction: 'desc' };

  invoiceColumns: TableColumn<InvoiceRow>[] = [
    { header: 'INVOICES._date', type: 'date', getValue: item => item.billDate, sortKey: 'billDate' },
    { header: 'INVOICES._billno', getValue: item => item.billNo ?? '-', sortKey: 'billNo' },
    { header: 'INVOICES._tax_included_amount', getValue: item => `${item.taxIncludedAmount?.value ?? ''}${item.taxIncludedAmount?.unit ?? ''}`, hideOnMobile: true },
    { header: 'INVOICES._status', getValue: item => item.state ?? '-', hideOnMobile: true, sortKey: 'state' },
    { header: 'INVOICES._actions', type: 'icon-button', icon: faDownload, tooltip: 'INVOICES._download', dataCy: 'downloadInvoice', onClick: item => this.downloadInvoice(item), width: 'w-24' },
  ];

  constructor() {
    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.initPartyInfo();
          this.cdr.markForCheck();
        }
      })
  }

  @HostListener('document:click')
  onClick() {
    if (this.showInvoiceDetails == true) {
      this.showInvoiceDetails = false;
      this.cdr.detectChanges();
    }
    initFlowbite();
  }

  ngOnInit() {
    this.initPartyInfo();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  initPartyInfo() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      if (aux.logged_as == aux.id) {
        this.partyId = aux.partyId;
        const userRoles = aux.roles.map(elem => {
          return elem.name
        })
        if (userRoles.includes(this.sellerRole)) {
          this.isSeller = true;
        }
      } else {
        const loggedOrg = aux.organizations.find(element => element.id == aux.logged_as)!;
        this.partyId = loggedOrg.partyId;
        const orgRoles = loggedOrg.roles.map(elem => {
          return elem.name
        })
        if (orgRoles.includes(this.sellerRole)) {
          this.isSeller = true;
        }
      }
      const requestedRole = this.route.snapshot.queryParamMap.get('role');
      this.role = (requestedRole === this.sellerRole && this.isSeller) ? this.sellerRole : this.buyerRole;
      this.paginatedTable?.refresh(true);
    }
    initFlowbite();
  }

  ngAfterViewInit() {
    initFlowbite();
  }

  fetchInvoices = async (params: PageRequest): Promise<PageResult<InvoiceRow>> => {
    return await this.invoicesService.getInvoicesPaged(params, this.partyId, this.role) as PageResult<InvoiceRow>;
  }

  async toggleShowDetails(invoice: InvoiceRow) {
    this.showInvoiceDetails = true;
    this.invoiceToShow = invoice;
    this.appliedCustomerBillingRates = [];
    this.loadingACBRs = true;
    this.isEditingBillNo = false;
    this.editableInvoiceName = invoice.billNo!;

    try {
      this.appliedCustomerBillingRates = await this.invoicesService.getAppliedCustomerBillingRates(invoice.id!) as AppliedRate[];
    } catch (error) {
      console.error('Error fetching applied customer billing rates:', error);
    } finally {
      this.loadingACBRs = false;
      this.cdr.markForCheck();
    }
  }

  onRoleChange(role: string) {
    this.role = role;
    this.router.navigate([], { relativeTo: this.route, queryParams: { role }, queryParamsHandling: 'merge' });
    this.paginatedTable?.refresh(true);
  }

  editInvoice() {
    this.isEditingBillNo = true;
    this.editableInvoiceName = this.invoiceToShow!.billNo!;
  }

  cancelEditBillNo() {
    this.isEditingBillNo = false;
    this.editableInvoiceName = this.invoiceToShow!.billNo!;
  }

  saveInvoice() {
    const invoice = this.invoiceToShow!;
    const oldName = invoice.billNo;
    invoice.billNo = this.editableInvoiceName;
    this.invoicesService.updateInvoice({
      billNo: this.editableInvoiceName
    }, invoice.id!).subscribe({
      next: () => {
        this.notificationService.showSuccess('INVOICES._update_billno_success');
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        invoice.billNo = oldName;
        this.cdr.markForCheck();
        const detail = error?.error?.error || error?.error?.message || error?.message;
        this.notificationService.showError('INVOICES._update_billno_error', detail ? { details: detail } : undefined);
        console.error('There was an error while updating!', error);
      }
    });
    this.isEditingBillNo = false;
  }

  downloadInvoice(invoice: InvoiceRow) {
    const url = `${environment.BASE_URL}/invoicing/invoices/${invoice.id}?format=xml-html`
    window.open(url, '_blank');
  }
}
