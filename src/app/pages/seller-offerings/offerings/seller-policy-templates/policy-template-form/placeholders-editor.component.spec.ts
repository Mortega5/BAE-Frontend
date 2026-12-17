import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { PolicyPlaceholder } from 'src/app/models/policy-template.model';
import { PlaceholdersEditorComponent, placeholdersValidator } from './placeholders-editor.component';

describe('PlaceholdersEditorComponent', () => {
    let fixture: ComponentFixture<PlaceholdersEditorComponent>;
    let control: FormControl<PolicyPlaceholder[]>;

    const show = async (text: string, initial: PolicyPlaceholder[] = []) => {
        control = new FormControl<PolicyPlaceholder[]>(initial, { nonNullable: true });
        fixture = TestBed.createComponent(PlaceholdersEditorComponent);
        fixture.componentRef.setInput('control', control);
        fixture.componentRef.setInput('odrlText', text);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    };

    beforeEach(() => TestBed.configureTestingModule({ imports: [PlaceholdersEditorComponent],
        providers: [provideTranslateService()]
    }));

    it('makes a row and a definition for each token of the policy, each once', async () => {
        await show('{"a":"{{MAX}}","b":"{{WHO}}","c":"{{MAX}}"}');

        expect(control.value).toEqual([
            { key: 'MAX', name: 'MAX', type: 'string' },
            { key: 'WHO', name: 'WHO', type: 'string' },
        ]);
        expect(fixture.nativeElement.querySelectorAll('[data-cy^="placeholder-"]').length).toBe(2);
    });

    it('starts from what the template already had for a token', async () => {
        const had: PolicyPlaceholder = { key: 'MAX', name: 'Maximum', description: 'How many', type: 'number', options: ['1', '5'] };

        await show('{"a":"{{MAX}}"}', [had]);

        expect(control.value).toEqual([had]);
    });

    it('keeps what was written when the text changes, and drops the row whose token went', async () => {
        await show('{"a":"{{A}}","b":"{{B}}"}');
        const row = (fixture.componentInstance as any).rows[0].group;
        row.patchValue({ name: 'The first', type: 'number', options: ['1', ' 2 ', ''] });

        fixture.componentRef.setInput('odrlText', '{"a":"{{A}}"}');
        fixture.detectChanges();
        await fixture.whenStable();

        expect(control.value).toEqual([{ key: 'A', name: 'The first', type: 'number', options: ['1', '2'] }]);
        expect(control.dirty).toBe(true);
    });

    it('says a token that is not a valid key, and the control is then invalid', async () => {
        await show('{"a":"{{low}}"}');
        control.setValidators(placeholdersValidator(() => '{"a":"{{low}}"}'));
        control.updateValueAndValidity();
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('[data-cy="placeholderInvalid"]')).not.toBeNull();
        expect(control.errors).toEqual({ invalidKey: true });
    });

    it('says the options that are not valid for the type (from a template saved that way), and the control is then invalid', async () => {
        await show('{"a":"{{MAX}}"}', [{ key: 'MAX', name: 'Max', type: 'number', options: ['1', 'many'] }]);
        control.setValidators(placeholdersValidator(() => '{"a":"{{MAX}}"}'));
        (fixture.componentInstance as any).rows[0].group.patchValue({ name: 'Maximum' });
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('[data-cy="placeholderBadOptions"]')).not.toBeNull();
        expect((fixture.componentInstance as any).rows[0].badOptions).toEqual(['many']);
        expect(control.errors).toEqual({ badOption: true });
    });

    it('changes the input of the allowed values with the type, keeping those that are still valid and none for a yes/no', async () => {
        await show('{"a":"{{MAX}}"}');
        const row = (fixture.componentInstance as any).rows[0];
        const inputOf = () => row.optionsFields.find((field: any) => field.name === 'options');
        row.group.patchValue({ options: ['1', 'many', '3'] });

        expect(inputOf().inputType).toBe('text');

        row.group.patchValue({ type: 'number' });
        expect(inputOf().inputType).toBe('number');
        expect(row.group.get('options').value).toEqual(['1', '3']);

        row.group.patchValue({ type: 'xsd:date' });
        expect(inputOf().inputType).toBe('date');
        expect(row.group.get('options').value).toEqual([]);

        row.group.patchValue({ type: 'boolean' });
        expect(inputOf()).toBeUndefined();
        expect(control.value).toEqual([{ key: 'MAX', name: 'MAX', type: 'boolean' }]);
    });

    it('cannot be changed while what holds it is disabled, and can be again when it is enabled', async () => {
        await show('{"a":"{{A}}"}');
        const group = (fixture.componentInstance as any).rows[0].group;
        expect(group.enabled).toBe(true);

        control.disable();
        expect(group.disabled).toBe(true);

        control.enable();
        expect(group.enabled).toBe(true);
    });

    it('is made disabled when it is shown for a control that already is', async () => {
        control = new FormControl<PolicyPlaceholder[]>([], { nonNullable: true });
        control.disable();
        fixture = TestBed.createComponent(PlaceholdersEditorComponent);
        fixture.componentRef.setInput('control', control);
        fixture.componentRef.setInput('odrlText', '{"a":"{{A}}"}');
        fixture.detectChanges();
        await fixture.whenStable();

        expect((fixture.componentInstance as any).rows[0].group.disabled).toBe(true);
    });

    it('shows that there are none when the policy has no token', async () => {
        await show('{"a":1}');

        expect(control.value).toEqual([]);
        expect(fixture.nativeElement.querySelector('[data-cy="placeholdersEmpty"]')).not.toBeNull();
    });
});
