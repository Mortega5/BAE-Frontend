import { ChangeDetectorRef, Directive, OnInit, ViewChild, inject } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LeaveConfirmable } from 'src/app/guard/unsaved-changes.guard';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { PlatformTemplateFields, TemplateFormBase, TemplateIdentity } from 'src/app/models/template.model';
import { NotificationService } from 'src/app/services/notification.service';
import { TemplateHttpService } from 'src/app/services/template-http.service';
import { TemplateFormShellComponent } from './template-form-shell.component';

/** The name and the description, which every kind of template has: the fields its dynamic form draws. `prefix` goes in front of the `data-cy`. */
export const templateFormFields = (textKey: string, prefix: string): FormField[] => [
  {
    type: 'string', name: 'name', label: `${textKey}._name`, required: true, maxLength: 100,
    placeholder: `${textKey}._name_placeholder`, dataCy: `${prefix}Name`,
  },
  { type: 'textarea', name: 'description', label: `${textKey}._description`, maxLength: 500, dataCy: `${prefix}Description` },
];

/**
 * What the page that makes or edits a template of any kind does, the same for all: its own page like the other resources (`new` and `:id`, told
 * apart by the `mode` of the route), loads the template, saves it (a name that is taken is told as such), deletes it, and asks before leaving with
 * changes. A kind says what it is (`service`, `textKey`, the way back), how its form is (`form`: the name and description fields plus its own
 * content) and how the content goes to the form and back (`contentToForm`, `contentFromForm`). The view is `app-template-form-shell`, which the
 * HTML of the kind fills with the controls of its content.
 *
 * The texts of the kind are in the namespace `textKey`: `_back`, `_create`, `_update`, `_delete`, `_not_found`, `_step`, `_step_desc`,
 * `_delete_confirm_title`/`_message`, `_save_success`, `_save_error`, `_name_taken`, `_delete_success` and `_delete_error`.
 */
@Directive()
export abstract class TemplateFormPage<T extends TemplateIdentity, F extends TemplateFormBase> implements OnInit, LeaveConfirmable {
  @ViewChild(TemplateFormShellComponent) private shell?: TemplateFormShellComponent;

  protected abstract readonly service: TemplateHttpService<T, F>;
  abstract readonly textKey: string;
  /** What `data-cy` of this page starts with, e.g. `credentialConfig`. */
  abstract readonly dataCyPrefix: string;
  abstract readonly form: FormGroup;
  protected abstract listPath(): string;
  /** What of the template goes into the form besides the name and the description. */
  protected abstract contentToForm(template: T): Record<string, unknown>;
  /** The page of the administration that manages the platform's templates: what is made here is the platform's, and the way back is its list. */
  readonly platform = inject(ActivatedRoute).snapshot.data['platform'] === true;
  /** In the administration, a saved template of the platform has the switch that turns it on or off for everybody. */
  get canSwitch(): boolean {
    return this.platform && this.isUpdate && !!this.template && !this.loading;
  }
  /** Whether the template is on (every template is, unless the proxy says otherwise). */
  get enabled(): boolean {
    return (this.template as Partial<PlatformTemplateFields> | undefined)?.enabled !== false;
  }
  /** The switch does not wait for the form to be saved: it is the administrator's, not a field of the template, and it is told at once. */
  async setEnabled(enabled: boolean): Promise<void> {
    if (!this.template || enabled === this.enabled) return;
    try {
      this.template = await this.service.setEnabled(this.template.id, enabled);
      this.notifications.showSuccess(`${this.textKey}._${enabled ? 'enabled' : 'disabled'}_success`);
    } catch (error: unknown) {
      this.notifications.showError(`${this.textKey}._switch_error`, { details: this.errorDetail(error) });
    }
    this.cdr.markForCheck();
  }
  /** Makes the template with what the form says; in the administration it is the platform's. */
  protected createTemplate(body: F): Promise<T> {
    return this.platform ? this.service.createForPlatform(body) : this.service.create(body);
  }
  /** What of the form goes into the body besides the name and the description. */
  protected abstract contentFromForm(value: Record<string, unknown>): Omit<F, keyof TemplateFormBase>;

