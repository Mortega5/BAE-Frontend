/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideTranslateService } from '@ngx-translate/core';
import { AuthGuard } from 'src/app/guard/auth.guard';
import { OdrlEditorMappings } from 'src/app/services/odrl-editor-mappings.service';
import { environment } from 'src/environments/environment';
import { CodeEditorComponent } from '../code-editor/code-editor.component';
import { EMPTY_POLICY, OdrlPolicyInputComponent } from './odrl-policy-input.component';

/** Stubs the bundle load: the real one pulls in React and is not what is under test. */
class TestOdrlPolicyInputComponent extends OdrlPolicyInputComponent {
    loadCalls = 0;
    failLoad = false;
    protected override loadEditor(): Promise<unknown> {
        this.loadCalls++;
        return this.failLoad ? Promise.reject(new Error('offline')) : Promise.resolve();
    }
}

/** Who is logged in, and the mappings the portal reads for the editor: the policy field only asks for them. */
let roles: string[] = [];
const authGuard = { hasAnyRole: (wanted: string[]) => wanted.some((role) => roles.includes(role)) };
const editorBackend = { read: vi.fn().mockName('read') };
const servedBy = [
    { provide: AuthGuard, useValue: authGuard },
    { provide: OdrlEditorMappings, useValue: editorBackend },
];

