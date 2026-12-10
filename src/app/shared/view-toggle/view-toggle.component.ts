import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from 'src/app/shared/icon/icon.component';
export type ViewMode = 'grid' | 'list';

/** Grid / list switch for result listings. Two-way bindable: `[(mode)]="viewMode"`. */
@Component({
    selector: 'app-view-toggle',
    imports: [IconComponent, TranslatePipe],
    templateUrl: './view-toggle.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './view-toggle.component.scss'
})
export class ViewToggleComponent {
  @Input() mode: ViewMode = 'grid';
  @Output() modeChange = new EventEmitter<ViewMode>();

  protected readonly options = [
    { value: 'grid' as ViewMode, icon: 'layout-grid' as const, label: 'DASHBOARD._grid_view' },
    { value: 'list' as ViewMode, icon: 'list' as const, label: 'DASHBOARD._list_view' },
  ];

  select(mode: ViewMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.modeChange.emit(mode);
  }
}
