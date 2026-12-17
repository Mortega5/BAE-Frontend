import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';

import { UnsavedChangesModalComponent } from './unsaved-changes-modal.component';

describe('UnsavedChangesModalComponent', () => {
    let component: UnsavedChangesModalComponent;
    let fixture: ComponentFixture<UnsavedChangesModalComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [UnsavedChangesModalComponent],
            providers: [provideTranslateService()]
        }).compileComponents();

        fixture = TestBed.createComponent(UnsavedChangesModalComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should show itself while waiting for an answer', () => {
        component.confirm(() => { });
        expect(component.visible).toBe(true);
    });

    it('should let the navigation go on when the changes are discarded', async () => {
        const saveDraft = vi.fn().mockName('saveDraft');
        const answer = component.confirm(saveDraft);

        component.onResolved(false);

        expect(await answer).toBe(true);
        expect(saveDraft).not.toHaveBeenCalled();
        expect(component.visible).toBe(false);
    });

    it('should cancel the navigation and save a draft when asked to', async () => {
        const saveDraft = vi.fn().mockName('saveDraft');
        const answer = component.confirm(saveDraft);

        component.onResolved(true);

        expect(await answer).toBe(false);
        expect(saveDraft).toHaveBeenCalled();
    });

    it('should cancel the navigation when the seller keeps editing', async () => {
        const saveDraft = vi.fn().mockName('saveDraft');
        const answer = component.confirm(saveDraft);

        component.onClosed();

        expect(await answer).toBe(false);
        expect(saveDraft).not.toHaveBeenCalled();
    });
});
