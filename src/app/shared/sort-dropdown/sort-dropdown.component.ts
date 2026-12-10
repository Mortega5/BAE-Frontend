import { NgClass } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DropdownPanelComponent } from 'src/app/shared/dropdown-panel/dropdown-panel.component';

import { IconComponent } from 'src/app/shared/icon/icon.component';
export interface SortOption {
  value: string;
  /** i18n key. */
  label: string;
}

/** "Sort by: <the chosen order> ▾", a link-style trigger that opens a menu with the orders to choose from. For the
 * results of a list (catalogs, search); the page decides what each value asks the server for. */
@Component({
    selector: 'app-sort-dropdown',
    imports: [IconComponent, NgClass, TranslatePipe, DropdownPanelComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sort-dropdown.component.html'
})
export class SortDropdownComponent {
  @Input({ required: true }) options: SortOption[] = [];
  /** The `value` of the chosen option. */
  @Input() value?: string;
  /** i18n key of the text before the chosen option. */
  @Input() label = 'CATALOGS._sort_by';
  @Output() valueChange = new EventEmitter<string>();

  open = false;
  protected readonly chevron = 'chevron-down';

  get selectedLabel(): string {
    return this.options.find(option => option.value === this.value)?.label ?? '';
  }

  toggle(event: Event): void {
    event.stopPropagation();
    this.open = !this.open;
  }

  select(option: SortOption, event: Event): void {
    event.stopPropagation();
    this.open = false;
    if (option.value === this.value) return;
    this.value = option.value;
    this.valueChange.emit(option.value);
  }

  /** A click anywhere else closes the menu. */
  @HostListener('document:click')
  close(): void {
    this.open = false;
  }
}
