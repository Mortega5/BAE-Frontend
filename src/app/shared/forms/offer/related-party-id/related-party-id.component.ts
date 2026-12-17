import { Component, EventEmitter, Input, OnInit, Output, forwardRef, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from "@angular/forms";
import type { Organization } from 'src/app/models/tmf/party-catalog';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { FilteredPaginatedTableComponent } from 'src/app/shared/forms/filtered-paginated-table/filtered-paginated-table.component';
import { FormChangeState } from "../../../../models/interfaces";
import { AccountServiceService } from "../../../../services/account-service.service";

@Component({
    selector: 'app-related-party-id',
    imports: [
        FilteredPaginatedTableComponent
    ],
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => RelatedPartyIdComponent),
            multi: true
        }
    ],
    templateUrl: './related-party-id.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './related-party-id.component.css'
})
export class RelatedPartyIdComponent implements OnInit, ControlValueAccessor {
  private readonly cdr = inject(ChangeDetectorRef);
  private accService = inject(AccountServiceService);

  @Input() partyId: string | undefined;
  @Output() formChange = new EventEmitter<FormChangeState>();

  selectedParty: Organization | null = null;
  private incomingValue: Organization | null = null;
  private allPartiesPromise?: Promise<Organization[]>;

  partyColumns: TableColumn<Organization>[] = [
    { header: 'OFFERINGS._name', getValue: (item: Organization) => item.tradingName ?? '-' },
  ];

  partyFilters: FormField[] = [
    { type: 'string', name: 'search', label: 'CREATE_OFFER._search_party', placeholder: 'CREATE_OFFER._search_party_ph' },
  ];

  async ngOnInit() {
    const requestedPartyId = this.incomingValue?.id ?? this.partyId;

    if (requestedPartyId) {
      try {
        this.selectedParty = await this.accService.getOrgInfo(requestedPartyId);
      } catch (error) {
        console.error('Unable to load requested party by id:', requestedPartyId, error);
      }
    } else if (this.incomingValue?.id) {
      this.selectedParty = this.incomingValue;
    }
    // The party arrives after an await
    this.cdr.markForCheck();
  }

  private getAllParties(): Promise<Organization[]> {
    if (!this.allPartiesPromise) {
      this.allPartiesPromise = this.accService.getOrgList();
    }
    return this.allPartiesPromise;
  }

  fetchParties = async (params: PageRequest, filters: Record<string, unknown>): Promise<PageResult<Organization>> => {
    const parties = await this.getAllParties();
    const term = (filters['search'] ?? '').toString().toLowerCase().trim();
    const filtered = term
      ? parties.filter(p => p.tradingName?.toLowerCase().includes(term))
      : parties;

    return {
      items: filtered.slice(params.offset, params.offset + params.limit),
      total: filtered.length,
    };
  }

  onSelectedChange(value: Organization | null): void {
    this.selectedParty = value;
    this.onChange(value);
    this.onTouched();
  }

  // As ControlValueAccessor
  onChange: (value: Organization | null) => void = () => { };
  onTouched: () => void = () => { };

  writeValue(value: Organization | null): void {
    this.incomingValue = value;
    if (value) {
      this.selectedParty = value;
    }
    // The forms API calls this from outside the view: OnPush does not notice it
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: Organization | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
}
