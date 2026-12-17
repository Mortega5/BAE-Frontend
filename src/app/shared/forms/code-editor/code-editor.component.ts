import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, forwardRef, inject, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CompletionSource } from '@codemirror/autocomplete';
import { javascript } from '@codemirror/lang-javascript';
import { json, jsonParseLinter } from '@codemirror/lang-json';
import { yaml } from '@codemirror/lang-yaml';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { Diagnostic, lintGutter, linter } from '@codemirror/lint';
import { Compartment, EditorState, Extension, Text } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { placeholder as placeholderExtension } from '@codemirror/view';
import { basicSetup, EditorView } from 'codemirror';
import { loadYaml } from 'src/app/shared/yaml-utils';
import { CodeLanguage, CodeTheme } from 'src/app/models/formFields/form-field.model';

/** The JSON linter, except that an empty document is not an error: an empty field is the form's to ask for (`required`), not a broken JSON. */
export function jsonLinter() {
  const parse = jsonParseLinter();
  return (view: EditorView): Diagnostic[] => (view.state.doc.toString().trim() ? parse(view) : []);
}

function yamlParseLinter() {
  return (view: EditorView): Diagnostic[] => {
    const doc = view.state.doc.toString();
    if (!doc.trim()) return [];
    try {
      loadYaml(doc);
      return [];
    } catch (error: unknown) {
      const err = error as { mark?: { position?: number }; reason?: string; message?: string } | null;
      const mark = err?.mark;
      const pos = mark?.position != null ? Math.min(mark.position, doc.length) : 0;
      return [{
        from: pos,
        to: pos,
        severity: 'error',
        message: err?.reason ?? err?.message ?? 'Invalid YAML',
      }];
    }
  };
}

const LANG_EXTENSIONS: Record<CodeLanguage, () => Extension> = {
  json: () => json(),
  yaml: () => yaml(),
  typescript: () => javascript({ typescript: true }),
  javascript: () => javascript(),
};

const LANG_LINTERS: Partial<Record<CodeLanguage, () => Extension>> = {
  json: () => [linter(jsonLinter()), lintGutter()],
  yaml: () => [linter(yamlParseLinter()), lintGutter()],
};

/** Pretty-prints JSON, or returns null when the text isn't valid JSON. */
function formatJson(text: string): string | null {
  if (!text.trim()) return null;
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return null;
  }
}

const HIDE_LINE_NUMBERS = EditorView.theme({
  '.cm-gutters': { display: 'none' },
  '.cm-content': { paddingLeft: '0.25rem' },
});

// Neutralizes CodeMirror's own background/border so the Tailwind wrapper takes over.
const INPUT_THEME = EditorView.theme({
  '&': { background: 'transparent !important', border: 'none', outline: 'none', maxHeight: 'inherit', minHeight: 'inherit' },
  '&.cm-focused': { outline: 'none !important' },
  '.cm-scroller': {
    overflow: 'auto',
    flexGrow: 1,
    padding: '0.125rem 0.25rem',
    fontSize: '0.875rem',
    lineHeight: '1.5rem',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  '.cm-content': { whiteSpace: 'pre !important', caretColor: 'currentColor' },
  '.cm-gutters': { background: 'transparent !important', border: 'none' },
});

@Component({
    selector: 'app-code-editor',
    imports: [ButtonComponent, TranslatePipe],
    templateUrl: './code-editor.component.html',
    styleUrl: './code-editor.component.scss',
    host: { class: 'block min-w-0 max-w-full' },
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CodeEditorComponent), multi: true },
    ]
})
export class CodeEditorComponent implements AfterViewInit, OnChanges, OnDestroy, ControlValueAccessor {
  @Input() language: CodeLanguage = 'json';
  @Input() minHeight = '120px';
  /** Past this height the editor scrolls inside its box instead of growing with the content. */
  @Input() maxHeight = '400px';
  @Input() readonly = false;
  @Input() lineNumbers = true;
  @Input() theme: CodeTheme = 'auto';
  @Input() placeholder = '';
  /** JSON only: reformat on paste when the resulting document is valid JSON; invalid pastes go through as-is. */
  @Input() formatOnPaste = false;
  /** JSON only: show a Format button, enabled while the content is well-formed JSON. */
  @Input() formatButton = false;
  /** Extra completion source, merged with whatever the language already provides rather than
   * replacing it, so YAML keeps its own completions. */
  @Input() completions?: CompletionSource;

  @ViewChild('container') private container!: ElementRef<HTMLElement>;
  private readonly changeDetector = inject(ChangeDetectorRef);

  isDisabled = false;

  private view?: EditorView;
  private themeCompartment = new Compartment();
  private readonlyCompartment = new Compartment();
  private lineNumbersCompartment = new Compartment();
  private placeholderCompartment = new Compartment();
  private pendingValue = '';
  private skipNextEmit = false;
  private observer?: MutationObserver;
  private formatCheckedDoc?: Text;
  private formatCheckResult = false;

  private onChange: (v: string) => void = () => { };
  private onTouched: () => void = () => { };

