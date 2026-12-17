import { AppIconName } from 'src/app/shared/icon/icons';
import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef, Component, ElementRef, forwardRef, inject, Injector, Input, OnDestroy, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AuthGuard } from 'src/app/guard/auth.guard';
import { OdrlEditorMappings } from 'src/app/services/odrl-editor-mappings.service';
import { environment } from 'src/environments/environment';
import { ButtonComponent } from '../../button/button.component';
import { CodeEditorComponent } from '../code-editor/code-editor.component';
import { PredefinedPolicyPickerComponent } from '../predefined-policy-picker/predefined-policy-picker.component';
import { ModalComponent } from '../../modal/modal.component';

/** What the visual editor starts from when the field is empty: a policy with nothing in it yet. */
export const EMPTY_POLICY: Record<string, unknown> = {
  '@context': { odrl: 'http://www.w3.org/ns/odrl/2/' },
  '@type': 'odrl:Policy',
  'odrl:permission': {},
};

/** An ODRL policy as raw JSON text in a code editor, with a button next to the title that opens the visual
 * `<odrl-policy-editor>` from `@seamware/odrl-policy-editor` in a modal. The form value is always the
 * JSON text and the modal edits a draft that only reaches it on Apply. The editor runs with every
 * PAP capability off, so nothing is loaded, saved or validated against a backend. Its bundle (it
 * carries React) is only fetched the first time the modal is opened.
 *
 * Renders its own label row, because the button has to sit on the title's line; dynamic-form skips
 * its generic label for this field type. */
import { FieldErrorComponent } from 'src/app/shared/field-error/field-error.component';
import { HelpIconComponent } from 'src/app/shared/help-icon/help-icon.component';

import { IconComponent } from 'src/app/shared/icon/icon.component';
@Component({
    selector: 'app-odrl-policy-input',
    imports: [IconComponent, FormsModule, TranslatePipe, ButtonComponent, ModalComponent, CodeEditorComponent, forwardRef(() => PredefinedPolicyPickerComponent), HelpIconComponent, FieldErrorComponent],
    schemas: [CUSTOM_ELEMENTS_SCHEMA],
    templateUrl: './odrl-policy-input.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => OdrlPolicyInputComponent), multi: true },
    ]
})
export class OdrlPolicyInputComponent implements ControlValueAccessor, OnDestroy {
  @Input() label = '';
  @Input() required = false;
  @Input() icon?: AppIconName;
  /** The translation key of what is wrong with the policy, drawn right under the editor. */
  @Input() error?: string | null;
  /** Text of the "(?)" next to the title, when the field needs an explanation. */
  @Input() help?: { title?: string; text: string; params?: Record<string, unknown> } | null;
  /** Id of the textarea, so the label's `for` points at it (not bound as `id`: that is the host's own attribute). */
  @Input() inputId?: string;
  @Input() rows = 8;
  /** The most the editor grows before it scrolls inside; it starts at `rows` lines. */
  @Input() maxHeight = '24rem';
  /** Offers the predefined policies to load into the field (while the feature is on). Off by default, so a field that is not asked for it (the one that makes a predefined policy) does not offer it. */
  @Input() predefined?: boolean;
  /** The policy is installed at the PAP of the marketplace itself, so the predefined policies and the mappings are that PAP's. */
  @Input() local = false;
  @Input() placeholder = '';
  @Input() readonly = false;
  @Input() dataCy?: string;

  value = '';
  isDisabled = false;
  editorOpen = false;
  loadingEditor = false;
  editorLoadFailed = false;
  /** Policy the editor starts from, taken from the text when the modal opens. */
  editorPolicy?: Record<string, unknown>;
  editorTheme: 'light' | 'dark' = 'light';
  /** UI language of the editor; it falls back to English for languages it has no strings for. */
  editorLocale = 'en';
  /** What the editor can use of a policy, from the proxy; none (the editor's own) when they could not be read. */
  editorMappings?: Record<string, unknown>;
  /** Last policy the editor reported; committed to the control on Apply, dropped on Cancel. */
  private draft: string | null = null;
  /** Whether the field was empty when the editor opened, so that the editor started from `EMPTY_POLICY`. */
  private startedEmpty = false;
  private portalElement?: HTMLElement;

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly authGuard = inject(AuthGuard);
  private readonly injector = inject(Injector);
  /** Only asked for when the editor opens, so a policy field that never opens it does not need the services behind it. */
  private get editorMappingsSource(): OdrlEditorMappings {
    return this.injector.get(OdrlEditorMappings);
  }
  private readonly translate = inject(TranslateService);
  private onChange: (v: string) => void = () => { };
  private onTouched: () => void = () => { };

