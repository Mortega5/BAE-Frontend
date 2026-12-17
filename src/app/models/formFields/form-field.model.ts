import { AppIconName } from 'src/app/shared/icon/icons';
import { ValidatorFn } from '@angular/forms';
import { CompletionSource } from '@codemirror/autocomplete';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn, TableSort } from 'src/app/models/table-column.model';
import { lifecycleStatusLabel } from 'src/app/shared/badge/badge.component';

/** What the "?" of a field says. */
export interface HelpTooltip {
  /** Translation key of the explanation. */
  text: string;
  /** Translation key of the title bar of the card. The label of the field when absent. */
  title?: string;
  /** Interpolation values for `text`, for an explanation that mentions a value only known at runtime. */
  params?: Record<string, unknown>;
}

interface BaseFormField {
  name: string;
  label: string;
  icon?: AppIconName;
  required?: boolean;
  readonly?: boolean;
  colSpan?: number;
  defaultValue?: unknown;
  dataCy?: string;
  /** Translation key for a short line under the control explaining what the field does. Use it when
   * the label alone cannot carry the meaning — two adjacent editors whose difference is semantic, say. */
  hint?: string;
  /** Interpolation values for `hint`, for a hint that mentions a value only known at runtime. */
  hintParams?: Record<string, unknown>;
  /** A longer explanation. When set, a small "?" icon sits right of the label and shows it as a tooltip card on hover/focus.
   * A string is the translation key of the text; an object adds a title of its own and interpolation values. */
  help?: string | HelpTooltip;
  /** Extra validators merged with the ones `buildFormGroup` derives automatically (e.g. required, code-language checks). */
  validators?: ValidatorFn[];
  /** Maps a validator error key (e.g. 'email', 'maxlength', or a custom key set via `setErrors`)
   * to the i18n key shown under the field once it's touched+invalid. 'required' always shows
   * the shared `FORMS._required` message regardless of this map. */
  errorMessages?: Record<string, string>;
  /** A problem judged outside the control (by the model that owns the form, or by the server): its message, or nothing when there is none.
   * It is shown once the control is touched (the user left it, or the form was sent), and before the errors of the validators. */
  externalError?: () => string | null | undefined;
}

interface TextBaseFormField extends BaseFormField {
  maxLength?: number;
  placeholder?: string;
}

export interface StringFormField extends TextBaseFormField {
  type: 'string';
  /** Defaults to 'text'; use 'password' to mask sensitive values like SMTP credentials. */
  inputType?: 'text' | 'password';
  /** The `autocomplete` of the input. A password that is not the user's own (SMTP credentials) uses 'new-password', so the browser does not fill
   * it in with the one it has saved for the site. */
  autocomplete?: string;
  /** A password field has an eye at its end that shows what was typed in the clear and hides it again. Defaults to true; false takes it off. */
  revealToggle?: boolean;
}

export interface NumberFormField extends BaseFormField {
  type: 'number';
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}

export interface DateFormField extends BaseFormField {
  type: 'date';
  /** Defaults to 'date'; use 'datetime-local' when the time of day matters too. */
  inputType?: 'date' | 'datetime-local';
  min?: string;
  max?: string;
}

/** A prefix-dropdown (country calling code) + national-number input, combined into a
 * single dialable string value (e.g. "+34612345678") — same shape callers used to build
 * by hand as `phonePrefix.code + telephoneNumber`. */
export interface PhoneNumberFormField extends BaseFormField {
  type: 'phoneNumber';
  /** i18n key of the hint shown in the number box while it is empty. */
  placeholder?: string;
}

export interface SelectOption {
  value: unknown;
  label: string;
  /** Rendered under the label in a muted, smaller style — only honored by `app-search-select`. */
  subtitle?: string;
}

export interface SelectableFormField extends BaseFormField {
  type: 'select';
  options: SelectOption[];
  multiple?: boolean;
  /** Renders as a filter-as-you-type search-select instead of a native `<select>`/`multiple-select`. */
  searchable?: boolean;
  /** Only honored when `searchable`: false hides the typing/search, leaving a plain dropdown (still with option subtitles). */
  showSearch?: boolean;
  placeholder?: string;
  /** Only honored when `searchable` — shows a "Create '<query>'" option when nothing matches. */
  allowCreate?: boolean;
  /** Resolves to the option to select on success; rejecting re-shows the create prompt. */
  onCreate?: (query: string) => Promise<SelectOption>;
}

