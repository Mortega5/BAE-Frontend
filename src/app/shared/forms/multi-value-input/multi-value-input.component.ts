
import { Component, forwardRef, Input, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';

@Component({
    selector: 'app-multi-value-input',
    imports: [FormsModule, TranslateModule, ButtonComponent],
    templateUrl: './multi-value-input.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => MultiValueInputComponent),
            multi: true,
        },
    ]
})
export class MultiValueInputComponent implements ControlValueAccessor {
  @Input() placeholder: string = '';
  @Input() addLabel: string = '_add';
  @Input() maxLength: number = 524288;
  @Input() isReadonly: boolean = false;
  /** What the input accepts: text by default; a number or a date for values that have to be one. Values are kept as text either way. */
  @Input() inputType: 'text' | 'number' | 'date' = 'text';

  values: string[] = [];
  inputValue: string | number | null = '';

  private onChange = (_: string[]) => {};
  private onTouched = () => {};

  writeValue(value: string[]): void {
    this.values = Array.isArray(value) ? value : [];
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isReadonly = isDisabled;
  }

  /** What is typed, as text and trimmed. */
  get pending(): string {
    return String(this.inputValue ?? '').trim();
  }

  add(): void {
    const v = this.pending;
    if (!v) return;
    this.values = [...this.values, v];
    this.inputValue = '';
    this.emit();
  }

  remove(index: number): void {
    const updated = [...this.values];
    updated.splice(index, 1);
    this.values = updated;
    this.emit();
  }

  private emit(): void {
    this.onChange(this.values);
    this.onTouched();
  }
}
