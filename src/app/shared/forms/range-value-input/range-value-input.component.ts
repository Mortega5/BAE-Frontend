
import { Component, forwardRef, Input, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';

export interface RangeValueEntry {
  from: number;
  to: number;
  unit: string;
}

@Component({
    selector: 'app-range-value-input',
    imports: [FormsModule, TranslatePipe, ButtonComponent],
    templateUrl: './range-value-input.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => RangeValueInputComponent),
            multi: true,
        },
    ]
})
export class RangeValueInputComponent implements ControlValueAccessor {
  private readonly cdr = inject(ChangeDetectorRef);
  @Input() fromPlaceholder = '';
  @Input() toPlaceholder = '';
  @Input() unitPlaceholder = '';
  @Input() setLabel = '_set';
  @Input() isReadonly = false;

  current: RangeValueEntry | null = null;
  inputFrom: number | string = '';
  inputTo: number | string = '';
  inputUnit = '';

  private onChange = (_: RangeValueEntry | null) => {};
  private onTouched = () => {};

  get canSet(): boolean {
    return this.inputFrom !== '' && this.inputFrom != null && !isNaN(Number(this.inputFrom))
      && this.inputTo !== '' && this.inputTo != null && !isNaN(Number(this.inputTo))
      && this.inputUnit.trim() !== '';
  }

  writeValue(value: RangeValueEntry | null): void {
    this.current = value ?? null;
    // The forms API calls this from outside the view: OnPush does not notice it
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: RangeValueEntry | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isReadonly = isDisabled;
    this.cdr.markForCheck();
  }

  set(): void {
    if (!this.canSet) return;
    this.current = { from: Number(this.inputFrom), to: Number(this.inputTo), unit: this.inputUnit.trim() };
    this.inputFrom = '';
    this.inputTo = '';
    this.inputUnit = '';
    this.emit();
  }

  clear(): void {
    this.current = null;
    this.emit();
  }

  private emit(): void {
    this.onChange(this.current);
    this.onTouched();
  }
}
