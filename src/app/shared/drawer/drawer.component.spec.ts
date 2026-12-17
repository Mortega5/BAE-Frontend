import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DrawerComponent } from './drawer.component';

@Component({
    imports: [DrawerComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `<div id="track" style="transform: translateX(0)"><app-drawer [isOpen]="open()" (closed)="closes.update(n => n + 1)"><p id="content">hello</p></app-drawer></div>`
})
class HostComponent {
    open = signal(false);
    closes = signal(0);
}

describe('DrawerComponent', () => {
    beforeEach(() => {
        vi.useFakeTimers({ advanceTimeDelta: 1, shouldAdvanceTime: true });
    });
    afterEach(() => {
        vi.useRealTimers();
    });
    let fixture: ComponentFixture<HostComponent>;
    const panel = () => document.querySelector('.app-drawer-panel') as HTMLElement | null;

    beforeEach(() => {
        fixture = TestBed.createComponent(HostComponent);
        fixture.detectChanges();
    });

    afterEach(() => fixture.destroy());

    function setOpen(open: boolean) {
        fixture.componentInstance.open.set(open);
        fixture.detectChanges();
    }

    it('renders nothing while closed', () => {
        expect(panel()).toBeNull();
        expect(fixture.nativeElement.querySelector('#content')).toBeNull();
    });

    it('mounts the panel in the overlay container, outside the declaring element, and slides it in', async () => {
        setOpen(true);
        expect(panel()).not.toBeNull();
        expect(fixture.nativeElement.querySelector('.app-drawer-panel')).toBeNull();
        expect(panel()!.closest('.cdk-overlay-container')).not.toBeNull();
        expect(panel()!.textContent).toContain('hello');

        await vi.advanceTimersByTimeAsync(50);
        fixture.detectChanges();
        expect(panel()!.classList).toContain('translate-x-0');
        await vi.runAllTimersAsync();
    });

    it('slides out and removes the panel after the transition', async () => {
        setOpen(true);
        await vi.advanceTimersByTimeAsync(50);
        setOpen(false);
        fixture.detectChanges();
        expect(panel()!.classList).toContain('translate-x-full');

        await vi.advanceTimersByTimeAsync(300);
        expect(panel()).toBeNull();
    });

    it('asks to close on backdrop click and on Escape', async () => {
        setOpen(true);
        await vi.advanceTimersByTimeAsync(50);
        (document.querySelector('.cdk-overlay-backdrop') as HTMLElement).click();
        expect(fixture.componentInstance.closes()).toBe(1);

        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(fixture.componentInstance.closes()).toBe(2);
        await vi.runAllTimersAsync();
    });

    it('removes the overlay when destroyed while open', async () => {
        setOpen(true);
        fixture.destroy();
        expect(panel()).toBeNull();
        await vi.runAllTimersAsync();
    });
});