export interface BooleanFormField extends BaseFormField {
  type: 'boolean';
  /** Drawn as the segmented toggle that the portal uses for a choice between two views (a sunken track with the chosen half raised), instead of the fully rounded one: for a filter that sits beside other controls. */
  squared?: boolean;
}

/** Pill/bubble-style single-choice selector — same shape as `SelectableFormField` but rendered
 * as a row of clickable bubbles instead of a `<select>`. */
export interface BubbleSelectFormField extends BaseFormField {
  type: 'bubbleSelect';
  options: SelectOption[];
}

/** One card of an `optionCards` field. `label`, `description` and `badge` are i18n keys; `icon` is a name from the button icon registry. */
export interface OptionCardOption {
  value: unknown;
  label: string;
  description?: string;
  badge?: string;
  icon?: string;
  /** Cannot be chosen; shown dimmed. */
  disabled?: boolean;
  /** i18n key of a short line under the description, for what needs saying about this card alone (why it is disabled, say). */
  note?: string;
  /** Overrides the `data-cy` the card gets from the group (`<group>-<value>`). */
  dataCy?: string;
}

/** Single-choice selector shown as cards (icon, title, badge, description and a radio mark). Use it for a few options that are
 * really different things, where a dropdown would hide what each one means. */
export interface OptionCardsFormField extends BaseFormField {
  type: 'optionCards';
  options: OptionCardOption[];
  /** Cards side by side from the small breakpoint up (one column below it). Defaults to 2. */
  columns?: 1 | 2 | 3;
}

export interface MarkdownTextareaFormField extends TextBaseFormField {
  type: 'markdownTextarea';
  rows?: number;
}

export interface TextareaFormField extends TextBaseFormField {
  type: 'textarea';
  rows?: number;
}

export interface StatusPickerOption {
  value: string;
  label: string;
  activeClass: string;
  dataCy?: string;
  /** Other wire values this step should also render as "active" for — e.g. the
   * "Deleted" step also lights up for the legacy 'Obsolete' value, since they
   * share the same display label but Obsolete is no longer a pickable target. */
  matchValues?: string[];
}

export interface StatusPickerFormField extends BaseFormField {
  type: 'statusPicker';
  options: StatusPickerOption[];
}

/** Full backend `lifecycleStatus` wire vocabulary. Obsolete is a legacy value
 * some old records still carry; it's excluded from SELECTABLE_LIFECYCLE_STATUSES
 * below since it's no longer offered as a target, but a status-picker step can
 * still match it via `matchValues` (see buildLifecycleStatusOptions). */
export type LifecycleStatus = 'Active' | 'Launched' | 'Retired' | 'Obsolete';

const SELECTABLE_LIFECYCLE_STATUSES = ['Active', 'Launched', 'Retired'] as const;

const LIFECYCLE_STATUS_ACTIVE_CLASSES: Record<LifecycleStatus, string> = {
  Active: 'text-info',
  Launched: 'text-success',
  Retired: 'text-danger',
  Obsolete: 'text-content-secondary',
};

export function buildLifecycleStatusOptions(dataCyPrefix = '', disabledStatuses: string[] = []): StatusPickerOption[] {
  return SELECTABLE_LIFECYCLE_STATUSES
    .filter(status => !disabledStatuses.includes(status))
    .map(status => ({
      value: status,
      label: lifecycleStatusLabel(status),
      activeClass: LIFECYCLE_STATUS_ACTIVE_CLASSES[status],
      dataCy: `${dataCyPrefix}${status}`,
      matchValues: status === 'Retired' ? ['Retired', 'Obsolete'] : undefined,
    }));
}

export interface MultiValueStringFormField extends TextBaseFormField {
  type: 'multiValueString';
  addLabel?: string;
  /** What each value is typed with: text by default; 'number' or 'date' for values that have to be one. The values are kept as text. */
  inputType?: 'text' | 'number' | 'date';
}

