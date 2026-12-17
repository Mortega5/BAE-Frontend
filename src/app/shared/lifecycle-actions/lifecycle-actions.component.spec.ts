import { Component, ChangeDetectionStrategy } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideTranslateService } from '@ngx-translate/core';
import { LifecycleActionsComponent } from './lifecycle-actions.component';

@Component({
    imports: [LifecycleActionsComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `<app-lifecycle-actions textKey="UPDATE_RES_SPEC" itemId="1" editPath="/edit/1" [canPublish]="true" [canDelete]="true" [compact]="compact"></app-lifecycle-actions>`
})
class HostComponent {
  compact = false;
}

describe('LifecycleActionsComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideTranslateService(), provideRouter([])], imports: [HostComponent] });
    fixture = TestBed.createComponent(HostComponent);
  });

  const render = (compact: boolean) => {
    fixture.componentInstance.compact = compact;
    fixture.detectChanges();
  };
  const byCy = (cy: string) => fixture.debugElement.query(By.css(`[data-cy="${cy}"]`));
  const openMenu = () => {
    byCy('actionsMenu').nativeElement.click();
    fixture.detectChanges();
  };

  it('has the publish button beside the menu, and not inside it', () => {
    render(false);
    expect(byCy('publishAction')).not.toBeNull();
    openMenu();
    expect(byCy('publishMenuAction')).toBeNull();
    expect(byCy('editAction')).not.toBeNull();
    expect(byCy('deleteAction')).not.toBeNull();
  });

  it('compact is only the menu, with publish inside it', () => {
    render(true);
    expect(byCy('publishAction')).toBeNull();
    openMenu();
    expect(byCy('publishMenuAction')).not.toBeNull();
    expect(byCy('editAction')).not.toBeNull();
    expect(byCy('deleteAction')).not.toBeNull();
  });

  it('compact menu is fixed to the window and closes when the page scrolls', () => {
    render(true);
    openMenu();
    expect(fixture.debugElement.query(By.css('app-dropdown-panel')).nativeElement.classList).toContain('fixed');
    document.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(byCy('editAction')).toBeNull();
  });
});
