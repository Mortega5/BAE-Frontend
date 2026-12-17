import type { MockedObject } from "vitest";
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { EventMessageService } from 'src/app/services/event-message.service';
import { EdcContractDefinitionComponent } from './edc-contract-definition.component';

describe('EdcContractDefinitionComponent', () => {
    let component: EdcContractDefinitionComponent;
    let fixture: ComponentFixture<EdcContractDefinitionComponent>;
    let messagesSubject: Subject<any>;
    let eventMessageSpy: MockedObject<EventMessageService>;

    function createForm(): FormGroup {
        return new FormGroup({});
    }

    beforeEach(async () => {
        messagesSubject = new Subject<any>();
        eventMessageSpy = {
            emitSellerProductSpec: vi.fn().mockName("EventMessageService.emitSellerProductSpec"),
            messages$: messagesSubject.asObservable()
        } as unknown as MockedObject<EventMessageService>;

        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [EdcContractDefinitionComponent, ReactiveFormsModule],
            providers: [provideTranslateService(), { provide: EventMessageService, useValue: eventMessageSpy }]
        }).compileComponents();

        fixture = TestBed.createComponent(EdcContractDefinitionComponent);
        component = fixture.componentInstance;
        component.form = createForm();
        component.formType = 'create';
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    // --- ngOnInit: create mode, no data ---

    it('ngOnInit should add dspCompatible=false, accessPolicy and contractPolicy controls in create mode', () => {
        fixture.detectChanges();
        expect(component.formGroup.contains('dspCompatible')).toBe(true);
        expect(component.formGroup.contains('accessPolicy')).toBe(true);
        expect(component.formGroup.contains('contractPolicy')).toBe(true);
        expect(component.dspCompatible).toBe(false);
    });

    it('ngOnInit should not re-add controls if already initialized', () => {
        fixture.detectChanges();
        const spy = vi.spyOn(component.formGroup, 'addControl');
        component.ngOnInit();
        expect(spy).not.toHaveBeenCalled();
    });

    // --- ngOnInit: update mode with contractDefinition data ---

    it('ngOnInit should add controls with existing data in update mode', () => {
        component.formType = 'update';
        component.data = {
            productOfferingTerm: [{
                    name: 'edc:contractDefinition',
                    accessPolicy: { '@type': 'Policy' },
                    contractPolicy: { '@type': 'Policy' }
                }]
        };
        fixture.detectChanges();
        expect(component.dspCompatible).toBe(true);
        expect(component.accessControl?.value).toContain('"@type"');
        expect(component.contractControl?.value).toContain('"@type"');
    });

    it('ngOnInit should add controls without data in update mode (no contractDefinition term)', () => {
        component.formType = 'update';
        component.data = { productOfferingTerm: [] };
        fixture.detectChanges();
        expect(component.dspCompatible).toBe(false);
    });

    // --- getters ---

    it('policyFormFields should offer the predefined policies of each policy: access for the access, contract for the contract', () => {
        const fields = component.policyFormFields as any[];

        expect(fields.map(f => [f.name, f.predefined])).toEqual([
            ['accessPolicy', 'dsp-access'],
            ['contractPolicy', 'dsp-contract'],
        ]);
    });

    it('formGroup getter should return the form as FormGroup', () => {
        fixture.detectChanges();
        expect(component.formGroup).toBe(component.form as FormGroup);
    });

    it('dspCompatible getter should reflect dspCompatible control value', () => {
        fixture.detectChanges();
        component.dspCompatibleControl.setValue(true);
        expect(component.dspCompatible).toBe(true);
        component.dspCompatibleControl.setValue(false);
        expect(component.dspCompatible).toBe(false);
    });

    it('accessControl getter should return the accessPolicy FormControl', () => {
        fixture.detectChanges();
        expect(component.accessControl).toBeTruthy();
        expect(component.accessControl).toBe(component.formGroup.get('accessPolicy') as any);
    });

    it('contractControl getter should return the contractPolicy FormControl', () => {
        fixture.detectChanges();
        expect(component.contractControl).toBeTruthy();
        expect(component.contractControl).toBe(component.formGroup.get('contractPolicy') as any);
    });

    // --- updatePolicyValidators via dspCompatibleControl.valueChanges ---

    it('enabling dspCompatible should add required validator to policy controls', () => {
        fixture.detectChanges();
        component.dspCompatibleControl.setValue(true);
        component.accessControl?.setValue('');
        component.accessControl?.markAsTouched();
        expect(component.accessControl?.hasError('required')).toBe(true);
        component.contractControl?.setValue('');
        component.contractControl?.markAsTouched();
        expect(component.contractControl?.hasError('required')).toBe(true);
    });

    it('disabling dspCompatible should remove required validator and reset policy controls', () => {
        fixture.detectChanges();
        component.dspCompatibleControl.setValue(true);
        component.accessControl?.setValue('{"a":1}');
        component.contractControl?.setValue('{"b":2}');

        component.dspCompatibleControl.setValue(false);

        expect(component.accessControl?.hasError('required')).toBe(false);
        expect(component.accessControl?.value).toBe('');
        expect(component.contractControl?.value).toBe('');
    });

    it('should mark invalid when policy controls contain invalid JSON', () => {
        fixture.detectChanges();
        component.dspCompatibleControl.setValue(true);
        component.accessControl?.setValue('not json');
        component.accessControl?.markAsTouched();
        expect(component.accessControl?.hasError('invalidJson')).toBe(true);
    });

    it('should mark valid when policy controls contain valid JSON', () => {
        fixture.detectChanges();
        component.dspCompatibleControl.setValue(true);
        component.accessControl?.setValue('{"valid": true}');
        component.contractControl?.setValue('{"valid": true}');
        expect(component.accessControl?.valid).toBe(true);
        expect(component.contractControl?.valid).toBe(true);
    });

    it('enabling dspCompatible sets originalValue when none existed', () => {
        fixture.detectChanges();
        component.dspCompatibleControl.setValue(true);
        expect((component as any).originalValue).not.toBeNull();
    });

    // --- edit mode: formGroup.valueChanges sets hasBeenModified ---

    it('should mark hasBeenModified when form changes in update mode', () => {
        component.formType = 'update';
        fixture.detectChanges();
        expect((component as any).hasBeenModified).toBe(false);
        component.accessControl?.setValue('{}');
        expect((component as any).hasBeenModified).toBe(true);
    });

    it('should not mark hasBeenModified in create mode', () => {
        fixture.detectChanges();
        component.accessControl?.setValue('{}');
        expect((component as any).hasBeenModified).toBe(false);
    });

    // --- UpdateOffer event ---

    it('UpdateOffer event should emit formChange when in edit mode with dirty fields', () => {
        component.formType = 'update';
        component.data = {
            productOfferingTerm: [{
                    name: 'edc:contractDefinition',
                    accessPolicy: { '@type': 'Policy' },
                    contractPolicy: { '@type': 'OldPolicy' }
                }]
        };
        fixture.detectChanges();

        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);
        component.accessControl?.setValue('{"@type":"NewPolicy"}');

        messagesSubject.next({ type: 'UpdateOffer' });

        expect(emitSpy).toHaveBeenCalledWith(expect.objectContaining({
            subformType: 'contractDefinition',
            isDirty: true,
            dirtyFields: expect.arrayContaining(['accessPolicy'])
        }));
    });

    it('UpdateOffer event should not emit formChange when nothing changed', () => {
        component.formType = 'update';
        component.data = {
            productOfferingTerm: [{
                    name: 'edc:contractDefinition',
                    accessPolicy: {},
                    contractPolicy: {}
                }]
        };
        fixture.detectChanges();
        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);

        messagesSubject.next({ type: 'UpdateOffer' });
        expect(emitSpy).not.toHaveBeenCalled();
    });

    it('UpdateOffer event should not emit in create mode', () => {
        fixture.detectChanges();
        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);
        messagesSubject.next({ type: 'UpdateOffer' });
        expect(emitSpy).not.toHaveBeenCalled();
    });

    it('other event types should not trigger formChange', () => {
        component.formType = 'update';
        component.data = {
            productOfferingTerm: [{
                    name: 'edc:contractDefinition',
                    accessPolicy: {},
                    contractPolicy: {}
                }]
        };
        fixture.detectChanges();
        component.accessControl?.setValue('{"changed":true}');
        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);

        messagesSubject.next({ type: 'SomethingElse' });
        expect(emitSpy).not.toHaveBeenCalled();
    });

    // --- ngOnDestroy ---

    it('ngOnDestroy should emit formChange when in edit mode with dirty fields', () => {
        component.formType = 'update';
        component.data = {
            productOfferingTerm: [{
                    name: 'edc:contractDefinition',
                    accessPolicy: {},
                    contractPolicy: {}
                }]
        };
        fixture.detectChanges();
        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);
        component.accessControl?.setValue('{"changed":true}');

        component.ngOnDestroy();

        expect(emitSpy).toHaveBeenCalledWith(expect.objectContaining({
            subformType: 'contractDefinition',
            isDirty: true
        }));
    });

    it('ngOnDestroy should not emit when in create mode', () => {
        fixture.detectChanges();
        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);
        component.ngOnDestroy();
        expect(emitSpy).not.toHaveBeenCalled();
    });

    it('ngOnDestroy should not emit when form was not modified', () => {
        component.formType = 'update';
        component.data = {
            productOfferingTerm: [{
                    name: 'edc:contractDefinition',
                    accessPolicy: {},
                    contractPolicy: {}
                }]
        };
        fixture.detectChanges();
        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);
        component.ngOnDestroy();
        expect(emitSpy).not.toHaveBeenCalled();
    });

    it('ngOnDestroy should not emit when dirty fields are empty', () => {
        // Update mode with no pre-existing contractDefinition so originalValue starts as null.
        // Enabling dspCompatible sets originalValue with empty strings; keeping policies empty
        // means getDirtyFields returns []. Even though form was modified, no fields differ.
        component.formType = 'update';
        component.data = { productOfferingTerm: [] };
        fixture.detectChanges();

        // Enabling dspCompatible sets originalValue = {accessPolicy:'', contractPolicy:'', ...}
        // and also triggers hasBeenModified=true via formGroup.valueChanges
        component.dspCompatibleControl.setValue(true);

        // Keep policies as empty strings (identical to originalValue)
        component.accessControl?.setValue('');
        component.contractControl?.setValue('');

        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);
        component.ngOnDestroy();
        expect(emitSpy).not.toHaveBeenCalled();
    });

    it('ngOnDestroy should complete the destroy$ subject', () => {
        fixture.detectChanges();
        const completeSpy = vi.spyOn((component as any).destroy$, 'complete');
        component.ngOnDestroy();
        expect(completeSpy).toHaveBeenCalled();
    });

    it('should stop reacting to UpdateOffer events after ngOnDestroy', () => {
        component.formType = 'update';
        component.data = {
            productOfferingTerm: [{
                    name: 'edc:contractDefinition',
                    accessPolicy: {},
                    contractPolicy: {}
                }]
        };
        fixture.detectChanges();
        component.accessControl?.setValue('{"changed":true}');
        component.ngOnDestroy();
        const emitSpy = vi.spyOn(component.formChange, 'emit').mockReturnValue(undefined);
        messagesSubject.next({ type: 'UpdateOffer' });
        expect(emitSpy).not.toHaveBeenCalled();
    });

    // --- jsonToString (private via side effect) ---

    it('should handle non-stringifiable data gracefully by returning empty string', () => {
        component.formType = 'update';
        const circular: any = {};
        circular.self = circular;
        component.data = {
            productOfferingTerm: [{
                    name: 'edc:contractDefinition',
                    accessPolicy: circular,
                    contractPolicy: {}
                }]
        };
        fixture.detectChanges();
        expect(component.accessControl?.value).toBe('');
    });

    // --- getDirtyFields: the stored policies are objects, the form holds their text ---

    describe('getDirtyFields', () => {
        const policy = { '@context': 'http://www.w3.org/ns/odrl.jsonld', permission: [{ action: 'use' }] };

        function current(accessPolicy: unknown, contractPolicy: unknown) {
            return { name: 'edc:contractDefinition' as const, accessPolicy, contractPolicy, dspCompatible: true };
        }

        beforeEach(() => {
            (component as any).originalValue = current(policy, policy);
        });

        it('reports nothing when the text is the stored policy, whatever its formatting', () => {
            const text = JSON.stringify(policy, null, 2);
            expect((component as any).getDirtyFields(current(text, JSON.stringify(policy)))).toEqual([]);
        });

        it('reports only the policy that changed', () => {
            const changed = JSON.stringify({ ...policy, permission: [] });
            expect((component as any).getDirtyFields(current(JSON.stringify(policy), changed))).toEqual(['contractPolicy']);
        });

        it('treats an empty text as the empty policy', () => {
            (component as any).originalValue = current('', '');
            expect((component as any).getDirtyFields(current('', ''))).toEqual([]);
        });
    });
});