export interface UnitValueFormField extends BaseFormField {
  type: 'unitValue';
  addLabel?: string;
  valuePlaceholder?: string;
  unitPlaceholder?: string;
}

export interface RangeValueFormField extends BaseFormField {
  type: 'rangeValue';
  fromPlaceholder?: string;
  toPlaceholder?: string;
  unitPlaceholder?: string;
  setLabel?: string;
}

/** A single numeric value picked from within a fixed [min, max] band via a range
 * slider — unlike a free number input, the spec already pins the bounds, so
 * there's nothing else for the user to type. */
export interface SliderFormField extends BaseFormField {
  type: 'slider';
  min: number;
  max: number;
  step?: number;
  /** Shown next to the current value, e.g. "GB". */
  unit?: string;
}

export interface TableFormField extends BaseFormField {
  type: 'table';
  columns: TableColumn[];
  items: unknown[];
  multiple?: boolean;
  /** When provided, rows for which this returns false are disabled (no toggle, no row click). */
  // A method, so that a function of the rows of the caller fits (the table only calls it with its own rows)
  isSelectable?(item: unknown): boolean;
}

export interface PaginatedTableFormField extends BaseFormField {
  type: 'paginatedTable';
  columns: TableColumn[];
  fetchPage: (params: PageRequest) => Promise<PageResult<unknown>>;
  multiple?: boolean;
  pageSizeOptions?: number[];
  defaultSort?: TableSort;
  /** When provided, rows for which this returns false are disabled (no toggle, no row click). */
  // A method, so that a function of the rows of the caller fits (the table only calls it with its own rows)
  isSelectable?(item: unknown): boolean;
}

export type CodeLanguage = 'json' | 'yaml' | 'typescript' | 'javascript';
export type CodeTheme = 'auto' | 'oneDark';

export interface CodeFormField extends BaseFormField {
  type: 'code';
  language: CodeLanguage;
  /** Completion source for this editor, e.g. the sibling steps a Blueprint reference may target. */
  completions?: CompletionSource;
  minHeight?: string;
  placeholder?: string;
  lineNumbers?: boolean;
  theme?: CodeTheme;
  /** JSON only: pretty-prints what's pasted when the resulting document is valid JSON; anything else pastes untouched. */
  formatOnPaste?: boolean;
  /** JSON only: shows a Format button, disabled while the content isn't well-formed JSON. */
  formatButton?: boolean;
}

/** An ODRL policy as JSON text, editable raw or through the visual ODRL policy editor. */
export interface OdrlPolicyFormField extends BaseFormField {
  type: 'odrlPolicy';
  /** The lines the editor starts with. */
  rows?: number;
  /** The most the editor grows before it scrolls inside (a CSS length); 24rem by default. */
  maxHeight?: string;
  /** Offers the predefined policies to load into the field. */
  predefined?: boolean;
  /** Whether the policy is installed at the PAP of the marketplace itself (the dataset of an uploaded file), so that what the field reads and asks of the
   * PAPs (the predefined policies, the mappings, the validation) is the marketplace's own, not the one of the organisation's contract management. */
  local?: () => boolean;
  placeholder?: string;
}

export interface AttachmentFormField extends BaseFormField {
  type: 'attachment';
  /** File type filter, e.g. "image/*" or ".pdf,.docx". Defaults to any file. */
  accept?: string;
  multiple?: boolean;
  maxFileSize?: number;
  dropLabel?: string;
  selectLabel?: string;
  /** Don't upload on pick: the value carries the `File` for the caller to send on save. */
  deferUpload?: boolean;
  /** With `deferUpload`, the picked file can be read, raw, before it is sent: for text files. */
  previewable?: boolean;
}

export type FormField = StringFormField | NumberFormField | DateFormField | PhoneNumberFormField | SelectableFormField | BooleanFormField | BubbleSelectFormField | OptionCardsFormField | MarkdownTextareaFormField | TextareaFormField | StatusPickerFormField | MultiValueStringFormField | UnitValueFormField | RangeValueFormField | SliderFormField | TableFormField | PaginatedTableFormField | CodeFormField | AttachmentFormField | OdrlPolicyFormField;
