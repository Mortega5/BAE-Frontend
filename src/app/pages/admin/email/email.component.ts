import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  CONTACT_US_SUPPORT_TYPES,
  ContactUsDestinations,
  ContactUsSupportType
} from 'src/app/models/contact-us.constants';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { NotificationService } from 'src/app/services/notification.service';
import { emailAddressValidator, hostnameValidator, portValidator } from 'src/app/validators/validators';
import { environment } from 'src/environments/environment';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { DynamicFormComponent } from '../../../shared/forms/dynamic-form/dynamic-form.component';
import { ButtonComponent } from '../../../shared/button/button.component';
import { TranslatePipe } from '@ngx-translate/core';

interface EmailConfig {
  smtpServer?: string;
  smtpPort?: string;
  email?: string;
  emailUser?: string;
  /** The password is never sent back: only whether one is stored. */
  hasPassword?: boolean;
  contactUsDestinations?: Partial<ContactUsDestinations>;
}

type ContactUsDestinationControlName =
  | 'contactUsGeneralEmail'
  | 'contactUsTechnicalEmail'
  | 'contactUsOnboardingEmail'
  | 'contactUsLegalEmail';

@Component({
    selector: 'email',
    templateUrl: './email.component.html',
    styleUrl: './email.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, DynamicFormComponent, FormsModule, ReactiveFormsModule, ButtonComponent, TranslatePipe]
})
export class EmailComponent implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private notificationService = inject(NotificationService);


  private readonly configUrl = `${environment.BASE_URL}/charging/api/orderManagement/notify/config`;

  /** A password is stored: it is not asked again, and what is typed replaces it. */
  hasPassword = false;
  /** The configuration is being fetched. */
  loading = true;
  /** The configuration was fetched (or there is none yet): nothing can be saved or tested before, or the stored one could be overwritten blindly. */
  configLoaded = false;
  saving = false;
  testing = false;

  private readonly contactUsDestinationControlNames: Record<ContactUsSupportType, ContactUsDestinationControlName> = {
    general: 'contactUsGeneralEmail',
    technical: 'contactUsTechnicalEmail',
    onboarding: 'contactUsOnboardingEmail',
    legal: 'contactUsLegalEmail'
  };

  private readonly contactUsDestinationLabels: Record<ContactUsSupportType, string> = {
    general: 'ADMIN._contactUsGeneralEmail',
    technical: 'ADMIN._contactUsTechnicalEmail',
    onboarding: 'ADMIN._contactUsOnboardingEmail',
    legal: 'ADMIN._contactUsLegalEmail'
  };

  private readonly contactUsDestinationPlaceholders: Record<ContactUsSupportType, string> = {
    general: 'ADMIN._ph_contactUsGeneralEmail',
    technical: 'ADMIN._ph_contactUsTechnicalEmail',
    onboarding: 'ADMIN._ph_contactUsOnboardingEmail',
    legal: 'ADMIN._ph_contactUsLegalEmail'
  };

  readonly contactUsDestinationFields = CONTACT_US_SUPPORT_TYPES.map((supportType) => ({
    supportType,
    controlName: this.contactUsDestinationControlNames[supportType],
    labelKey: this.contactUsDestinationLabels[supportType],
    placeholderKey: this.contactUsDestinationPlaceholders[supportType]
  }));

  emailFormFields: FormField[] = this.buildEmailFormFields(false);

  /** The destinations are optional: an empty one is cleared in the backend. */
  contactUsFormFields: FormField[] = this.contactUsDestinationFields.map((destination): FormField => ({
    type: 'string',
    name: destination.controlName,
    label: destination.labelKey,
    placeholder: destination.placeholderKey,
    required: false,
    maxLength: 100,
    errorMessages: { invalidEmail: 'ADMIN._emailAddressInvalid' },
    dataCy: `admin${destination.controlName}`,
  }));

  emailForm = new FormGroup({
    smtpServer: new FormControl('', [Validators.required, hostnameValidator]),
    smtpPort: new FormControl('', [Validators.required, portValidator]),
    email: new FormControl('', [Validators.required, emailAddressValidator]),
    emailUser: new FormControl('', [Validators.required]),
    emailPassword: new FormControl('', [Validators.required]),
    contactUsGeneralEmail: new FormControl('', [emailAddressValidator]),
    contactUsTechnicalEmail: new FormControl('', [emailAddressValidator]),
    contactUsOnboardingEmail: new FormControl('', [emailAddressValidator]),
    contactUsLegalEmail: new FormControl('', [emailAddressValidator])
  });

  ngOnInit() {
    this.getConfig();
  }

  /** Nothing is saved or tested while another request is under way or before the configuration is known. */
  get busy(): boolean {
    return this.loading || !this.configLoaded || this.saving || this.testing;
  }

  private getErrorDetails(error: HttpErrorResponse | undefined): string | undefined {
    return error?.error?.error || error?.message || undefined;
  }

  /** The SMTP fields. The password is asked only for the first configuration: once one is stored, leaving it empty keeps it. */
  private buildEmailFormFields(hasPassword: boolean): FormField[] {
    return [
      {
        type: 'string', name: 'smtpServer', label: 'ADMIN._smtpServer', placeholder: 'ADMIN._ph_smtpServer', required: true, maxLength: 100,
        errorMessages: { invalidHostname: 'ADMIN._smtpServerInvalid' }, help: 'ADMIN._smtpServerHelp', dataCy: 'adminSmtpServer'
      },
      {
        type: 'string', name: 'smtpPort', label: 'ADMIN._smtpPort', placeholder: 'ADMIN._ph_smtpPort', required: true, maxLength: 5,
        errorMessages: { invalidPort: 'ADMIN._smtpPortInvalid' }, help: 'ADMIN._smtpPortHelp', dataCy: 'adminSmtpPort'
      },
      {
        type: 'string', name: 'email', label: 'ADMIN._sourceEmail', placeholder: 'ADMIN._ph_sourceEmail', required: true, maxLength: 100,
        errorMessages: { invalidEmail: 'ADMIN._emailAddressInvalid' }, help: 'ADMIN._sourceEmailHelp', dataCy: 'adminSourceEmail'
      },
      { type: 'string', name: 'emailUser', label: 'ADMIN._emailUser', autocomplete: 'off', placeholder: 'ADMIN._ph_emailUser', required: true, maxLength: 100, help: 'ADMIN._emailUserHelp', dataCy: 'adminEmailUser' },
      {
        type: 'string', name: 'emailPassword', label: 'ADMIN._emailPass', inputType: 'password', autocomplete: 'new-password',
        required: !hasPassword, maxLength: 100, dataCy: 'adminEmailPass',
        placeholder: hasPassword ? 'ADMIN._emailPasswordStored' : 'ADMIN._ph_emailPass',
        hint: hasPassword ? 'ADMIN._emailPasswordKeep' : 'ADMIN._emailPasswordRequired',
      },
    ];
  }

  private setHasPassword(hasPassword: boolean) {
    this.hasPassword = hasPassword;
    this.emailFormFields = this.buildEmailFormFields(hasPassword);
    const password = this.emailForm.controls.emailPassword;
    password.setValidators(hasPassword ? [] : [Validators.required]);
    password.updateValueAndValidity();
  }

  /** The form is locked while it is loading, saving or testing, and open again afterwards. */
  private syncLock() {
    if (this.busy) {
      this.emailForm.disable({ emitEvent: false });
    } else {
      this.emailForm.enable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  fillData(data: EmailConfig) {
    this.setHasPassword(data.hasPassword === true);
    const contactUsDestinations = data.contactUsDestinations ?? {};

    this.emailForm.setValue({
      smtpServer: data.smtpServer ?? '',
      smtpPort: data.smtpPort ?? '',
      email: data.email ?? '',
      emailUser: data.emailUser ?? '',
      emailPassword: '',
      contactUsGeneralEmail: contactUsDestinations.general ?? '',
      contactUsTechnicalEmail: contactUsDestinations.technical ?? '',
      contactUsOnboardingEmail: contactUsDestinations.onboarding ?? '',
      contactUsLegalEmail: contactUsDestinations.legal ?? ''
    });
  }

  getConfig() {
    this.loading = true;
    this.configLoaded = false;
    this.syncLock();
    return this.http.get<EmailConfig>(this.configUrl).pipe(
      finalize(() => {
        this.loading = false;
        this.syncLock();
      })
    ).subscribe({
      next: data => {
        this.fillData(data);
        this.configLoaded = true;
        this.cdr.markForCheck();
      },
      error: error => {
        // Before the first configuration there is nothing stored: the form starts empty
        if (error.status === 404) {
          this.fillData({});
          this.configLoaded = true;
          return;
        }
        console.error('There was an error while getting config!', error);
        this.notificationService.showError('ADMIN._emailConfigLoadError', { details: this.getErrorDetails(error) });
      }
    });
  }

  addConfig() {
    if (this.busy) return;
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      this.notificationService.showWarning('ADMIN._emailConfigInvalid');
      return;
    }

    const values = this.emailForm.getRawValue();
    const body = {
      smtpServer: values.smtpServer?.trim(),
      smtpPort: values.smtpPort?.trim(),
      email: values.email,
      emailUser: values.emailUser,
      // Empty keeps the stored password
      ...(values.emailPassword ? { emailPassword: values.emailPassword } : {}),
      contactUsDestinations: {
        general: values.contactUsGeneralEmail,
        technical: values.contactUsTechnicalEmail,
        onboarding: values.contactUsOnboardingEmail,
        legal: values.contactUsLegalEmail
      }
    };

    this.saving = true;
    this.syncLock();
    return this.http.post(this.configUrl, body).pipe(
      finalize(() => {
        this.saving = false;
        this.syncLock();
      })
    ).subscribe({
      next: () => {
        this.setHasPassword(this.hasPassword || !!values.emailPassword);
        this.emailForm.patchValue({ emailPassword: '' });
        this.emailForm.markAsPristine();
        this.notificationService.showSuccess('ADMIN._emailConfigUpdated');
      },
      error: error => {
        console.error('There was an error while updating!', error);
        this.notificationService.showError('ADMIN._emailConfigSaveError', { details: this.getErrorDetails(error) });
      }
    });
  }

  /** Tests the SMTP connection with the saved settings (the backend does not send any email), so it works whatever the form holds. */
  testConfig() {
    if (this.busy) return;

    this.testing = true;
    this.syncLock();
    return this.http.post(`${this.configUrl}/test`, null).pipe(
      finalize(() => {
        this.testing = false;
        this.syncLock();
      })
    ).subscribe({
      next: () => this.notificationService.showSuccess('ADMIN._emailTestSuccess'),
      error: error => {
        const messages: Record<number, string> = {
          400: 'ADMIN._emailTestInvalid',
          502: 'ADMIN._emailTestConnectionError',
          504: 'ADMIN._emailTestTimeout'
        };
        this.notificationService.showError(messages[error.status] ?? 'ADMIN._emailTestError');
      }
    });
  }
}
