import { OverlayContainer } from '@angular/cdk/overlay';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TooltipDirective } from './tooltip.directive';

@Component({
  standalone: true,
  imports: [TooltipDirective],
  template: `<button type="button" [appTooltip]="text">Edit</button>`,
})
class HostComponent {
  text = 'Opens in a new tab';
}

describe('TooltipDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let container: HTMLElement;
  let button: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent] });
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    container = TestBed.inject(OverlayContainer).getContainerElement();
    button = fixture.debugElement.query(By.css('button')).nativeElement;
  });

  afterEach(() => fixture.destroy());

  const trigger = (type: string) => button.dispatchEvent(new Event(type));

  it('says what it is told on hover, and describes the element by it', () => {
    trigger('mouseenter');
    const tooltip = container.querySelector('[role="tooltip"]');
    expect(tooltip?.textContent).toContain('Opens in a new tab');
    expect(button.getAttribute('aria-describedby')).toBe(tooltip?.id ?? null);
  });

  it('shows on keyboard focus', () => {
    trigger('focusin');
    expect(container.querySelector('[role="tooltip"]')).not.toBeNull();
  });

  it('goes away when the pointer leaves, on a click and on Escape', () => {
    for (const leave of [() => trigger('mouseleave'), () => trigger('click'), () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))]) {
      trigger('mouseenter');
      expect(container.querySelector('[role="tooltip"]')).not.toBeNull();
      leave();
      expect(container.querySelector('[role="tooltip"]')).toBeNull();
      expect(button.hasAttribute('aria-describedby')).toBeFalse();
    }
  });

  it('shows nothing without text', () => {
    fixture.componentInstance.text = '';
    fixture.detectChanges();
    trigger('mouseenter');
    expect(container.querySelector('[role="tooltip"]')).toBeNull();
  });
});
