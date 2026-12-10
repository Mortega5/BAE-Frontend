import { OptionCardsComponent } from '../option-cards/option-cards.component';
import { CommonModule } from '@angular/common';
import { Component, Input, ChangeDetectionStrategy, ChangeDetectorRef, DoCheck, inject } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faEye, faEyeSlash } from '@fortawesome/pro-solid-svg-icons';
import { SegmentedToggleComponent, SegmentedToggleOption } from 'src/app/shared/segmented-toggle/segmented-toggle.component';
import { FieldErrorComponent } from 'src/app/shared/field-error/field-error.component';
import { HelpIconComponent } from 'src/app/shared/help-icon/help-icon.component';
import { AttachmentFormField, HelpTooltip, BubbleSelectFormField, CodeFormField, FormField, MultiValueStringFormField, OdrlPolicyFormField, OptionCardsFormField, PaginatedTableFormField, RangeValueFormField, SelectableFormField, SliderFormField, StatusPickerFormField, StatusPickerOption, TableFormField, UnitValueFormField } from 'src/app/models/formFields/form-field.model';
import { environment } from 'src/environments/environment';
import { AttachmentUploadComponent } from '../attachment-upload/attachment-upload.component';
import { MarkdownTextareaComponent } from '../markdown-textarea/markdown-textarea.component';
import { MultiValueInputComponent } from '../multi-value-input/multi-value-input.component';
import { PhoneNumberInputComponent } from '../phone-number-input/phone-number-input.component';
import { RangeValueInputComponent } from '../range-value-input/range-value-input.component';
import { UnitValueInputComponent } from '../unit-value-input/unit-value-input.component';
import { StatusFieldComponent } from '../../status-field/status-field.component';
import { TableInputComponent } from '../table-input/table-input.component';
import { PaginatedTableComponent } from '../paginated-table/paginated-table.component';
import { CodeEditorComponent } from '../code-editor/code-editor.component';
import { OdrlPolicyInputComponent } from '../odrl-policy-input/odrl-policy-input.component';
import { MultipleSelectComponent } from 'src/app/shared/multiple-select/multiple-select.component';
import { SearchSelectComponent } from 'src/app/shared/search-select/search-select.component';

/** Written out in full, not built as `col-span-${n}`: Tailwind only generates classes it finds
 * literally in the source, so an interpolated one that is never spelled elsewhere (e.g. col-span-4)
 * silently has no CSS and the field collapses to one column. */
const GRID_COLS_CLASSES: Record<number, string> = {
  1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4', 5: 'grid-cols-5', 6: 'grid-cols-6',
};
const COL_SPAN_CLASSES: Record<number, string> = {
  1: 'col-span-1', 2: 'col-span-2', 3: 'col-span-3', 4: 'col-span-4', 5: 'col-span-5', 6: 'col-span-6',
};

@Component({
    selector: 'app-dynamic-form',
    templateUrl: './dynamic-form.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CommonModule, ReactiveFormsModule, TranslatePipe, MarkdownTextareaComponent, StatusFieldComponent, OptionCardsComponent, MultiValueInputComponent, UnitValueInputComponent, RangeValueInputComponent, PhoneNumberInputComponent, TableInputComponent, PaginatedTableComponent, CodeEditorComponent, MultipleSelectComponent, SearchSelectComponent, AttachmentUploadComponent, OdrlPolicyInputComponent, FaIconComponent, HelpIconComponent, FieldErrorComponent, SegmentedToggleComponent]
})
export class DynamicFormComponent implements DoCheck {
  private cdr = inject(ChangeDetectorRef);
  private lastSignature = '';
  @Input() fields: FormField[] = [];
  @Input() formGroup!: FormGroup;
  @Input() columns = 1;

  readonly faEye = faEye;
  readonly faEyeSlash = faEyeSlash;
  /** The password fields shown in the clear right now (by name). It lasts as long as the form does: nothing is kept anywhere. */
  private readonly revealed = new Set<string>();

  /**
   * The form belongs to the parent, which patches it from code (some of them without emitting events), marks controls as touched and
   * judges errors with closures (`externalError`), none of which comes through an input. So the state the template draws is compared
   * on every pass of the parent and a check is scheduled when it moved.
   */
  ngDoCheck(): void {
    const signature = this.stateSignature();
    if (signature !== this.lastSignature) {
      this.lastSignature = signature;
      this.cdr.markForCheck();
    }
  }

  private stateSignature(): string {
    if (!this.formGroup) return '';
    return this.fields.map(field => {
      const control = this.formGroup.get(field.name);
      if (!control) return field.name;
      let value: string;
      try { value = JSON.stringify(control.value); } catch { value = String(control.value); }
      return [field.name, value, control.status, control.touched, control.dirty, field.readonly, field.externalError?.()].join('|');
    }).join(';');
  }

