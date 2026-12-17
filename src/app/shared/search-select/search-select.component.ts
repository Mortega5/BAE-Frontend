import { ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, ViewChild, forwardRef, ChangeDetectionStrategy, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { SelectOption } from 'src/app/models/formFields/form-field.model';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
/** Single/multi-select with a text input that filters `options` by label and subtitle as the user types. Whatever is inside the element with
 * the attribute `searchSelectFooter` is shown at the foot of the dropdown (a toggle that changes the options, for example).
 * Selected values, in multi mode, are shown as removable chips above the input — same pattern
 * as `MultipleSelectComponent`, minus the always-open dropdown. */
@Component({
    selector: 'app-search-select',
    imports: [ActivateDirective, TranslatePipe],
    templateUrl: './search-select.component.html',
    styleUrl: './search-select.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => SearchSelectComponent),
            multi: true,
        },
    ]
})
export class SearchSelectComponent implements ControlValueAccessor, OnDestroy {
  private translate = inject(TranslateService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('inputRow') private inputRowRef?: ElementRef<HTMLElement>;

  /** A label can be a translation key (the template translates it); plain names come back as they are. */
  private labelOf(option?: SelectOption): string {
    return option?.label ? this.translate.instant(option.label) : '';
  }

  private subtitleOf(option?: SelectOption): string {
    return option?.subtitle ? this.translate.instant(option.subtitle) : '';
  }

  @Input() options: SelectOption[] = [];
  @Input() multiple = false;
  @Input() readonly = false;
  /** False turns it into a plain dropdown: the input cannot be typed in, so there is no search, and the selection cannot be cleared. */
  @Input() typeable = true;
  @Input() placeholder = '';
  @Input() id?: string;
  @Input() dataCy?: string;
  @Output() selectionChange = new EventEmitter<unknown>();

  /** Shows a "Create '<query>'" row when no option matches what the user typed. */
  @Input() allowCreate = false;
  /** The field-configured creation handler — resolves to the option to select, or rejects
   * with the error to surface via `createFailed`. */
  @Input() createHandler?: (query: string) => Promise<SelectOption>;
  @Output() createRequested = new EventEmitter<string>();
  @Output() createFailed = new EventEmitter<{ query: string; error: unknown }>();

  isCreating = false;

  /** Plain, forms-independent binding — for consumers that manage selection state directly
   * instead of via `formControlName`/`ngModel` (mirrors `app-paginated-table`'s `[selected]`). */
  @Input()
  set selected(value: unknown) {
    this.selectedValues = this.normalize(value);
  }

  isOpen = false;
  query = '';
  selectedValues: unknown[] = [];
  /** Computed from the input row's own bounding rect so the dropdown can render
   * `position: fixed` — anchored to the viewport instead of `absolute` within
   * `.search-select-root`, which otherwise gets clipped by any scrollable
   * ancestor (e.g. a modal's own overflow-y-auto content area). */
  dropdownPosition = { top: 0, left: 0, width: 0 };

  private isDisabled = false;
  private onChange: (value: unknown) => void = () => { };
  private onTouched: () => void = () => { };
  // A native scroll/resize listener: Angular does not know it ran
  private readonly repositionDropdown = () => {
    this.updateDropdownPosition();
    this.cdr.markForCheck();
  };

  get isReadonly(): boolean {
    return this.readonly || this.isDisabled;
  }

  get filteredOptions(): SelectOption[] {
    const q = this.query.trim().toLowerCase();
    if (!q) return this.options;
    // The search looks at the subtitle too: it is what tells apart options whose names are alike
    return this.options.filter(opt => this.labelOf(opt).toLowerCase().includes(q) || this.subtitleOf(opt).toLowerCase().includes(q));
  }

  get selectedOptions(): SelectOption[] {
    return this.options.filter(opt => this.selectedValues.some(v => this.matches(v, opt.value)));
  }

  get showCreateOption(): boolean {
    if (!this.allowCreate || this.isCreating) return false;
    const q = this.query.trim();
    if (!q) return false;
    return !this.options.some(opt => this.labelOf(opt).toLowerCase() === q.toLowerCase());
  }

  /** What the text input shows: the live search query while open, otherwise the single
   * selection's label (multi mode always shows the query — its selections are the chips). */
  get displayValue(): string {
    if ((this.isOpen && this.typeable) || this.multiple) return this.query;
    return this.labelOf(this.selectedOptions[0]);
  }

  /** The subtitle of the single selection, shown beside its label while the list is closed (what the options say, so the choice is not just a name). */
  get selectedSubtitle(): string {
    if (this.multiple || (this.isOpen && this.typeable)) return '';
    return this.selectedOptions[0]?.subtitle ?? '';
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.search-select-root')) {
      this.closeDropdown();
      this.query = '';
    }
  }

