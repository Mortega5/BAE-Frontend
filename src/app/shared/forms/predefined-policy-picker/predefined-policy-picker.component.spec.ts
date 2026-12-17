import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { PolicyTemplateCatalog } from 'src/app/services/policy-template-catalog.service';
import { PredefinedPolicyPickerComponent } from './predefined-policy-picker.component';

const make = (id: string, uses: PolicyTemplate['appliesTo'], policy: Record<string, unknown> = { '@type': id }): PolicyTemplate => ({
    id, name: `Name ${id}`, description: `About ${id}`, version: 1, odrl: policy, placeholders: [], scope: 'own', editable: true, readOnly: false, enabled: true, appliesTo: uses,
    createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z',
});
const everything = make('all', [], { '@type': 'odrl:Policy', 'odrl:uid': 'urn:uuid:old' });
const api = make('api', ['api']);
const dsp = make('dsp', ['dsp-access']);

describe('PredefinedPolicyPickerComponent', () => {
    let catalog: MockedObject<PolicyTemplateCatalog>;

    const create = async (use: any, hasContent = false, templates = [everything, api, dsp]) => {
        catalog.list.mockResolvedValue(templates);
        const fixture = TestBed.createComponent(PredefinedPolicyPickerComponent);
        fixture.componentInstance.use = use;
        fixture.componentInstance.hasContent = hasContent;
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        return { fixture, component: fixture.componentInstance };
    };

    beforeEach(() => {
        catalog = {
            list: vi.fn().mockName("PolicyTemplateCatalog.list")
        } as unknown as MockedObject<PolicyTemplateCatalog>;
        TestBed.configureTestingModule({
            imports: [PredefinedPolicyPickerComponent],
            providers: [provideTranslateService(), { provide: PolicyTemplateCatalog, useValue: catalog }],
        });
    });

    it('draws nothing when there are no predefined policies', async () => {
        const { fixture } = await create('api', false, []);

        expect(fixture.nativeElement.querySelector('[data-cy="predefinedPolicyPicker"]')).toBeNull();
    });

    it('offers first the policies of the use of the field and the ones for all uses, and tells how many are hidden', async () => {
        const { component } = await create('api');

        expect(component.options.map((o) => o.value)).toEqual(['all', 'api']);
        expect(component.hiddenCount).toBe(1);
        expect(component.canToggle).toBe(true);
    });

    it('offers the rest with "Show all", saying what they are for', async () => {
        const { component } = await create('api');

        component.showAll = true;

        expect(component.options.map((o) => o.value)).toEqual(['all', 'api', 'dsp']);
        expect(component.options.find((o) => o.value === 'dsp')!.subtitle).toBe('POLICY_TEMPLATES._use_dsp-access · About dsp');
        expect(component.options.find((o) => o.value === 'api')!.subtitle).toBe('POLICY_TEMPLATES._use_api · About api');
        expect(component.options.find((o) => o.value === 'all')!.subtitle).toBe('POLICY_TEMPLATES._applies_to_all · About all');
        expect(component.canToggle).toBe(true);
    });

    it('shows the policy type under options even when the field filter matches', async () => {
        const { component } = await create('api');

        expect(component.options.find((o) => o.value === 'api')!.subtitle).toBe('POLICY_TEMPLATES._use_api · About api');
    });

    it('offers every policy and no toggle for a field that is not for one use', async () => {
        const { component } = await create(true);

        expect(component.options.map((o) => o.value)).toEqual(['all', 'api', 'dsp']);
        expect(component.canToggle).toBe(false);
    });

    it('has no toggle when nothing is hidden', async () => {
        const { component } = await create('api', false, [everything, api]);

        expect(component.canToggle).toBe(false);
    });

    it('copies the policy chosen into the field, with a new root id and nothing else changed', async () => {
        const { component } = await create('api');
        const picked: string[] = [];
        component.picked.subscribe((text) => picked.push(text));

        component.onPick('all');

        const copy = JSON.parse(picked[0]);
        expect(copy['@type']).toBe('odrl:Policy');
        expect(copy['odrl:uid']).toMatch(/^urn:uuid:/);
        expect(copy['odrl:uid']).not.toBe('urn:uuid:old');
        expect(everything.odrl['odrl:uid']).toBe('urn:uuid:old');
        expect(picked.length).toBe(1);
    });

    it('asks before replacing text that is already in the field, and copies only when the user agrees', async () => {
        const { component } = await create('api', true);
        const picked: string[] = [];
        component.picked.subscribe((text) => picked.push(text));

        component.onPick('api');
        expect(component.pending?.id).toBe('api');
        expect(picked.length).toBe(0);

        component.onReplaceResolved(false);
        expect(component.pending).toBeUndefined();
        expect(picked.length).toBe(0);

        component.onPick('api');
        component.onReplaceResolved(true);
        expect(picked).toEqual([JSON.stringify({ '@type': 'api' }, null, 2)]);
    });

    it('ignores a choice that is not one of the policies', async () => {
        const { component } = await create('api');
        const picked: string[] = [];
        component.picked.subscribe((text) => picked.push(text));

        component.onPick(null);
        component.onPick('nothing');

        expect(picked.length).toBe(0);
        expect(component.pending).toBeUndefined();
    });

    describe('a policy with placeholders', () => {
        const limited: PolicyTemplate = {
            ...make('limited', []),
            odrl: { '@type': 'odrl:Policy', 'odrl:uid': 'urn:{{ID}}', max: '{{MAX}}' },
            placeholders: [{ key: 'ID', name: 'Id', type: 'string' }, { key: 'MAX', name: 'Maximum', type: 'number' }],
        };

        const setup = async (hasContent = false) => {
            const made = await create('api', hasContent, [everything, limited]);
            const picked: string[] = [];
            made.component.picked.subscribe((text) => picked.push(text));
            return { ...made, picked };
        };

        it('asks for the values first and copies only when they are applied, with the typed values in', async () => {
            const { component, picked } = await setup();

            component.onPick('limited');
            expect(component.asking?.id).toBe('limited');
            expect(picked.length).toBe(0);

            component.onValuesApplied({ ID: 'abc', MAX: '5' });

            const copy = JSON.parse(picked[0]);
            expect(copy.max).toBe(5);
            expect(component.asking).toBeUndefined();
            expect(copy['odrl:uid']).toBe('urn:abc');
            expect(component.canEditValues).toBe(true);
        });

        it('puts the value given in an id that has a placeholder, instead of a new one', async () => {
            const withId = { ...limited, id: 'withId', odrl: { 'odrl:uid': 'urn:{{ID}}', max: '{{MAX}}' } };
            const { component } = await create('api', false, [withId]);
            const picked: string[] = [];
            component.picked.subscribe((text) => picked.push(text));

            component.onPick('withId');
            component.onValuesApplied({ ID: 'abc', MAX: '5' });

            expect(JSON.parse(picked[0])['odrl:uid']).toBe('urn:abc');
        });

        it('asks to replace first when the field has text, and asks for the values only after the user agrees', async () => {
            const { component, picked } = await setup(true);

            component.onPick('limited');
            expect(component.pending?.id).toBe('limited');
            expect(component.asking).toBeUndefined();

            component.onReplaceResolved(true);
            expect(component.asking?.id).toBe('limited');
            expect(picked.length).toBe(0);
        });

        it('goes back to what was applied when the values are not given', async () => {
            const { component, picked } = await setup();
            component.onPick('limited');

            component.onValuesCancelled();

            expect(component.asking).toBeUndefined();
            expect(picked.length).toBe(0);
            expect(component.canEditValues).toBe(false);
        });

        it('opens the values again, as they were given, and says if the text was changed by hand', async () => {
            const { component, picked } = await setup();
            component.onPick('limited');
            component.onValuesApplied({ ID: 'abc', MAX: '5' });

            component.currentText = picked[0];
            component.editValues();
            expect(component.askValues).toEqual({ ID: 'abc', MAX: '5' });
            expect(component.editedByHand).toBe(false);

            component.currentText = picked[0] + ' ';
            component.editValues();
            expect(component.editedByHand).toBe(false);
            component.currentText = '{}';
            component.editValues();
            expect(component.editedByHand).toBe(true);

            component.onValuesApplied({ ID: 'xyz', MAX: '7' });
            expect(JSON.parse(picked[1]).max).toBe(7);
        });

        it('copies a policy without placeholders as it is, and has no values to edit', async () => {
            const { component, picked } = await setup();

            component.onPick('all');

            expect(component.asking).toBeUndefined();
            expect(picked.length).toBe(1);
            expect(component.canEditValues).toBe(false);
        });
    });
});
