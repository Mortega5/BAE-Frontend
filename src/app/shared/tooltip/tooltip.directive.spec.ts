import { OverlayContainer } from '@angular/cdk/overlay';
import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TooltipDirective } from './tooltip.directive';

@Component({
    imports: [TooltipDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `<button type="button" [appTooltip]="text()">Edit</button>`
})
class HostComponent {
    text = signal('Opens in a new tab');
}

@Component({
    imports: [TooltipDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `<button type="button" [appTooltip]="text" appTooltipHeading="Help">?</button>`
})
class CardHostComponent {
    text = 'Intro line\n- First entry\n- Second entry, which is long enough to take more than one line when the card is narrow\nClosing line';
}

describe('TooltipDirective, as a card with a heading', () => {
    let fixture: ComponentFixture<CardHostComponent>;
    let body: HTMLElement;

    beforeEach(() => {
        fixture = TestBed.configureTestingModule({ imports: [CardHostComponent] }).createComponent(CardHostComponent);
        fixture.detectChanges();
        const container = TestBed.inject(OverlayContainer).getContainerElement();
        fixture.debugElement.query(By.css('button')).nativeElement.dispatchEvent(new Event('mouseenter'));
        body = container.querySelector('.app-tooltip__body') as HTMLElement;
    });

    afterEach(() => fixture.destroy());

    it('draws each line of its text on its own', () => {
        expect(Array.from(body.children).map((line) => line.textContent?.trim())).toEqual([
            'Intro line',
            'First entry',
            'Second entry, which is long enough to take more than one line when the card is narrow',
            'Closing line',
        ]);
    });

    it('draws the lines that start with "- " as entries of a list, with a round bullet and without the "- ", and the others as plain lines', () => {
        const items = body.querySelectorAll('.app-tooltip__item');

        expect(items.length).toBe(2);
        expect(body.textContent).not.toContain('- ');
        for (const item of Array.from(items)) {
            const bullet = item.querySelector('.app-tooltip__bullet') as HTMLElement;
            expect(bullet).not.toBeNull();
            expect(bullet.getAttribute('aria-hidden')).toBe('true');
            expect(getComputedStyle(bullet).borderRadius).toBe('9999px');
        }
        expect(body.children[0].classList.contains('app-tooltip__item')).toBe(false);
        expect(body.children[3].classList.contains('app-tooltip__item')).toBe(false);
    });

    it('keeps the text of an entry in a column of its own, beside the bullet, so that a long entry does not run under it', () => {
        const item = body.querySelectorAll('.app-tooltip__item')[1] as HTMLElement;

        expect(getComputedStyle(item).display).toBe('flex');
        expect(getComputedStyle(item.querySelector('.app-tooltip__bullet')!).flexShrink).toBe('0');
    });
});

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
            expect(button.hasAttribute('aria-describedby')).toBe(false);
        }
    });

    it('shows nothing without text', () => {
        fixture.componentInstance.text.set('');
        fixture.detectChanges();
        trigger('mouseenter');
        expect(container.querySelector('[role="tooltip"]')).toBeNull();
    });
});
