import { Validators } from '@angular/forms';
import { ChangeDetectorRef, SimpleChange } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ApiOperation } from 'src/app/models/api-access.model';
import { ApiOperationsEditorComponent } from './api-operations-editor.component';

describe('ApiOperationsEditorComponent', () => {
    let fixture: ComponentFixture<ApiOperationsEditorComponent>;
    let component: ApiOperationsEditorComponent;
    let emitted: ApiOperation[][];

    const operations: ApiOperation[] = [
        { id: 'list', action: 'read', path: '/items' },
        { id: 'get', action: 'read', path: '/items/{id}' }
    ];

    beforeEach(async () => {
        await TestBed.configureTestingModule({ imports: [ApiOperationsEditorComponent], providers: [provideTranslateService()] }).compileComponents();
        fixture = TestBed.createComponent(ApiOperationsEditorComponent);
        component = fixture.componentInstance;
        emitted = [];
        component.operationsChange.subscribe(value => emitted.push(value));
        fixture.componentRef.setInput('operations', operations);
        fixture.detectChanges();
    });

    const control = (row: number, name: string) => component.rows[row].group.get(name)!;

    it('renders each operation as a dynamic form', () => {
        expect(fixture.nativeElement.querySelectorAll('[data-cy="apiOperationRow"]').length).toBe(2);
        expect(fixture.nativeElement.querySelectorAll('app-dynamic-form').length).toBe(2);
        expect(component.rows[0].group.getRawValue()).toEqual({ id: 'list', action: 'read', path: '/items', policy: '', description: '' });
    });

    it('shows the operations without letting them be changed or added while it is read-only', () => {
        fixture.componentRef.setInput('readonly', true);
        component.ngOnChanges({ readonly: new SimpleChange(false, true, false) });
        fixture.detectChanges();

        expect(component.rows.every(row => row.fields.every(field => field.readonly))).toBe(true);
        expect(fixture.nativeElement.querySelector('[data-cy="apiOperationRemove"]')).toBeNull();
        expect(fixture.nativeElement.querySelector('[data-cy="apiOperationAdd"]')).toBeNull();
        expect(component.rows[0].group.getRawValue()).toEqual(expect.objectContaining({ id: 'list', path: '/items' }));
    });

    it('offers the four accesses and a custom policy in a select', () => {
        const action: any = component.rows[0].fields.find(f => f.name === 'action');

        expect(action.type).toBe('select');
        expect(action.options.map((o: any) => o.value)).toEqual(['read', 'modify', 'delete', 'use', 'custom']);
    });

    it('swaps the path for the policy to write when the access is custom, starting from a template', () => {
        control(0, 'action').setValue('custom');

        expect(component.rows[0].fields.map(f => f.name)).toEqual(['id', 'action', 'policy', 'description']);
        expect(control(0, 'path').disabled).toBe(true);
        expect(JSON.parse(control(0, 'policy').value)['odrl:permission']['odrl:action']).toEqual({ '@id': 'odrl:read' });
        expect(emitted[emitted.length - 1][0]).toEqual(expect.objectContaining({ id: 'list', action: 'custom', path: '' }));
        expect(emitted[emitted.length - 1][0].policy).toContain('odrl:permission');
    });

    it('marks the policy as required when the access is custom, and it is off (so not asked for) when guided', () => {
        expect(component.rows[0].customFields.find(f => f.name === 'policy')!.required).toBe(true);
        expect(component.rows[0].guidedFields.some(f => f.name === 'policy')).toBe(false);
        expect(control(0, 'policy').disabled).toBe(true);

        control(0, 'action').setValue('custom');

        expect(control(0, 'policy').enabled).toBe(true);
        expect(control(0, 'policy').hasValidator(Validators.required)).toBe(true);
    });

    it('starts a custom policy from the template, and leaves it empty, and asked for, when the seller empties it', () => {
        control(0, 'action').setValue('custom');
        expect(control(0, 'policy').value).toContain('odrl:permission');

        control(0, 'policy').setValue('');

        expect(control(0, 'policy').value).toBe('');
        expect(control(0, 'policy').errors).toEqual(expect.objectContaining({ required: true }));
        expect(component.rows[0].group.valid).toBe(false);
    });

    it('gives the template again when the row goes from guided to custom once more', () => {
        control(0, 'action').setValue('custom');
        control(0, 'policy').setValue('');
        control(0, 'action').setValue('read');

        control(0, 'action').setValue('custom');

        expect(control(0, 'policy').value).toContain('odrl:permission');
    });

    it('is valid with a custom policy and no path, and invalid when the policy is not one', () => {
        control(0, 'action').setValue('custom');
        expect(component.rows[0].group.valid).toBe(true);

        control(0, 'policy').setValue('{ not json');
        expect(component.rows[0].group.valid).toBe(false);
        expect(control(0, 'policy').errors).toEqual(expect.objectContaining({ 'DATASETS._policy_error_invalid_json': true }));
    });

    it('goes back to the path when the access is a guided one again', () => {
        control(0, 'action').setValue('custom');
        control(0, 'action').setValue('modify');

        expect(component.rows[0].fields.map(f => f.name)).toEqual(['id', 'action', 'path', 'description']);
        expect(control(0, 'path').enabled).toBe(true);
        expect(emitted[emitted.length - 1][0].policy).toBeUndefined();
    });

    it('loads a custom policy in its row', () => {
        const policy = '{"odrl:permission":{"odrl:action":{"@id":"odrl:read"}}}';
        // Without rendering it: the code editor builds its view after the first check
        component.operations = [{ id: 'mine', action: 'custom', path: '', policy }];
        component.ngOnChanges({ operations: new SimpleChange(undefined, component.operations, false) });

        expect(component.rows[0].fields.map(f => f.name)).toContain('policy');
        expect(control(0, 'policy').value).toBe(policy);
    });

    it('adds an empty read operation without touching the others', () => {
        component.add();

        expect(emitted[0].length).toBe(3);
        expect(emitted[0][2]).toEqual({ id: '', action: 'read', path: '', description: '' });
        expect(emitted[0].slice(0, 2).map(o => o.id)).toEqual(['list', 'get']);
        expect(component.rows.length).toBe(3);
    });

    it('emits the list whenever a field of a row changes', () => {
        control(1, 'path').setValue('/items/{itemId}');
        control(0, 'action').setValue('use');

        expect(emitted[0][1].path).toBe('/items/{itemId}');
        expect(emitted[1][0].action).toBe('use');
    });

    it('does not rebuild the rows when the parent hands back what the editor sent', () => {
        const before = component.rows[0];
        control(0, 'path').setValue('/things');

        fixture.componentRef.setInput('operations', emitted[0]);
        fixture.detectChanges();

        expect(component.rows[0]).toBe(before);
    });

    it('rebuilds the rows when the parent loads another list', () => {
        fixture.componentRef.setInput('operations', [{ id: 'only', action: 'delete', path: '/only' }]);
        fixture.detectChanges();

        expect(component.rows.length).toBe(1);
        expect(control(0, 'id').value).toBe('only');
    });

    it('removes an operation', () => {
        component.remove(1);

        expect(emitted[0].map(o => o.id)).toEqual(['list']);
        expect(component.rows.length).toBe(1);
    });

    it('marks a path that breaks the rules, with the error the form shows', () => {
        control(0, 'path').setValue('no-slash');
        expect(control(0, 'path').errors).toEqual({ path_slash: true });

        control(0, 'path').setValue('/a/{id}/b/{id}');
        expect(control(0, 'path').errors).toEqual({ path_param_duplicate: true });

        control(0, 'path').setValue('/items');
        expect(control(0, 'path').errors).toBeNull();
    });

    it('leaves an empty field to the form\'s own required message', () => {
        control(0, 'path').setValue('');

        expect(control(0, 'path').errors).toEqual({ required: true });
    });

    it('flags an id used twice on the later row, and clears it when the other one changes', () => {
        control(1, 'id').setValue('list');
        expect(control(1, 'id').errors).toEqual({ id_duplicate: true });
        expect(control(0, 'id').errors).toBeNull();

        control(0, 'id').setValue('other');
        expect(control(1, 'id').errors).toBeNull();
    });

    it('describes what each access allows', () => {
        const action: any = component.rows[0].fields.find(f => f.name === 'action');

        expect(action.options.map((o: any) => o.subtitle)).toEqual(['read', 'modify', 'delete', 'use', 'custom'].map(a => `API_ACCESS._action_${a}_desc`));
    });

    describe('folding', () => {
        const toggle = (row: number) => (fixture.nativeElement.querySelectorAll('[data-cy="apiOperationToggle"]')[row] as HTMLElement);
        const body = (row: number) => fixture.nativeElement.querySelectorAll('[id^="api-operation-"]')[row] as HTMLElement;

        it('starts the rows of a loaded API folded, each with its id, access and path as the title', () => {
            expect(component.rows.every(row => !row.open)).toBe(true);
            expect(toggle(0).getAttribute('aria-expanded')).toBe('false');
            expect(fixture.nativeElement.querySelector('[data-cy="apiOperationSummaryId"]').textContent).toContain('list');
            expect(fixture.nativeElement.querySelector('[data-cy="apiOperationSummaryAction"]').textContent).toContain('API_ACCESS._action_read');
            expect(fixture.nativeElement.querySelector('[data-cy="apiOperationSummaryPath"]').textContent).toContain('/items');
        });

        it('keeps the fields of a folded row out of reach', () => {
            expect(body(0).getAttribute('inert')).toBe('');
            expect(body(0).classList).toContain('invisible');
            expect(body(0).style.gridTemplateRows).toBe('0fr');
        });

        it('opens and folds a row from its title', () => {
            toggle(0).click();
            fixture.detectChanges();
            expect(component.rows[0].open).toBe(true);
            expect(toggle(0).getAttribute('aria-expanded')).toBe('true');
            expect(body(0).hasAttribute('inert')).toBe(false);
            expect(body(0).style.gridTemplateRows).toBe('1fr');

            toggle(0).click();
            fixture.detectChanges();
            expect(component.rows[0].open).toBe(false);
        });

        it('opens a row just added so it can be filled in, and leaves the others as they were', () => {
            component.add();
            fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
            fixture.detectChanges();

            expect(component.rows.map(row => row.open)).toEqual([false, false, true]);
            expect(fixture.nativeElement.querySelectorAll('[data-cy="apiOperationSummaryId"]')[2].textContent).toContain('API_ACCESS._new_operation');
        });

        it('updates the title as the operation is edited', () => {
            control(0, 'id').setValue('list-all');
            control(0, 'path').setValue('/all');
            control(0, 'action').setValue('use');
            fixture.detectChanges();

            expect(fixture.nativeElement.querySelector('[data-cy="apiOperationSummaryId"]').textContent).toContain('list-all');
            expect(fixture.nativeElement.querySelector('[data-cy="apiOperationSummaryPath"]').textContent).toContain('/all');
            expect(fixture.nativeElement.querySelector('[data-cy="apiOperationSummaryAction"]').textContent).toContain('API_ACCESS._action_use');
        });

        it('does not hide a problem when a row is folded: the title says it needs attention', () => {
            component.add();
            fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
            fixture.detectChanges();
            expect(fixture.nativeElement.querySelector('[data-cy="apiOperationProblems"]')).toBeNull();

            toggle(2).click();
            fixture.detectChanges();

            expect(component.rows[2].open).toBe(false);
            expect(fixture.nativeElement.querySelector('[data-cy="apiOperationProblems"]')).not.toBeNull();
        });

        it('keeps which rows are open when another one is removed', () => {
            component.rows[1].open = true;

            component.remove(0);

            expect(component.rows.length).toBe(1);
            expect(component.rows[0].open).toBe(true);
        });
    });

    describe('restrictions by claim', () => {
        const roles = { name: 'roles', path: '$.roles', allowedValues: [], operators: ['odrl:hasPart' as const] };
        const restriction = { path: '$.roles', operator: 'odrl:hasPart' as const, value: 'OPERATOR' };

        const withClaims = (claims: any[]) => {
            fixture.componentRef.setInput('claims', claims);
            fixture.detectChanges();
        };

        it('writes the conditions of a guided operation, and not those of a custom one', () => {
            withClaims([roles]);
            component.setRestrictions(component.rows[0], [restriction]);

            expect(emitted[emitted.length - 1][0].restrictions).toEqual([restriction]);
            expect(emitted[emitted.length - 1][1].restrictions).toBeUndefined();

            control(0, 'action').setValue('custom');
            expect(emitted[emitted.length - 1][0].restrictions).toBeUndefined();
        });

        it('offers the selector only to guided operations while the credentials have claims', () => {
            expect(component.restrictable(component.rows[0])).toBe(false);
            withClaims([roles]);
            expect(component.restrictable(component.rows[0])).toBe(true);
            control(0, 'action').setValue('custom');
            expect(component.restrictable(component.rows[0])).toBe(false);
        });

        it('starts from the conditions an operation has', () => {
            fixture.componentRef.setInput('operations', [{ ...operations[0], restrictions: [restriction] }]);
            component.ngOnChanges({ operations: new SimpleChange(operations, [{ ...operations[0], restrictions: [restriction] }], false) });

            expect(component.rows[0].restrictions).toEqual([restriction]);
        });

        it('drops the conditions whose claim the credentials lost', () => {
            withClaims([roles]);
            component.setRestrictions(component.rows[0], [restriction]);

            withClaims([]);

            expect(emitted[emitted.length - 1][0].restrictions).toBeUndefined();
            expect(component.rows[0].restrictions).toEqual([]);
        });

        it('keeps the conditions of a stored operation while the credentials are still loading', () => {
            const stored = [{ ...operations[0], restrictions: [restriction] }];
            fixture.componentRef.setInput('operations', stored);
            fixture.detectChanges();
            const before = emitted.length;

            withClaims([roles]);

            expect(emitted.length).toBe(before);
            expect(component.rows[0].restrictions).toEqual([restriction]);
        });
    });
});
