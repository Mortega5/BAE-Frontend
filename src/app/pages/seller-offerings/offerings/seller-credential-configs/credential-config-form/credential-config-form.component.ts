import { Component, OnInit, ViewChild } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { credentialConfigValidator } from 'src/app/shared/forms/credential-config-fields/credential-config.codec';
import { CredentialConfigFieldsComponent } from 'src/app/shared/forms/credential-config-fields/credential-config-fields.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { NotFoundStateComponent } from 'src/app/shared/not-found-state/not-found-state.component';
import { StepperStepDirective } from 'src/app/shared/stepper/stepper-step.directive';
import { StepperComponent } from 'src/app/shared/stepper/stepper.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';

/**
 * The form: the name and the description, which the dynamic form draws, and the configuration, a control that keeps it as JSON text and
 * that `app-credential-config-fields` edits, as fields or as the JSON. The proxy asks of it at least a `credentialsType`, which is
 * told in the field and not when it is sent.
 */
const buildForm = (fields: FormField[]): FormGroup => {
  const form = buildFormGroup(fields);
  form.addControl('config', new FormControl('', [Validators.required, credentialConfigValidator]));
  return form;
};

/**
 * Makes or edits a template of credential configuration, as its own page like the other resources (`new` and `:id`, told
 * apart by the `mode` of the route). A template is a configuration kept to be used again: choosing one when a product is
 * made COPIES it, and nothing links the product to the template afterwards.
 */
@Component({
  selector: 'app-credential-config-form',
  standalone: true,
  imports: [TranslateModule, ButtonComponent, ConfirmModalComponent, CredentialConfigFieldsComponent, DynamicFormComponent,
    LoadingSpinnerComponent, NotFoundStateComponent, StepperComponent, StepperStepDirective, UnsavedChangesModalComponent],
  templateUrl: './credential-config-form.component.html',
})
export class CredentialConfigFormComponent implements OnInit, LeaveConfirmable {
  @ViewChild(UnsavedChangesModalComponent) private unsavedChangesModal?: UnsavedChangesModalComponent;

  mode: 'create' | 'update' = 'create';
  template?: CredentialConfigTemplate;
  loading = false;
  saving = false;
  showDeleteConfirm = false;
  /** Set once the page has saved or deleted, so that leaving it is not asked about. */
  private leaveAllowed = false;

  readonly fields: FormField[] = [
    {
      type: 'string', name: 'name', label: 'CREDENTIAL_CONFIGS._name', required: true, maxLength: 100,
      placeholder: 'CREDENTIAL_CONFIGS._name_placeholder', dataCy: 'credentialConfigName'
    },
    {
      type: 'textarea', name: 'description', label: 'CREDENTIAL_CONFIGS._description', maxLength: 500,
      dataCy: 'credentialConfigDescription'
    },
  ];
  readonly form = buildForm(this.fields);

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private translate: TranslateService,
    private service: CredentialConfigService,
    private notifications: NotificationService,
  ) {}

  get isUpdate(): boolean { return this.mode === 'update'; }
  get notFound(): boolean { return this.isUpdate && !this.loading && !this.template; }
  get canAdvance(): boolean { return this.form.valid; }
  get canSave(): boolean { return !this.loading && this.form.valid; }
  get leaveNeedsConfirmation(): boolean { return !(this.leaveAllowed || !this.form.dirty); }

  get deleteMessage(): string {
    return this.translate.instant('CREDENTIAL_CONFIGS._delete_confirm_message', { name: this.template?.name ?? '' });
  }

  async ngOnInit(): Promise<void> {
    this.mode = this.route.snapshot.data['mode'] ?? 'create';
    if (!this.isUpdate) return;
    this.loading = true;
    try {
      this.template = await this.service.get(this.route.snapshot.paramMap.get('id')!);
      this.form.reset({
        name: this.template.name,
        description: this.template.description ?? '',
        config: JSON.stringify(this.template.config, null, 2),
      });
    } catch (error) {
      // A template that is not there (or is another owner's) is shown as not found
      console.error('Error loading credential configuration', error);
    } finally {
      this.loading = false;
    }
  }

  confirmLeave(): boolean | Promise<boolean> {
    if (!this.leaveNeedsConfirmation) return true;
    return this.unsavedChangesModal?.confirm(() => void this.save()) ?? true;
  }

  goBack(): void {
    this.router.navigate([SellerOfferingsPaths.credentialConfigs.list()]);
  }

  async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.saving || this.form.invalid) return;
    this.saving = true;
    try {
      const { name, description, config } = this.form.value;
      const body = {
        name: String(name ?? '').trim(),
        ...(String(description ?? '').trim() === '' ? {} : { description: String(description).trim() }),
        config: JSON.parse(config),
      };
      if (this.isUpdate) {
        await this.service.replace(this.template!.id, body);
      } else {
        await this.service.create(body);
      }
      this.notifications.showSuccess('CREDENTIAL_CONFIGS._save_success');
      this.leaveAllowed = true;
      this.goBack();
    } catch (error: any) {
      this.notifications.showError(
        error?.status === 409 ? 'CREDENTIAL_CONFIGS._name_taken' : 'CREDENTIAL_CONFIGS._save_error',
        { details: error?.status === 409 ? undefined : this.errorDetail(error) },
      );
    } finally {
      this.saving = false;
    }
  }

  async onDeleteResolved(confirmed: boolean): Promise<void> {
    this.showDeleteConfirm = false;
    if (!confirmed || !this.template) return;
    try {
      await this.service.remove(this.template.id);
      this.notifications.showSuccess('CREDENTIAL_CONFIGS._delete_success');
      this.leaveAllowed = true;
      this.goBack();
    } catch (error: any) {
      this.notifications.showError('CREDENTIAL_CONFIGS._delete_error', { details: this.errorDetail(error) });
    }
  }

  private errorDetail(error: any): string | undefined {
    return error?.error?.error || error?.error?.message || error?.message || undefined;
  }
}