  mode: 'create' | 'update' = 'create';
  template?: T;
  loading = false;
  saving = false;
  showDeleteConfirm = false;
  /** Set once the page has saved or deleted, so that leaving it is not asked about. */
  private leaveAllowed = false;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly notifications = inject(NotificationService);

  get isUpdate(): boolean { return this.mode === 'update'; }
  get notFound(): boolean { return this.isUpdate && !this.loading && !this.template; }
  get canAdvance(): boolean { return this.form.valid; }
  get canSave(): boolean { return !this.loading && this.form.valid && this.isEditable; }
  /**
   * Whether the user can change this template: one the proxy says is not editable is shown but not saved. A global one is changed only in the
   * administration: in the seller's page it is shown, not edited, even for an administrator.
   */
  get isEditable(): boolean {
    const template = this.template as Partial<PlatformTemplateFields> | undefined;
    return template?.editable !== false && (this.platform || template?.scope !== 'platform');
  }
  /** A template of the platform that the user cannot change is shown with its content but not saved: it says so, and how to get one to change. */
  get readOnlyNotice(): boolean {
    return this.isUpdate && !!this.template && !this.isEditable;
  }
  /** Which notice the page shows: the one that comes from the configuration (in the administration), or the one of a global template seen by a user. */
  get readOnlyNoticeKey(): string {
    return `${this.textKey}.${(this.template as Partial<PlatformTemplateFields> | undefined)?.readOnly && this.platform ? '_read_only_notice' : '_platform_notice'}`;
  }
  get leaveNeedsConfirmation(): boolean { return !(this.leaveAllowed || !this.form.dirty); }

  get deleteMessage(): string {
    return this.translate.instant(`${this.textKey}._delete_confirm_message`, { name: this.template?.name ?? '' });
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
        ...this.contentToForm(this.template),
      });
      if (!this.isEditable) this.form.disable();
    } catch (error) {
      // A template that is not there (or is another owner's) is shown as not found
      console.error(`Error loading ${this.textKey}`, error);
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  confirmLeave(): boolean | Promise<boolean> {
    if (!this.leaveNeedsConfirmation) return true;
    return this.shell?.confirmLeave(() => void this.save()) ?? true;
  }

  goBack(): void {
    this.router.navigate([this.listPath()]);
  }

  async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.saving || this.form.invalid || !this.isEditable) return;
    this.saving = true;
    try {
      const value = this.form.value;
      const description = String(value['description'] ?? '').trim();
      const body = {
        name: String(value['name'] ?? '').trim(),
        ...(description === '' ? {} : { description }),
        ...this.contentFromForm(value),
      } as F;
      if (this.isUpdate) {
        await this.service.replace(this.template!.id, body);
      } else {
        await this.createTemplate(body);
      }
      this.notifications.showSuccess(`${this.textKey}._save_success`);
      this.leaveAllowed = true;
      this.goBack();
    } catch (error: unknown) {
      this.notifications.showError(
        (error as { status?: number } | null)?.status === 409 ? `${this.textKey}._name_taken` : `${this.textKey}._save_error`,
        { details: (error as { status?: number } | null)?.status === 409 ? undefined : this.errorDetail(error) },
      );
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  async onDeleteResolved(confirmed: boolean): Promise<void> {
    this.showDeleteConfirm = false;
    if (!confirmed || !this.template) return;
    try {
      await this.service.remove(this.template.id);
      this.notifications.showSuccess(`${this.textKey}._delete_success`);
      this.leaveAllowed = true;
      this.goBack();
    } catch (error: unknown) {
      this.notifications.showError(`${this.textKey}._delete_error`, { details: this.errorDetail(error) });
    }
  }

  private errorDetail(error: unknown): string | undefined {
    const e = error as { error?: { error?: string; message?: string }; message?: string } | null | undefined;
    return e?.error?.error || e?.error?.message || e?.message || undefined;
  }
}