  onFocus(): void {
    if (this.isReadonly || !this.typeable) return;
    this.openDropdown();
    this.query = '';
  }

  /** Without search the input is only a button: a click opens or closes the list. */
  onInputClick(): void {
    if (this.typeable || this.isReadonly) return;
    if (this.isOpen) {
      this.closeDropdown();
    } else {
      this.openDropdown();
    }
  }

  onQueryChange(event: Event): void {
    this.query = (event.target as HTMLInputElement).value;
    this.openDropdown();
  }

  ngOnDestroy(): void {
    this.closeDropdown();
  }

  /** `position: fixed` (see the template) needs its coordinates recomputed whenever
   * the input moves relative to the viewport — window resize, or any ancestor
   * scrolling. `scroll` doesn't bubble, so this listens in the capture phase to
   * catch it from any scrollable ancestor, not just the window itself. */
  private openDropdown(): void {
    this.isOpen = true;
    this.updateDropdownPosition();
    document.addEventListener('scroll', this.repositionDropdown, true);
    window.addEventListener('resize', this.repositionDropdown);
  }

  private closeDropdown(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    document.removeEventListener('scroll', this.repositionDropdown, true);
    window.removeEventListener('resize', this.repositionDropdown);
  }

  private updateDropdownPosition(): void {
    const rect = this.inputRowRef?.nativeElement.getBoundingClientRect();
    if (!rect) return;
    this.dropdownPosition = { top: rect.bottom + 4, left: rect.left, width: rect.width };
    // This runs from a scroll or resize listener, which does not mark anything as changed: under a parent that is OnPush the menu would be
    // left where it was while its input moved
    this.cdr.markForCheck();
  }

  /** Matches by reference, falling back to `.id` — options re-fetched from the server are
   * new object instances that still represent the same selected entity. */
  private matches(a: unknown, b: unknown): boolean {
    const idOf = (v: unknown) => (v as { id?: unknown } | null | undefined)?.id;
    return a === b || (idOf(a) != null && idOf(a) === idOf(b));
  }

  isSelected(option: SelectOption): boolean {
    return this.selectedValues.some(v => this.matches(v, option.value));
  }

  selectOption(option: SelectOption): void {
    if (this.isReadonly) return;
    if (this.multiple) {
      this.selectedValues = this.isSelected(option)
        ? this.selectedValues.filter(v => !this.matches(v, option.value))
        : [...this.selectedValues, option.value];
      this.query = '';
    } else {
      this.selectedValues = [option.value];
      this.closeDropdown();
      this.query = '';
    }
    this.emitChange();
  }

  async requestCreate(): Promise<void> {
    if (this.isReadonly || !this.allowCreate || this.isCreating) return;
    const query = this.query.trim();
    if (!query) return;

    this.createRequested.emit(query);
    if (!this.createHandler) return;

    this.isCreating = true;
    try {
      const created = await this.createHandler(query);
      this.options = [...this.options, created];
      this.selectOption(created);
    } catch (error) {
      this.openDropdown();
      this.createFailed.emit({ query, error });
    } finally {
      this.isCreating = false;
      this.cdr.markForCheck();
    }
  }

  removeItem(option: SelectOption, event: MouseEvent): void {
    event.stopPropagation();
    if (this.isReadonly) return;
    this.selectedValues = this.selectedValues.filter(v => !this.matches(v, option.value));
    this.emitChange();
  }

  clearSelection(event: MouseEvent): void {
    event.stopPropagation();
    if (this.isReadonly) return;
    this.selectedValues = [];
    this.query = '';
    this.emitChange();
  }

  private emitChange(): void {
    const value = this.multiple ? this.selectedValues : (this.selectedValues[0] ?? null);
    this.onChange(value);
    this.onTouched();
    this.selectionChange.emit(value);
  }

  writeValue(value: unknown): void {
    this.selectedValues = this.normalize(value);
    // The forms API writes from outside the view
    this.cdr.markForCheck();
  }

  private normalize(value: unknown): unknown[] {
    return this.multiple
      ? (Array.isArray(value) ? value : [])
      : (value != null ? [value] : []);
  }

  registerOnChange(fn: (value: unknown) => void): void {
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
