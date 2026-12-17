import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideTranslateService } from '@ngx-translate/core';
import { NewTabLinkDirective } from './new-tab-link.directive';

@Component({
    imports: [NewTabLinkDirective],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `<button type="button" [appNewTabLink]="path()">Edit</button>`
})
class HostComponent {
    path = signal<string | string[]>('/dashboard/offerings/offers/urn:1');
}

describe('NewTabLinkDirective', () => {
    let fixture: ComponentFixture<HostComponent>;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideTranslateService(), provideRouter([])], imports: [HostComponent] });
        fixture = TestBed.createComponent(HostComponent);
        fixture.detectChanges();
    });

    it('opens the route in a new tab without handing it the opener', () => {
        const open = vi.spyOn(window, 'open').mockReturnValue(undefined as never);
        fixture.debugElement.query(By.css('button')).nativeElement.click();
        expect(open).toHaveBeenCalledWith(expect.stringMatching('/dashboard/offerings/offers/urn:1$'), '_blank', 'noopener');
    });

    it('takes the segments of the route too', () => {
        fixture.componentInstance.path.set(['/dashboard', 'offerings']);
        fixture.detectChanges();
        const open = vi.spyOn(window, 'open').mockReturnValue(undefined as never);
        fixture.debugElement.query(By.css('button')).nativeElement.click();
        expect(open).toHaveBeenCalledWith(expect.stringMatching('/dashboard/offerings$'), '_blank', 'noopener');
    });
});
