import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { DEFAULT_LIFECYCLE_TAB } from './lifecycle-tab-state';
import { TabDirective } from 'src/app/shared/tabs/tab.directive';
import { TabsComponent } from 'src/app/shared/tabs/tabs.component';

/** The Published / Draft / Deleted tabs that split a seller's list by lifecycle state, Published first. Whatever is projected
 * (the table) is shown under them. Pair it with LifecycleTabState, which holds the active tab and keeps it in the URL.
 * `dataCyPrefix` gives each tab a `data-cy` like `<prefix>DraftTab`, `<prefix>PublishedTab` and `<prefix>DeletedTab`. */
@Component({
    selector: 'app-lifecycle-tabs',
    imports: [TabsComponent, TabDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <app-tabs [activeTab]="activeTab" (activeTabChange)="activeTabChange.emit($event)" [fullWidth]="true">
      <ng-template appTab="OFFERINGS._launched" tabId="Launched" [dataCy]="dataCyPrefix + 'PublishedTab'"></ng-template>
      <ng-template appTab="OFFERINGS._active" tabId="Active" [dataCy]="dataCyPrefix + 'DraftTab'"></ng-template>
      <ng-template appTab="OFFERINGS._retired" tabId="Retired" [dataCy]="dataCyPrefix + 'DeletedTab'"></ng-template>
      <ng-content />
    </app-tabs>
  `
})
export class LifecycleTabsComponent {
  @Input() activeTab = DEFAULT_LIFECYCLE_TAB;
  @Output() activeTabChange = new EventEmitter<string>();
  @Input() dataCyPrefix = '';
}
