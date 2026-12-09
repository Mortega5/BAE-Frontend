
import { Component, forwardRef, Input, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';

export interface UnitValueEntry {
  value: number;
  unit: string;
}

@Component({
    selector: 'app-unit-value-input',
    imports: [FormsModule, TranslatePipe, ButtonComponent],
    templateUrl: './unit-value-input.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UnitValueInputComponent),
            multi: true,
        },
    ]
})
export class UnitValueInputComponent implements ControlValueAccessor {
  private readonly cdr = inject(ChangeDetectorRef);
  @Input() addLabel = '_add';
  @Input() valuePlaceholder = '';
  @Input() unitPlaceholder = '';
  @Input() isReadonly = false;

  entries: UnitValueEntry[] = [];
  inputValue: number | string = '';
  inputUnit = '';

  private onChange = (_: UnitValueEntry[]) => {};
  private onTouched = () => {};

  get canAdd(): boolean {
    return this.inputValue !== '' && this.inputValue != null && !isNaN(Number(this.inputValue)) && this.inputUnit.trim() !== '';
  }

  writeValue(value: UnitValueEntry[]): void {
    this.entries = Array.isArray(value) ? value : [];
    // The forms API calls this from outside the view: OnPush does not notice it
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: UnitValueEntry[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isReadonly = isDisabled;
    this.cdr.markForCheck();
  }

  add(): void {
    if (!this.canAdd) return;
    this.entries = [...this.entries, { value: Number(this.inputValue), unit: this.inputUnit.trim() }];
    this.inputValue = '';
    this.inputUnit = '';
    this.emit();
  }

  remove(index: number): void {
    const updated = [...this.entries];
    updated.splice(index, 1);
    this.entries = updated;
    this.emit();
  }

  private emit(): void {
    this.onChange(this.entries);
    this.onTouched();
  }
}