  /** The placeholder can arrive after the editor is made (a translation that is still loading), so it is applied again when it changes. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['readonly'] && this.view) this.applyLock();
    if (changes['placeholder'] && this.view) {
      this.view.dispatch({ effects: this.placeholderCompartment.reconfigure(this.placeholderExtensions()) });
    }
  }

  private placeholderExtensions(): Extension {
    return this.placeholder ? placeholderExtension(this.placeholder) : [];
  }

  ngAfterViewInit(): void {
    this.view = new EditorView({
      state: EditorState.create({
        doc: this.pendingValue,
        extensions: [
          basicSetup,
          LANG_EXTENSIONS[this.language]?.() ?? [],
          LANG_LINTERS[this.language]?.() ?? [],
          this.themeCompartment.of(this.resolveTheme()),
          this.readonlyCompartment.of(this.lockExtensions()),
          this.lineNumbersCompartment.of(this.lineNumbers ? [] : HIDE_LINE_NUMBERS),
          INPUT_THEME,
          EditorView.domEventHandlers({ paste: (event, view) => this.onPaste(event, view) }),
          this.placeholderCompartment.of(this.placeholderExtensions()),
          this.completions ? EditorState.languageData.of(() => [{ autocomplete: this.completions }]) : [],
          EditorView.updateListener.of(update => {
            // CodeMirror edits the document on its own events: the Format button follows what is typed
            if (update.docChanged) this.changeDetector.markForCheck();
            if (!update.docChanged || this.skipNextEmit) {
              this.skipNextEmit = false;
              return;
            }
            this.onChange(update.state.doc.toString());
            this.onTouched();
          }),
        ],
      }),
      parent: this.container.nativeElement,
    });

    if (this.theme === 'auto') {
      this.observer = new MutationObserver(() => {
        this.view?.dispatch({ effects: this.themeCompartment.reconfigure(this.resolveTheme()) });
      });
      this.observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }
    // The Format button depends on the editor that has just been made (and on what it holds): without this, an editor that is created
    // with valid JSON in it changes what its own template showed a moment ago, which Angular reports (NG0100) in development
    this.changeDetector.detectChanges();
  }

  /** Derived from the editor state and cached per document, so it stays in sync with writeValue
   * and typing without being re-parsed on every change detection. */
  get canFormat(): boolean {
    if (!this.view || this.readonly || this.isDisabled) return false;
    const doc = this.view.state.doc;
    if (doc !== this.formatCheckedDoc) {
      this.formatCheckedDoc = doc;
      this.formatCheckResult = formatJson(doc.toString()) !== null;
    }
    return this.formatCheckResult;
  }

  format(): void {
    if (!this.view || !this.canFormat) return;
    const formatted = formatJson(this.view.state.doc.toString());
    if (formatted === null) return;
    this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: formatted } });
  }

  private onPaste(event: ClipboardEvent, view: EditorView): boolean {
    if (!this.formatOnPaste || this.language !== 'json' || this.readonly || this.isDisabled) return false;
    const text = event.clipboardData?.getData('text/plain');
    const selection = view.state.selection;
    if (!text || selection.ranges.length !== 1) return false;
    const { from, to } = selection.main;
    const doc = view.state.doc;
    const formatted = formatJson(doc.sliceString(0, from) + text + doc.sliceString(to));
    if (formatted === null) return false; // let the browser paste it untouched
    event.preventDefault();
    view.dispatch({
      changes: { from: 0, to: doc.length, insert: formatted },
      selection: { anchor: formatted.length },
      scrollIntoView: true,
      userEvent: 'input.paste',
    });
    return true;
  }

  private resolveTheme(): Extension {
    if (this.theme === 'oneDark') return oneDark;
    if (this.theme === 'auto') return document.documentElement.classList.contains('dark') ? oneDark : [];
    return [];
  }

  ngOnDestroy(): void {
    this.view?.destroy();
    this.observer?.disconnect();
  }

  writeValue(value: string): void {
    const str = typeof value === 'string' ? value : value != null ? JSON.stringify(value, null, 2) : '';
    if (!this.view) { this.pendingValue = str; return; }
    if (this.view.state.doc.toString() === str) return;
    this.skipNextEmit = true;
    this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: str } });
  }

  registerOnChange(fn: (v: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }

  setDisabledState(disabled: boolean): void {
    this.isDisabled = disabled;
    this.applyLock();
    this.changeDetector.markForCheck();
  }

  /**
   * What makes the editor impossible to change: not only refusing the edits (`readOnly`), which leaves a caret in the text and a focus ring
   * and so looks as if it could be typed in, but also not being editable at all (no caret, nothing to focus). The text can still be selected and copied.
   */
  private lockExtensions(): Extension {
    const locked = this.readonly || this.isDisabled;
    return [EditorState.readOnly.of(locked), EditorView.editable.of(!locked)];
  }

  private applyLock(): void {
    this.view?.dispatch({ effects: this.readonlyCompartment.reconfigure(this.lockExtensions()) });
  }
}
