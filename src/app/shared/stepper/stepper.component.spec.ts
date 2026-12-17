import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideTranslateService } from '@ngx-translate/core';

import { StepperStepDirective } from './stepper-step.directive';
import { StepperComponent } from './stepper.component';

@Component({
    standalone: true,
    imports: [StepperComponent, StepperStepDirective],
    template: `
    <app-stepper [canAdvance]="true" [startAt]="startAt" [beforeNext]="beforeNext">
      <ng-template stepperStep="One" stepId="one"><p class="body">one</p></ng-template>
      <ng-template stepperStep="Two" stepId="two"><p class="body">two</p></ng-template>
      <ng-template stepperStep="Three" stepId="three"><p class="body">three</p></ng-template>
    </app-stepper>
  `,
})
class HostComponent {
    startAt = 0;
    beforeNext?: (stepId: string | undefined) => boolean | Promise<boolean>;
}

describe('StepperComponent', () => {
    let fixture: ComponentFixture<HostComponent>;
    let host: HostComponent;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [HostComponent], providers: [provideTranslateService()],
        }).compileComponents();

        fixture = TestBed.createComponent(HostComponent);
        host = fixture.componentInstance;
    });

    const stepper = () => fixture.debugElement.query(By.directive(StepperComponent)).componentInstance as StepperComponent;

    it('advances freely without a beforeNext hook', async () => {
        fixture.detectChanges();

        await stepper().goNext();

        expect(stepper().currentStep).toBe(1);
    });

    it('opens on the startAt step with the earlier ones visited', () => {
        host.startAt = 2;
        fixture.detectChanges();

        expect(stepper().currentStep).toBe(2);
        expect(stepper().canNavigate(0)).toBe(true);
    });

    it('stays on the step when beforeNext refuses, and advances when it accepts', async () => {
        const results = [false, true];
        host.beforeNext = vi.fn().mockName('beforeNext').mockImplementation(() => Promise.resolve(results.shift()!));
        fixture.detectChanges();

        await stepper().goNext();
        expect(stepper().currentStep).toBe(0);

        await stepper().goNext();
        expect(stepper().currentStep).toBe(1);
        expect(host.beforeNext).toHaveBeenCalledWith('one');
    });

    it('asks beforeNext at each step that a click forward goes through, and moves when all accept', async () => {
        host.beforeNext = vi.fn().mockName('beforeNext').mockReturnValue(true);
        fixture.detectChanges();
        stepper().highestStep = 2;

        stepper().handleStepClick(2);
        await new Promise(resolve => setTimeout(resolve));
        expect(host.beforeNext).toHaveBeenCalledTimes(2);
        expect(stepper().currentStep).toBe(2);
    });

    it('stops at the step that refuses when a click forward goes through several', async () => {
        host.beforeNext = vi.fn().mockName('beforeNext').mockImplementation((id: string) => Promise.resolve(id !== 'two'));
        fixture.detectChanges();
        stepper().highestStep = 2;

        stepper().handleStepClick(2);
        await new Promise(resolve => setTimeout(resolve));
        expect(stepper().currentStep).toBe(1);
    });
});