  /** A password field gets the eye, unless the field says no. */
  canReveal(field: FormField): boolean {
    return field.type === 'string' && field.inputType === 'password' && field.revealToggle !== false;
  }

  /** The help of a field as an object, whichever way it was written; null when it has none. */
  /** Whether the control draws the error of its field itself (the foot of its editor) instead of leaving it under the field. */
  drawsOwnError(field: FormField): boolean {
    return field.type === 'odrlPolicy' || field.type === 'code';
  }

  helpOf(field: FormField): HelpTooltip | null {
    return typeof field.help === 'string' ? { text: field.help } : field.help ?? null;
  }

  isRevealed(field: FormField): boolean {
    return this.revealed.has(field.name);
  }

  toggleReveal(field: FormField): void {
    if (!this.revealed.delete(field.name)) this.revealed.add(field.name);
  }

  /** The type of the input of a text field: a password shown in the clear is a plain text. */
  inputTypeOf(field: FormField): string {
    const type = (field as { inputType?: string }).inputType ?? 'text';
    return type === 'password' && this.isRevealed(field) ? 'text' : type;
  }

  gridColsClass(): string {
    return GRID_COLS_CLASSES[Math.min(Math.max(this.columns, 1), 6)];
  }

  colSpanClass(field: FormField): string {
    const span = field.colSpan ?? this.columns ?? 1;
    return COL_SPAN_CLASSES[Math.min(Math.max(span, 1), this.columns, 6)];
  }

  asSelectable(field: FormField): SelectableFormField {
    return field as SelectableFormField;
  }

  asOptionCards(field: FormField): OptionCardsFormField {
    return field as OptionCardsFormField;
  }

  asBubbleSelect(field: FormField): BubbleSelectFormField {
    return field as BubbleSelectFormField;
  }

  asStatusPicker(field: FormField): StatusPickerFormField {
    return field as StatusPickerFormField;
  }

  /** A statusPicker step is active if the form's current value matches its own
   * value OR any of its `matchValues` (e.g. the "Deleted" step also lights up
   * for the legacy 'Obsolete' value, even though it's not itself selectable). */
  statusPickerOptionActive(field: StatusPickerFormField, opt: StatusPickerOption): boolean {
    const value = this.formGroup.get(field.name)?.value;
    return (opt.matchValues ?? [opt.value]).includes(value);
  }

  /** The two segments of a yes/no switch that is drawn as the toggle of the portal (the same array every time, so that the toggle is not told it changed). */
  readonly yesNoOptions: SegmentedToggleOption[] = [{ value: 'yes', label: '_yes' }, { value: 'no', label: '_no' }];

  /** Whether a yes/no switch is drawn as the segmented toggle of the portal instead of the rounded one. */
  isSquared(field: FormField): boolean {
    return field.type === 'boolean' && field.squared === true;
  }

  asMultiValue(field: FormField): MultiValueStringFormField {
    return field as MultiValueStringFormField;
  }

  asUnitValue(field: FormField): UnitValueFormField {
    return field as UnitValueFormField;
  }

  asRangeValue(field: FormField): RangeValueFormField {
    return field as RangeValueFormField;
  }

  asSlider(field: FormField): SliderFormField {
    return field as SliderFormField;
  }

  asTableField(field: FormField): TableFormField {
    return field as TableFormField;
  }

  asPaginatedTableField(field: FormField): PaginatedTableFormField {
    return field as PaginatedTableFormField;
  }

  asCode(field: FormField): CodeFormField {
    return field as CodeFormField;
  }

  asAttachment(field: FormField): AttachmentFormField {
    return field as AttachmentFormField;
  }

  asOdrlPolicy(field: FormField): OdrlPolicyFormField {
    return field as OdrlPolicyFormField;
  }

  attachmentMaxFileSize(field: FormField): number {
    return this.asAttachment(field).maxFileSize ?? environment.MAX_FILE_SIZE;
  }

  /** i18n key for the inline error shown under a touched, invalid field — undefined to show nothing. */
  fieldError(field: FormField): string | undefined {
    const control = this.formGroup.get(field.name);
    // Like the validators' errors, a problem judged outside waits for the user to leave the control: nobody is told off while still typing
    const external = control?.touched ? field.externalError?.() : undefined;
    if (external) return external;
    if (control == null || control.untouched || control.valid) return undefined;
    if (control.errors?.['required']) return 'FORMS._required';
    const messages = field.errorMessages;
    if (messages) {
      const key = Object.keys(control.errors ?? {}).find(errorKey => messages[errorKey]);
      if (key) return messages[key];
    }
    return undefined;
  }
}
