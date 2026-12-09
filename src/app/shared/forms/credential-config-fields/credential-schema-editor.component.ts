import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { SelectOption } from 'src/app/models/formFields/form-field.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { SearchSelectComponent } from 'src/app/shared/search-select/search-select.component';
import { CREDENTIAL_FORMATS, defaultBasePath, isValidBasePath, SchemaNode } from './credential-schema';
import { CredentialSchemaTreeComponent } from './credential-schema-tree.component';

/** What describes a credential: its format, where the paths start and the tree of its claims. */
export interface CredentialDescription {
  format: string;
  /** Empty while it is the one of the format. */
  basePath: string;
  schema: SchemaNode[];
}

/**
 * The description of the credential: the format, the tree of its claims and, apart, where the paths start. The claims that the
 * configuration asks for are chosen on this tree, so that their paths are not typed. The tree is edited in place and the whole
 * description is sent up with every change; the one who owns it writes it down.
 */
@Component({
  selector: 'app-credential-schema-editor',
  standalone: true,
  imports: [TranslateModule, ButtonComponent, CredentialSchemaTreeComponent, SearchSelectComponent],
  templateUrl: './credential-schema-editor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CredentialSchemaEditorComponent implements OnChanges {
  @Input() format = '';
  /** Empty when the paths start where the format says. */
  @Input() basePath = '';
  @Input({ required: true }) schema!: SchemaNode[];
  @Output() changed = new EventEmitter<CredentialDescription>();

  /** The formats, each with what it is: the name is the one of the format and the description says what the claims of the path are. */
  readonly formatOptions: SelectOption[] = [
    { value: '', label: 'CREDENTIAL_CONFIGS._format_none', subtitle: 'CREDENTIAL_CONFIGS._format_none_desc' },
    ...CREDENTIAL_FORMATS.map((format) => ({
      value: format.id,
      label: format.id,
      subtitle: `CREDENTIAL_CONFIGS._format_desc_${format.id.replace(/[^a-z0-9]/gi, '_')}`,
    })),
  ];
  /** What is typed in the base path: it is only sent up when it is a path that can start from the claims. */
  baseDraft = '';

  ngOnChanges(): void {
    this.baseDraft = this.basePath || defaultBasePath(this.format);
  }

  get baseInvalid(): boolean {
    return !isValidBasePath(this.baseDraft);
  }

  /** Whether the paths start somewhere else than the format says: the claims that are asked for would not find what they mean. */
  get baseIsCustom(): boolean {
    return !this.baseInvalid && this.baseDraft.trim() !== defaultBasePath(this.format);
  }

  setFormat(format: string): void {
    // A base path that was not changed follows the format (it is empty); one that was changed stays
    this.send({ format, basePath: this.basePath, schema: this.schema });
  }

  setBase(value: string): void {
    this.baseDraft = value;
    if (this.baseInvalid) return;
    const base = value.trim();
    this.send({ format: this.format, basePath: base === defaultBasePath(this.format) ? '' : base, schema: this.schema });
  }

  restoreBase(): void {
    this.baseDraft = defaultBasePath(this.format);
    this.send({ format: this.format, basePath: '', schema: this.schema });
  }

  onTree(): void {
    this.send({ format: this.format, basePath: this.basePath, schema: this.schema });
  }

  private send(description: CredentialDescription): void {
    this.changed.emit(description);
  }
}
