import { Component, EventEmitter, HostBinding, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { NgClass } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
@Component({
    selector: 'app-status-field',
    templateUrl: './status-field.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ActivateDirective, NgClass, TranslatePipe]
})
export class StatusFieldComponent {
  @Input() label = '';
  @Input() value = '';
  @Input() activeClass = '';
  @Input() isActive = false;
  @Input() isLast = false;
  @Input() dataCy?: string;
  @Output() selected = new EventEmitter<string>();

  @HostBinding('class')
  get hostClasses(): string {
    const base = 'cursor-pointer flex items-center';
    const connector = this.isLast
      ? ''
      : 'w-fit md:w-full after:w-full after:h-1 after:border-b after:border-content-secondary after:border-1 after:mx-2 md:after:mx-6 xl:after:mx-10';
    const color = this.isActive ? this.activeClass : '';
    return [base, connector, color].filter(Boolean).join(' ');
  }
}