describe('OdrlPolicyInputComponent', () => {
    let component: TestOdrlPolicyInputComponent;
    let fixture: ComponentFixture<TestOdrlPolicyInputComponent>;
    const el = (selector: string) => fixture.nativeElement.querySelector(selector) as HTMLElement | null;
    /** The modal is moved to <body>, so it is not inside the fixture. */
    const inBody = (selector: string) => document.body.querySelector(selector) as HTMLElement | null;
    const codeEditor = () => fixture.debugElement.query(By.directive(CodeEditorComponent)).componentInstance as CodeEditorComponent;
    const editorText = () => (el('.cm-content')?.textContent ?? '').replace(/\s/g, '');
    const editorChanged = (policy: unknown) => inBody('odrl-policy-editor')!.dispatchEvent(new CustomEvent('policy-changed', { detail: { policy } }));

    async function open(text = '{"@type":"odrl:Policy"}'): Promise<void> {
        component.writeValue(text);
        await component.openEditor();
        fixture.detectChanges();
    }

    beforeEach(async () => {
        roles = [];
        editorBackend.read.mockClear();
        editorBackend.read.mockResolvedValue({ actions: [{ name: 'odrl:read' }] });
        await TestBed.configureTestingModule({
            imports: [TestOdrlPolicyInputComponent, ReactiveFormsModule],
            providers: [provideTranslateService(), ...servedBy],
        }).compileComponents();

        fixture = TestBed.createComponent(TestOdrlPolicyInputComponent);
        component = fixture.componentInstance;
        component.label = 'My policy';
        component.inputId = 'policy';
        fixture.detectChanges();
    });

    it('should create with the code editor shown and no modal', () => {
        expect(component).toBeTruthy();
        expect(el('app-code-editor')).not.toBeNull();
        expect(inBody('odrl-policy-editor')).toBeNull();
    });

    describe('label row', () => {
        it('puts the open-editor button on the same row as the title', () => {
            const row = el('label')!.parentElement!;

            expect(row.contains(el('app-button'))).toBe(true);
            expect(row.classList).toContain('items-center');
            expect(row.classList).toContain('justify-between');
        });

        it('points the label at the editor group and marks a required field', () => {
            component.required = true;
            fixture.detectChanges();

            expect(el('label')!.getAttribute('for')).toBe('policy');
            expect(el('[role="group"]')!.id).toBe('policy');
            expect(el('label')!.textContent).toContain('*');
        });
    });

    it('shows the placeholder in the code editor while the policy is empty, even when its text arrives after the editor was made', async () => {
        component.placeholder = 'Write the policy';
        component.writeValue('');
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(el('.cm-placeholder')?.textContent).toBe('Write the policy');
    });

    it('grows up to 24rem by default, and the field can say another height', () => {
        expect(codeEditor().maxHeight).toBe('24rem');

        component.maxHeight = '10rem';
        fixture.detectChanges();

        expect(codeEditor().maxHeight).toBe('10rem');
    });

    it('does not show the placeholder once there is text', async () => {
        component.placeholder = 'Write the policy';
        component.writeValue('{"a":1}');
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(el('.cm-placeholder')).toBeNull();
    });

    describe('predefined policies', () => {
        let flag: boolean;
        beforeEach(() => {
            flag = environment.POLICY_TEMPLATES_ENABLED;
            environment.POLICY_TEMPLATES_ENABLED = true;
        });
        afterEach(() => (environment.POLICY_TEMPLATES_ENABLED = flag));

        it('offers the picker only to a field that asks for it, with the feature on and where the text can be written', () => {
            expect(component.pickerVisible).toBe(false);

            component.predefined = true;
            expect(component.pickerVisible).toBe(true);

            environment.POLICY_TEMPLATES_ENABLED = false;
            expect(component.pickerVisible).toBe(false);

            environment.POLICY_TEMPLATES_ENABLED = true;
            component.readonly = true;
            expect(component.pickerVisible).toBe(false);
        });

        it('accepts `true` for a field that is not for one use in particular', () => {
            component.predefined = true;

            expect(component.pickerVisible).toBe(true);
        });

        it('writes the policy that was chosen into the field, as if it had been typed', () => {
            const onChange = vi.fn().mockName('onChange');
            component.registerOnChange(onChange);
            component.writeValue('{"old":1}');

            component.onPredefinedPicked('{"new":2}');

            expect(component.value).toBe('{"new":2}');
            expect(onChange).toHaveBeenCalledWith('{"new":2}');
        });
    });

    it('writeValue shows the text, and stringifies an object', () => {
        component.writeValue('{"a":1}');
        expect(component.value).toBe('{"a":1}');

        component.writeValue({ a: 1 });
        expect(component.value).toBe(JSON.stringify({ a: 1 }, null, 2));

        component.writeValue(null);
        expect(component.value).toBe('');
    });

    it('emits the typed text to the form control', () => {
        const onChange = vi.fn().mockName('onChange');
        component.registerOnChange(onChange);

        component.onInput('{"b":2}');

        expect(onChange).toHaveBeenCalledWith('{"b":2}');
    });

    describe('JSON validity', () => {
        it('treats empty text as valid and lets the editor open', () => {
            component.writeValue('');
            expect(component.validJson).toBe(true);
            expect(component.canOpenEditor).toBe(true);
        });

        it('rejects unparseable text, shows the message and blocks the editor', () => {
            component.writeValue('{not json');
            fixture.detectChanges();

            expect(component.validJson).toBe(false);
            expect(component.canOpenEditor).toBe(false);
            expect(fixture.nativeElement.textContent).toContain('FORMS.ODRL_POLICY._invalid_json');
        });

        it('rejects JSON that is not an object', () => {
            component.writeValue('42');
            expect(component.canOpenEditor).toBe(false);
        });
    });

    describe('visual editor modal', () => {
        it('loads the bundle and opens the modal on <body> with the parsed policy', async () => {
            await open();

            expect(component.loadCalls).toBe(1);
            expect(component.editorOpen).toBe(true);
            expect(component.editorPolicy).toEqual({ '@type': 'odrl:Policy' });
            const editor = inBody('odrl-policy-editor')!;
            expect(editor).not.toBeNull();
            // Moved out of the form so no ancestor's overflow/transform can clip it.
            expect(fixture.nativeElement.contains(editor)).toBe(false);
            expect(document.body.contains(editor)).toBe(true);
            // The code editor stays in the form behind the modal.
            expect(el('app-code-editor')).not.toBeNull();
        });

        it('runs the editor with every PAP capability off, and the proxy is not asked for anything when the feature is off', async () => {
            // The test build uses the development environment, which has the feature on.
            const flag = environment.POLICY_TEMPLATES_ENABLED;
            environment.POLICY_TEMPLATES_ENABLED = false;
            onTestFinished(() => { environment.POLICY_TEMPLATES_ENABLED = flag; });
            roles = ['seller', 'admin'];
            await open();

            const editor = inBody('odrl-policy-editor')!;
            for (const capability of ['load', 'save', 'validate', 'templates', 'mappings']) {
                expect(editor.getAttribute(capability)).toBe('none');
            }
            expect(editor.hasAttribute('api-base-url')).toBe(false);
            expect(editorBackend.read).not.toHaveBeenCalled();
        });

        describe('served by the portal', () => {
            let flag: boolean;
            beforeEach(() => {
                flag = environment.POLICY_TEMPLATES_ENABLED;
                environment.POLICY_TEMPLATES_ENABLED = true;
            });
            afterEach(() => (environment.POLICY_TEMPLATES_ENABLED = flag));

            it('gives a seller the mappings of the proxy, and nothing is served from the PAP', async () => {
                roles = ['seller'];
                await open();

                const editor = inBody('odrl-policy-editor')! as HTMLElement & {
                    mappings?: unknown;
                };
                for (const capability of ['load', 'save', 'validate', 'templates', 'mappings']) {
                    expect(editor.getAttribute(capability)).toBe('none');
                }
                expect(editor.hasAttribute('api-base-url')).toBe(false);
                expect(editor.mappings).toEqual({ actions: [{ name: 'odrl:read' }] });
            });

            it('gives an administrator the same', async () => {
                roles = ['admin'];
                await open();

                const editor = inBody('odrl-policy-editor')! as HTMLElement & {
                    mappings?: unknown;
                };
                expect(editor.mappings).toEqual({ actions: [{ name: 'odrl:read' }] });
            });

            it('gives a buyer nothing: the proxy is not asked for the mappings', async () => {
                roles = ['customer'];
                await open();

                const editor = inBody('odrl-policy-editor')! as HTMLElement & {
                    mappings?: unknown;
                };
                expect(editor.mappings).toBeUndefined();
                expect(editorBackend.read).not.toHaveBeenCalled();
            });

            it('opens with the editor`s own mappings when the proxy cannot give them', async () => {
                roles = ['seller'];
                editorBackend.read.mockRejectedValue(new Error('502'));
                await open();

                const editor = inBody('odrl-policy-editor')! as HTMLElement & {
                    mappings?: unknown;
                };
                expect(editor.mappings).toBeUndefined();
            });
        });

        it('leaves Cancel to the modal footer and puts the summary in a tab', async () => {
            await open();

            const editor = inBody('odrl-policy-editor')!;
            expect(editor.hasAttribute('hide-cancel-button')).toBe(true);
            expect(editor.getAttribute('summary')).toBe('tab');
        });

        it('is plain, since the modal is already a card', async () => {
            await open();

            expect(inBody('odrl-policy-editor')!.getAttribute('variant')).toBe('plain');
        });

        it('scrolls the editor in an area of fixed height, so the modal keeps its size on every tab', async () => {
            await open();

            const area = inBody('odrl-policy-editor')!.parentElement!;
            expect(area.classList).toContain('overflow-y-auto');
            // A fixed height (h-), not a cap (max-h-): a cap would let the modal shrink on short tabs.
            expect(Array.from(area.classList).some(c => c.startsWith('h-['))).toBe(true);
            expect(Array.from(area.classList).some(c => c.startsWith('max-h-'))).toBe(false);
        });

        it('keeps edits in a draft and only writes them on Apply', async () => {
            const onChange = vi.fn().mockName('onChange');
            component.registerOnChange(onChange);
            await open('{"a":0}');

            editorChanged({ a: 1 });
            expect(component.value).toBe('{"a":0}');
            expect(onChange).not.toHaveBeenCalled();

            component.applyEditor();
            fixture.detectChanges();

            const expected = JSON.stringify({ a: 1 }, null, 2);
            expect(component.value).toBe(expected);
            expect(onChange).toHaveBeenCalledWith(expected);
            expect(component.editorOpen).toBe(false);
            expect(inBody('odrl-policy-editor')).toBeNull();
            await fixture.whenStable();
            fixture.detectChanges();
            // What the code editor shows is the new text (its lines are separate elements, so compare without whitespace)
            expect(editorText()).toBe(expected.replace(/\s/g, ''));
        });

        it('starts the editor from an empty policy when the field is empty, and writes it when applied without an edit', async () => {
            const onChange = vi.fn().mockName('onChange');
            component.registerOnChange(onChange);
            await open('');

            // The editor does not announce what it starts with: what it was given is what Apply writes
            expect(component.editorPolicy).toEqual(EMPTY_POLICY);
            component.applyEditor();
            fixture.detectChanges();

            const expected = JSON.stringify(EMPTY_POLICY, null, 2);
            expect(component.value).toBe(expected);
            expect(onChange).toHaveBeenCalledWith(expected);
        });

        it('writes what was edited, and not the empty policy, when the field was empty', async () => {
            await open('');

            editorChanged({ a: 1 });
            component.applyEditor();

            expect(component.value).toBe(JSON.stringify({ a: 1 }, null, 2));
        });

        it('does not write the empty policy when an empty field is cancelled', async () => {
            const onChange = vi.fn().mockName('onChange');
            component.registerOnChange(onChange);
            await open('');

            component.cancelEditor();

            expect(component.value).toBe('');
            expect(onChange).not.toHaveBeenCalled();
        });

        it('does not start from the empty policy, nor write it, when the field has text', async () => {
            const onChange = vi.fn().mockName('onChange');
            component.registerOnChange(onChange);
            await open('{"a":0}');

            expect(component.editorPolicy).toEqual({ a: 0 });
            component.applyEditor();

            expect(component.value).toBe('{"a":0}');
            expect(onChange).not.toHaveBeenCalled();
        });

        it('discards the draft on Cancel', async () => {
            const onChange = vi.fn().mockName('onChange');
            component.registerOnChange(onChange);
            await open('{"a":0}');
            editorChanged({ a: 1 });

            component.cancelEditor();
            fixture.detectChanges();

            expect(component.value).toBe('{"a":0}');
            expect(onChange).not.toHaveBeenCalled();
            expect(inBody('odrl-policy-editor')).toBeNull();
        });

        it('closes on Apply without touching the value when nothing was edited', async () => {
            const onChange = vi.fn().mockName('onChange');
            component.registerOnChange(onChange);
            await open('{"a":0}');

            component.applyEditor();

            expect(component.value).toBe('{"a":0}');
            expect(onChange).not.toHaveBeenCalled();
        });

        it('marks the control as touched when the modal closes', async () => {
            const onTouched = vi.fn().mockName('onTouched');
            component.registerOnTouched(onTouched);
            await open();

            component.cancelEditor();

            expect(onTouched).toHaveBeenCalled();
        });

        it('ignores a policy-changed event without a policy', async () => {
            await open('{"a":0}');

            component.onPolicyChanged(new CustomEvent('policy-changed', { detail: {} }));
            component.applyEditor();

            expect(component.value).toBe('{"a":0}');
        });

        it('stays closed and reports it when the bundle cannot be loaded', async () => {
            component.failLoad = true;

            await component.openEditor();
            fixture.detectChanges();

            expect(component.editorOpen).toBe(false);
            expect(component.editorLoadFailed).toBe(true);
            expect(fixture.nativeElement.textContent).toContain('FORMS.ODRL_POLICY._editor_load_failed');
        });

        it('removes the modal from <body> when the component is destroyed while open', async () => {
            await open();
            expect(inBody('odrl-policy-editor')).not.toBeNull();

            fixture.destroy();

            expect(inBody('odrl-policy-editor')).toBeNull();
        });
    });

    describe('readonly', () => {
        it('hides the open button and makes the code editor read-only', () => {
            component.readonly = true;
            fixture.detectChanges();

            expect(el('app-button')).toBeNull();
            expect(codeEditor().readonly).toBe(true);
        });

        it('does not open the editor when disabled by the form', async () => {
            component.setDisabledState(true);

            await component.openEditor();

            expect(component.editorOpen).toBe(false);
            expect(component.loadCalls).toBe(0);
        });
    });
});

