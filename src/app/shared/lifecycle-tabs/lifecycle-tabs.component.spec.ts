import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { LifecycleTabsComponent } from './lifecycle-tabs.component';

@Component({
    imports: [LifecycleTabsComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `<app-lifecycle-tabs dataCyPrefix="thing" [activeTab]="active" (activeTabChange)="active = $event"><p class="body">table</p></app-lifecycle-tabs>`
})
class HostComponent {
  active = 'Launched';
}

describe('LifecycleTabsComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent],
    providers: [provideTranslateService()]
}).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  const tabs = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]'));

  it('shows the published, draft and deleted tabs, in that order, with the active one selected', () => {
    expect(tabs().map(tab => tab.getAttribute('data-cy'))).toEqual(['thingPublishedTab', 'thingDraftTab', 'thingDeletedTab']);
    expect(tabs().map(tab => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
  });

  it('emits the id of the lifecycle state that is pressed', () => {
    tabs()[2].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.active).toBe('Retired');

    tabs()[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.active).toBe('Active');
  });

  it('shows what is projected under the tabs', () => {
    expect(fixture.nativeElement.querySelector('.body')?.textContent).toBe('table');
  });
});
