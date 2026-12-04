import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

/** The "+3 more" / "Show less" link at the end of a list that is cut after its first items (see ExpandableList). Shows nothing
 * for a list that has no hidden items and is not open. */
@Component({
    selector: 'app-show-more',
    imports: [TranslateModule],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    @if (expanded) {
      <button type="button" class="text-xs font-medium text-primary-100 hover:underline dark:text-primary-50"
        (click)="toggled.emit()">{{ 'SHOW_MORE._less' | translate }}</button>
    } @else if (hidden > 0) {
      <button type="button" class="text-xs font-medium text-primary-100 hover:underline dark:text-primary-50"
        (click)="toggled.emit()">{{ 'SHOW_MORE._more' | translate: { count: hidden } }}</button>
    }
  `
})
export class ShowMoreComponent {
  /** How many items are hidden. */
  @Input() hidden = 0;
  /** The list is showing all of its items. */
  @Input() expanded = false;
  @Output() toggled = new EventEmitter<void>();
}
