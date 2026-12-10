
import { Component, ChangeDetectorRef, EventEmitter, HostListener, Input, Output, forwardRef, inject, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
export interface MultipleSelectOption {
  value: unknown;
  label: string;
}

@Component({
    selector: 'multiple-select',
    imports: [ActivateDirective, TranslatePipe],
    templateUrl: './multiple-select.component.html',
    styleUrl: './multiple-select.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => MultipleSelectComponent),
            multi: true,
        },
    ]
})
export class MultipleSelectComponent implements ControlValueAccessor {
  @Input() options: (MultipleSelectOption | string)[] = [];
  @Input() id?: string;
  @Input() dataCy?: string;
  @Input() readonly = false;
  /** i18n key shown (with a "+") once no chip is selected yet. Defaults to a
   * generic "Add..." wording so it reads fine both for filters ("add a filter")
   * and regular multi-select form fields. */
  @Input() placeholder = 'FORMS.MULTIPLE_SELECT._add_items';
  @Output() selectedItemsChange = new EventEmitter<unknown[]>();

  private readonly cdr = inject(ChangeDetectorRef);
  isOpen = false;
  selectedValues: unknown[] = [];
  private isDisabled = false;
  private onChange: (value: unknown[]) => void = () => { };
  private onTouched: () => void = () => { };

  get isReadonly(): boolean {
    return this.readonly || this.isDisabled;
  }

  get normalizedOptions(): MultipleSelectOption[] {
    return this.options.map(opt => typeof opt === 'string' ? { value: opt, label: opt } : opt);
  }

  get selectedLabels(): MultipleSelectOption[] {
    return this.normalizedOptions.filter(opt => this.selectedValues.includes(opt.value));
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.relative')) {
      this.isOpen = false;
    }
  }

  toggleDropdown(): void {
    if (this.isReadonly) return;
    this.isOpen = !this.isOpen;
  }

  isSelected(option: MultipleSelectOption): boolean {
    return this.selectedValues.includes(option.value);
  }

  toggleSelection(option: MultipleSelectOption): void {
    if (this.isReadonly) return;
    this.selectedValues = this.isSelected(option)
      ? this.selectedValues.filter(v => v !== option.value)
      : [...this.selectedValues, option.value];
    this.emitChange();
  }

  removeItem(option: MultipleSelectOption, event: MouseEvent): void {
    event.stopPropagation();
    if (this.isReadonly) return;
    this.selectedValues = this.selectedValues.filter(v => v !== option.value);
    this.emitChange();
  }

  private emitChange(): void {
    this.onChange(this.selectedValues);
    this.onTouched();
    this.selectedItemsChange.emit(this.selectedValues);
  }

  writeValue(value: unknown[] | null): void {
    this.selectedValues = Array.isArray(value) ? value : [];
    // The forms API writes from outside the view: OnPush does not notice it
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: unknown[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled = isDisabled;
    this.cdr.markForCheck();
  }
}
