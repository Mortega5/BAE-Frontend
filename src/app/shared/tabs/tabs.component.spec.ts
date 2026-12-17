import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';

import { TabDirective } from './tab.directive';
import { TabsComponent } from './tabs.component';

@Component({
    imports: [TabsComponent, TabDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <app-tabs [(activeTab)]="active" [variant]="variant()">
      <ng-template appTab="First" tabId="first" dataCy="firstTab"><p class="body">first body</p></ng-template>
      <ng-template appTab="Second" tabId="second" [tabHidden]="hideSecond()"><p class="body">second body</p></ng-template>
      <ng-template appTab="Third" tabId="third" [tabCount]="thirdCount()"></ng-template>
      <p class="shared">shared body</p>
    </app-tabs>
  `
})
class HostComponent {
  active = signal<string | undefined>(undefined);
  hideSecond = signal(false);
  variant = signal<'pill' | 'underline'>('pill');
  thirdCount = signal<number | null | undefined>(7);
}

@Component({
    imports: [TabsComponent, TabDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <app-tabs continuityKey="spec-group" activeTab="b">
      <ng-template appTab="A" tabId="a"></ng-template>
      <ng-template appTab="B" tabId="b"></ng-template>
    </app-tabs>
  `
})
class GroupHostComponent {}

describe('TabsComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
    providers: [provideTranslateService()]
}).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  const tabButtons = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]'));
  const body = (): string | undefined => fixture.nativeElement.querySelector('.body')?.textContent;

  it('defaults to the first visible tab', () => {
    expect(tabButtons().length).toBe(3);
    expect(tabButtons()[0].getAttribute('aria-selected')).toBe('true');
    expect(body()).toBe('first body');
  });

  it('switches tab on click and emits the new id', () => {
    tabButtons()[1].click();
    fixture.detectChanges();

    expect(host.active()).toBe('second');
    expect(body()).toBe('second body');
  });

  it('renders the projected body for every tab, even one without its own body', () => {
    tabButtons()[2].click();
    fixture.detectChanges();

    expect(body()).toBeUndefined();
    expect(fixture.nativeElement.querySelector('.shared')?.textContent).toBe('shared body');
  });

  it('hides tabs marked as hidden and falls back when the active one is hidden', () => {
    host.active.set('second');
    fixture.detectChanges();
    host.hideSecond.set(true);
    fixture.detectChanges();

    expect(tabButtons().length).toBe(2);
    expect(body()).toBe('first body');
  });

  it('sets data-cy on the tab button', () => {
    expect(tabButtons()[0].getAttribute('data-cy')).toBe('firstTab');
  });

  it('uses the pill style by default', () => {
    expect(fixture.nativeElement.querySelector('.tabs-track')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.tabs-indicator--pill')).not.toBeNull();
  });

  it('can go back to the underline style', () => {
    host.variant.set('underline');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.tabs-track')).toBeNull();
    expect(fixture.nativeElement.querySelector('.tabs-indicator--pill')).toBeNull();
    expect(fixture.nativeElement.querySelector('.tabs-indicator')?.classList).toContain('h-0.5');
  });

  it('shows a count badge on the tabs that have one, including a zero', () => {
    expect(tabButtons()[2].textContent).toContain('7');
    expect(tabButtons()[0].textContent?.trim()).toBe('First');

    host.thirdCount.set(0);
    fixture.detectChanges();
    expect(tabButtons()[2].textContent).toContain('0');

    host.thirdCount.set(undefined);
    fixture.detectChanges();
    expect(tabButtons()[2].textContent?.trim()).toBe('Third');
  });

  it('continues the indicator of the strip of its group that was destroyed a moment ago, so it slides instead of appearing in place', () => {
    const first = TestBed.createComponent(GroupHostComponent);
    first.detectChanges();
    // a strip with nothing before it draws its indicator in place and turns the transition on a frame later
    expect(first.nativeElement.querySelector('.tabs-indicator').classList).not.toContain('is-placed');
    first.destroy();

    const second = TestBed.createComponent(GroupHostComponent);
    second.detectChanges();
    expect(second.nativeElement.querySelector('.tabs-indicator').classList).toContain('is-placed');
  });
});
