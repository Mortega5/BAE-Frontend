import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivateDirective } from './activate.directive';

@Component({
    imports: [ActivateDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <div class="card" appActivate (activated)="activations = activations + 1">
      <button type="button" class="inside">Inside</button>
    </div>
  `,
})
class HostComponent {
    activations = 0;
}

describe('ActivateDirective', () => {
    let fixture: ComponentFixture<HostComponent>;
    let card: HTMLElement;
    let inside: HTMLElement;

    const press = (target: HTMLElement, key: string) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event;
    };

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [HostComponent] });
        fixture = TestBed.createComponent(HostComponent);
        fixture.detectChanges();
        card = fixture.nativeElement.querySelector('.card');
        inside = fixture.nativeElement.querySelector('.inside');
    });

    it('takes the focus and is a button for assistive technology', () => {
        expect(card.getAttribute('role')).toBe('button');
        expect(card.getAttribute('tabindex')).toBe('0');
    });

    it('is activated by a click, also one that comes from an element inside', () => {
        card.click();
        inside.click();

        expect(fixture.componentInstance.activations).toBe(2);
    });

    it('is activated by Enter and by Space', () => {
        press(card, 'Enter');
        press(card, ' ');

        expect(fixture.componentInstance.activations).toBe(2);
    });

    it('does not scroll the page on Space', () => {
        expect(press(card, ' ').defaultPrevented).toBe(true);
    });

    it('ignores the keys pressed on a control inside, which are for that control', () => {
        const enter = press(inside, 'Enter');
        const space = press(inside, ' ');

        expect(fixture.componentInstance.activations).toBe(0);
        expect(enter.defaultPrevented).toBe(false);
        expect(space.defaultPrevented).toBe(false);
    });

    it('ignores other keys', () => {
        press(card, 'a');

        expect(fixture.componentInstance.activations).toBe(0);
    });
});
