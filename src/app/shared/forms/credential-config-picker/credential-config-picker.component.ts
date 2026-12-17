import { Component, Input, OnDestroy, OnInit, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { FormField, SelectableFormField } from 'src/app/models/formFields/form-field.model';
import { CredentialConfigService } from 'src/app/services/credential-config.service';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { DynamicFormComponent } from '../dynamic-form/dynamic-form.component';

/**
 * Fills the JSON of a credential configuration from one of the templates of the organisation.
 *
 * It COPIES: the JSON of the template is written into the field as text, and nothing remembers which template it was.
 * Changing or removing the template afterwards does not touch what was copied, and the other way round.
 */
@Component({
    selector: 'app-credential-config-picker',
    imports: [TranslatePipe, DynamicFormComponent, ConfirmModalComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './credential-config-picker.component.html'
})
export class CredentialConfigPickerComponent implements OnInit, OnDestroy {
  private service = inject(CredentialConfigService);
  private translate = inject(TranslateService);
  private cdr = inject(ChangeDetectorRef);

  /** The form of the value of the characteristic: its `value` control holds the JSON text. */
  @Input({ required: true }) target!: FormGroup;
  /** Whether the note that it copies is shown under the select. */
  @Input() notice = true;

  templates: CredentialConfigTemplate[] = [];
  /** Whether the list has come: until then the picker is drawn (empty), so a section that grows when it appears measures its real height. */
  loaded = false;
  fields: FormField[] = [];
  readonly pickForm = new FormGroup({ template: new FormControl('') });
  /** The template chosen while the field already has something: it is only copied once the user agrees to replace it. */
  pending?: CredentialConfigTemplate;
  /** The template that the select shows: the last one copied. It is only what was copied from, not a link: nothing keeps it beyond this. */
  private applied = '';

  private subscription?: Subscription;

  async ngOnInit(): Promise<void> {
    this.subscription = this.pickForm.controls.template.valueChanges.subscribe((id) => this.onPick(id));
    // The select is there from the first moment, with no options yet: a section that grows when it appears measures its height with the select in it
    // (it used to be drawn after the list came, so the section jumped when the animation ended)
    const field: SelectableFormField = {
      type: 'select', name: 'template', label: '', searchable: true, showSearch: true,
      placeholder: 'CREDENTIAL_CONFIGS._picker_label', dataCy: 'credentialConfigPicker', options: [],
    };
    this.fields = [field];
    try {
      // Only what is switched on: a global configuration that an administrator switched off is not offered
      this.templates = await this.service.listAll({ enabled: true });
    } catch {
      // Without the list there is nothing to offer; the field still works by hand
      this.templates = [];
    }
    this.loaded = true;
    field.options = this.templates.map((template) => ({ value: template.id, label: template.name, subtitle: this.subtitleOf(template) }));
    // The templates arrive after an await
    this.cdr.markForCheck();
  }

  /** The description, preceded by "Global" when the configuration is the platform's. */
  private subtitleOf(template: CredentialConfigTemplate): string | undefined {
    const origin = template.scope === 'platform' ? this.translate.instant('CREDENTIAL_CONFIGS._platform') : '';
    return [origin, template.description].filter((part) => !!part).join(' · ') || undefined;
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  onReplaceResolved(confirmed: boolean): void {
    const template = this.pending;
    this.pending = undefined;
    if (confirmed && template) this.copy(template);
    // The select shows the chosen one, and goes back to the previous one when the user does not agree to replace
    this.pickForm.reset({ template: this.applied }, { emitEvent: false });
  }

  private onPick(id: string | null): void {
    const template = this.templates.find((candidate) => candidate.id === id);
    if (!template) return;
    const current = this.target.get('value')?.value;
    if (typeof current === 'string' && current.trim() !== '') {
      this.pending = template;
      return;
    }
    this.copy(template);
  }

  /** The copy: the JSON is written as text, so the field holds a value of its own. */
  private copy(template: CredentialConfigTemplate): void {
    const value = this.target.get('value');
    value?.setValue(JSON.stringify(template.config, null, 2));
    value?.markAsDirty();
    this.applied = template.id;
  }
}