@Component({
    standalone: true,
    imports: [OdrlPolicyInputComponent, ReactiveFormsModule],
    template: `<app-odrl-policy-input [formControl]="control" label="Policy" />`,
})
class HostComponent {
    control = new FormControl('{"x":1}');
}

describe('OdrlPolicyInputComponent as a form control', () => {
    it('reads and writes through the FormControl', async () => {
        await TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideTranslateService(), ...servedBy] }).compileComponents();
        const fixture = TestBed.createComponent(HostComponent);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        const editor = fixture.debugElement.query(By.directive(CodeEditorComponent));

        expect((fixture.nativeElement.querySelector('.cm-content') as HTMLElement).textContent!.replace(/\s/g, '')).toBe('{"x":1}');

        editor.triggerEventHandler('ngModelChange', '{"y":2}');

        expect(fixture.componentInstance.control.value).toBe('{"y":2}');
        expect(fixture.componentInstance.control.dirty).toBe(true);
    });
});

describe('marketplace theme for the ODRL policy editor', () => {
    let editor: HTMLElement;

    let sheet: HTMLStyleElement;

    // The test runner loads no global stylesheet, so the one that is under test is put in the document
    beforeEach(() => {
        sheet = document.createElement('style');
        sheet.textContent = readFileSync('src/styles.css', 'utf8');
        document.head.appendChild(sheet);
        editor = document.createElement('odrl-policy-editor');
        document.body.appendChild(editor);
    });

    afterEach(() => {
        editor.remove();
        sheet.remove();
    });

    const token = (name: string) => getComputedStyle(editor).getPropertyValue(name).trim();
    const bodyToken = (name: string) => getComputedStyle(document.body).getPropertyValue(name).trim();

    it('maps the editor tokens onto the marketplace ones through styles.css', () => {
        const mapping: Record<string, string> = {
            '--odrl-primary-color': '--button-primary-bg',
            '--odrl-primary-text-color': '--button-primary-text',
            '--odrl-text-color': '--theme-default-text',
            '--odrl-card-bg': '--card-bg',
            '--odrl-input-bg': '--theme-input-bg',
            '--odrl-border-color': '--card-border',
            '--odrl-danger-color': '--theme-danger-text',
        };

        for (const [editorToken, marketplaceToken] of Object.entries(mapping)) {
            expect(token(editorToken), editorToken).toBe(bodyToken(marketplaceToken));
        }
        // The primary tokens derive from the theme class (theme-bae...), which tests do not set, so they
        // resolve empty here; these two do not depend on it, so they prove the rule is applied at all.
        expect(token('--odrl-text-color')).not.toBe('');
        expect(token('--odrl-card-bg')).not.toBe('');
    });

    it('sets the card radius the marketplace uses', () => {
        expect(token('--odrl-card-radius')).toBe('1rem');
    });
});