  /** The modal's markup is moved to <body> once rendered: an ancestor with `overflow`, `transform`
   * or `filter` would otherwise clip or re-anchor its `fixed` backdrop. */
  @ViewChild('portal') set portal(ref: ElementRef<HTMLElement> | undefined) {
    this.portalElement = ref?.nativeElement;
    if (this.portalElement && this.portalElement.parentElement !== document.body) {
      document.body.appendChild(this.portalElement);
    }
  }

  /** The height the editor starts with: a line is about 1.5rem, so `rows` keeps meaning how many lines the field shows. */
  get minHeight(): string {
    return `${this.rows * 1.5 + 1}rem`;
  }

  /** The picker of predefined policies: asked for by the field, with the feature on, and only where the text can be written. */
  get pickerVisible(): boolean {
    return environment.POLICY_TEMPLATES_ENABLED && !!this.predefined && !this.locked;
  }

  /** Whether the editor is given the mappings of the proxy: the feature on and a user who writes policies (a seller or an administrator). */
  get editorServed(): boolean {
    return environment.POLICY_TEMPLATES_ENABLED && this.authGuard.hasAnyRole(['seller', 'admin']);
  }

  get locked(): boolean {
    return this.readonly || this.isDisabled;
  }

  /** Empty text is fine (the field's own `required` decides); only unparseable text is rejected. */
  get validJson(): boolean {
    return this.parse(this.value) !== undefined || this.value.trim() === '';
  }

  get canOpenEditor(): boolean {
    return !this.locked && this.validJson && !this.loadingEditor;
  }

  writeValue(value: unknown): void {
    this.value = typeof value === 'string' ? value : value != null ? JSON.stringify(value, null, 2) : '';
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (v: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void {
    this.isDisabled = disabled;
    this.cdr.markForCheck();
  }

  onInput(text: string): void {
    this.value = text;
    this.onChange(text);
    // Loading a policy is as final as leaving the field: its problems are shown right away
    this.onTouched();
  }

  onBlur(): void {
    this.onTouched();
  }

  async openEditor(): Promise<void> {
    if (!this.canOpenEditor) return;
    this.loadingEditor = true;
    this.editorLoadFailed = false;
    try {
      await this.loadEditor();
      this.editorMappings = await this.readMappings();
      // The editor does not announce the policy it starts with, and an empty field has none to start from. So it starts from a skeleton that is
      // this component's own, and Apply without an edit writes that same skeleton: what the user sees in the editor is what the field gets.
      this.startedEmpty = this.value.trim() === '';
      this.editorPolicy = this.startedEmpty ? { ...EMPTY_POLICY } : this.parse(this.value);
      this.editorTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      this.editorLocale = (this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en').slice(0, 2);
      this.draft = null;
      this.editorOpen = true;
    } catch {
      this.editorLoadFailed = true;
    } finally {
      this.loadingEditor = false;
      this.cdr.markForCheck();
    }
  }

  /** A predefined policy was chosen: its text replaces the field's, as if it had been typed. */
  onPredefinedPicked(text: string): void {
    this.value = text;
    this.onChange(text);
  }

  applyEditor(): void {
    const next = this.draft ?? (this.startedEmpty ? JSON.stringify(EMPTY_POLICY, null, 2) : null);
    if (next !== null) {
      this.value = next;
      this.onChange(this.value);
      this.onTouched();
    }
    this.closeEditor();
  }

  cancelEditor(): void {
    this.closeEditor();
  }

  onPolicyChanged(event: Event): void {
    const policy = (event as CustomEvent<{ policy: unknown }>).detail?.policy;
    if (policy == null) return;
    this.draft = JSON.stringify(policy, null, 2);
  }

  ngOnDestroy(): void {
    this.portalElement?.remove();
  }

  /** Registers `<odrl-policy-editor>`; a separate method so tests can skip loading the bundle. */
  protected loadEditor(): Promise<unknown> {
    return import('@seamware/odrl-policy-editor');
  }

  /** The mappings of the proxy; the editor falls back to its own when they cannot be read. */
  private async readMappings(): Promise<Record<string, unknown> | undefined> {
    if (!this.editorServed) return undefined;
    try {
      return await this.editorMappingsSource.read(this.local);
    } catch (error) {
      console.warn('The mappings of the proxy could not be read: the editor uses its own', error);
      return undefined;
    }
  }

  private closeEditor(): void {
    this.editorOpen = false;
    this.draft = null;
    this.onTouched();
  }

  private parse(text: string): Record<string, unknown> | undefined {
    if (text.trim() === '') return undefined;
    try {
      const parsed = JSON.parse(text);
      return parsed !== null && typeof parsed === 'object' ? parsed : undefined;
    } catch {
      return undefined;
    }
  }
}
