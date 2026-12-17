import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { countries } from 'src/app/models/country.const';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { AccountServiceService } from 'src/app/services/account-service.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';

/** Small standalone modal to set an organization's country, for flows (like the buyer
 * price-plan drawer) that need it set before continuing but shouldn't drag the seller
 * in to the full profile page. Reuses AccountServiceService.updateOrgCountry, which
 * rebuilds the whole partyCharacteristic array so logo/description/website survive. */
@Component({
    selector: 'app-set-country-modal',
    imports: [ModalComponent, DynamicFormComponent, ButtonComponent, TranslatePipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './set-country-modal.component.html'
})
export class SetCountryModalComponent implements OnChanges {
  private accountService = inject(AccountServiceService);
  private notificationService = inject(NotificationService);

  @Input() visible = false;
  @Input() partyId: string | undefined;
  @Output() saved = new EventEmitter<string>();
  @Output() closed = new EventEmitter<void>();

  /** A signal: it is cleared after an await, where OnPush would not notice a plain field. */
  readonly saving = signal(false);
  countryFields: FormField[] = [
    {
      type: 'select', name: 'country', label: 'PROFILE._country', required: true,
      searchable: true, dataCy: 'buyerCountry', placeholder: 'PROFILE._country_placeholder',
      options: countries.map(country => ({ value: country.code, label: country.name })),
    },
  ];
  form = buildFormGroup(this.countryFields);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.form.reset();
    }
  }

  close(): void {
    this.closed.emit();
  }

  async save(): Promise<void> {
    if (this.form.invalid || this.saving() || !this.partyId) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      await this.accountService.updateOrgCountry(this.partyId, this.form.value.country);
      this.notificationService.showSuccess('PROFILE._success');
      this.saved.emit(this.form.value.country);
    } catch (error: unknown) {
      const e = error as { error?: { error?: string; message?: string }; message?: string } | null | undefined;
      this.notificationService.showError('PROFILE._update_error', {
        details: e?.error?.error || e?.error?.message || e?.message
      });
    } finally {
      this.saving.set(false);
    }
  }
}
