import { Component, ChangeDetectorRef, DestroyRef, EventEmitter, Input, Output, inject, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faMagnifyingGlass, faSpinnerThird, faXmark } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';

/** Shared search box: text input, a clear button shown while there's text, and a
 * submit button. The caller owns the `FormControl` and reacts to it — `search` fires
 * on submit (Enter or the magnifier), and clearing just resets the control, so the
 * caller's own `valueChanges` subscription decides what an emptied search means. */
@Component({
    selector: 'app-search-input',
    imports: [ReactiveFormsModule, FontAwesomeModule, TranslatePipe],
    templateUrl: './search-input.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './search-input.component.scss'
})
export class SearchInputComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private valueSub?: Subscription;

  /** The clear button shows while the control has text, and the caller can empty or fill it from outside this view,
   * so the view is checked again on every change of the control. */
  @Input({ required: true }) set control(control: FormControl) {
    this._control = control;
    this.valueSub?.unsubscribe();
    this.valueSub = control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cdr.markForCheck());
  }
  get control(): FormControl {
    return this._control;
  }
  private _control!: FormControl;
  @Input() placeholder = '';
  /** Swaps the magnifier for a spinner while a search is running. */
  @Input() loading = false;
  @Output() searched = new EventEmitter<void>();

  protected readonly faMagnifyingGlass = faMagnifyingGlass;
  protected readonly faSpinnerThird = faSpinnerThird;
  protected readonly faXmark = faXmark;

  /** Plain (submit) instead of (ngSubmit): that needs FormsModule's NgForm, and without it
   * the browser would do a native, page-reloading submit. */
  onSubmit(event: Event): void {
    event.preventDefault();
    this.searched.emit();
  }

  clear(): void {
    this.control.reset();
  }
}
