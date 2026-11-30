import { Component, OnInit, ViewChild } from '@angular/core';
import { AbstractControl, ValidationErrors } from '@angular/forms';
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
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { NotFoundStateComponent } from 'src/app/shared/not-found-state/not-found-state.component';
import { StepperStepDirective } from 'src/app/shared/stepper/stepper-step.directive';
import { StepperComponent } from 'src/app/shared/stepper/stepper.component';
import { UnsavedChangesModalComponent } from 'src/app/shared/unsaved-changes-modal/unsaved-changes-modal.component';

/** The most a `credentialsType` can have: what the proxy accepts. */
const MAX_CREDENTIALS_TYPE = 200;

/**
 * The configuration is well-formed JSON, an object (not a list, nor a single value), and says at least what kind of credential it is
 * for (`credentialsType`, a text that is not empty): the proxy refuses anything else, so it is told here, in the field.
 * The code field does not check JSON by itself, so this is what stops a text that does not parse from being sent.
 */
function jsonObject(control: AbstractControl): ValidationErrors | null {
  const text = control.value;
  if (typeof text !== 'string' || text.trim() === '') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { invalidJson: true };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return { notObject: true };
  const type = (parsed as Record<string, unknown>)['credentialsType'];
  if (typeof type !== 'string' || type.trim() === '') return { missingType: true };
  return type.trim().length > MAX_CREDENTIALS_TYPE ? { typeTooLong: true } : null;
}

/**
 * Makes or edits a template of credential configuration, as its own page like the other resources (`new` and `:id`, told
 * apart by the `mode` of the route). A template is a configuration kept to be used again: choosing one when a product is
 * made COPIES it, and nothing links the product to the template afterwards.
 */
@Component({
  selector: 'app-credential-config-form',
  standalone: true,
  imports: [TranslateModule, ButtonComponent, ConfirmModalComponent, DynamicFormComponent, LoadingSpinnerComponent,
    NotFoundStateComponent, StepperComponent, StepperStepDirective, UnsavedChangesModalComponent],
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
    {
      type: 'code', name: 'config', label: 'CREDENTIAL_CONFIGS._config', language: 'json', required: true,
      formatOnPaste: true, formatButton: true, minHeight: '260px', lineNumbers: false,
      placeholder: '{"credentialsType": "…", "claims": []}', hint: 'CREDENTIAL_CONFIGS._config_hint',
      validators: [jsonObject],
      errorMessages: {
        invalidJson: 'CREDENTIAL_CONFIGS._config_invalid_json',
        notObject: 'CREDENTIAL_CONFIGS._config_not_object',
        missingType: 'CREDENTIAL_CONFIGS._config_missing_type',
        typeTooLong: 'CREDENTIAL_CONFIGS._config_type_too_long',
      },
      dataCy: 'credentialConfigConfig'
    },
  ];
  readonly form = buildFormGroup(this.fields);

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
