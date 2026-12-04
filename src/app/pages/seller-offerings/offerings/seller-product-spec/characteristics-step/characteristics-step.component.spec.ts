import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideTranslateService } from '@ngx-translate/core';
import { CharacteristicsEditorComponent } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { CharacteristicsStepComponent } from './characteristics-step.component';

describe('CharacteristicsStepComponent', () => {
  let fixture: ComponentFixture<CharacteristicsStepComponent>;
  let component: CharacteristicsStepComponent;
  const editors = () => fixture.debugElement.queryAll(el => el.name === 'app-characteristics-editor').map(el => el.componentInstance as CharacteristicsEditorComponent);

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NoopAnimationsModule, CharacteristicsStepComponent],
    providers: [provideTranslateService()]
});
    fixture = TestBed.createComponent(CharacteristicsStepComponent);
    component = fixture.componentInstance;
  });

  it('edits the metadata in one table, with the role and the names of the other list', () => {
    fixture.componentRef.setInput('role', 'metadata');
    fixture.componentRef.setInput('otherNames', ['Seats']);
    fixture.componentRef.setInput('dataspace', true);
    fixture.detectChanges();

    expect(editors().length).toBe(1);
    expect(editors()[0].role).toBe('metadata');
    expect(editors()[0].otherNames).toEqual(['Seats']);
    expect(fixture.nativeElement.querySelector('[data-cy="specMetadata"]')).toBeTruthy();
  });

  it('edits the options with the data space configuration in a table of its own, when the form has it', () => {
    fixture.componentRef.setInput('role', 'options');
    fixture.componentRef.setInput('dataspace', true);
    fixture.componentRef.setInput('dataspaceOtherNames', ['Seats']);
    fixture.detectChanges();

    expect(editors().length).toBe(2);
    expect(editors()[0].role).toBe('options');
    expect(editors()[1].role).toBeUndefined();
    expect(editors()[1].otherNames).toEqual(['Seats']);
    expect(editors()[1].supportedTypes).toEqual(['credentialsConfiguration', 'authorizationPolicy'] as any);

    fixture.componentRef.setInput('dataspace', false);
    fixture.detectChanges();
    expect(editors().length).toBe(1);
  });

  it('says what each table changes', () => {
    fixture.componentRef.setInput('role', 'options');
    fixture.componentRef.setInput('dataspace', true);
    fixture.detectChanges();
    const items: any[] = [{ name: 'Seats' }];
    const changed: any[] = [];
    component.itemsChange.subscribe(value => changed.push(['items', value]));
    component.dataspaceChange.subscribe(value => changed.push(['dataspace', value]));

    editors()[0].characteristicsChange.emit(items);
    editors()[1].characteristicsChange.emit([]);

    expect(changed).toEqual([['items', items], ['dataspace', []]]);
  });

  it('has no switches in the product of a dataset or an API', () => {
    fixture.componentRef.setInput('role', 'options');
    expect(component.supportedTypes).toContain('boolean');
    fixture.componentRef.setInput('kindMode', true);
    expect(component.supportedTypes).not.toContain('boolean');
  });
});
