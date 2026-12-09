import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { defaultBasePath, isValidBasePath, SchemaNode } from './credential-schema';
import { CredentialSchemaTreeComponent } from './credential-schema-tree.component';

/** What describes a credential: its format, where the paths start and the tree of its claims. */
export interface CredentialDescription {
  format: string;
  /** Empty while it is the one of the format. */
  basePath: string;
  schema: SchemaNode[];
}

/**
 * The description of the credential: the tree of its fields and, apart, where the paths start. The requirements that the
 * configuration asks for are chosen on this tree, so that their paths are not typed. The format is chosen elsewhere and only read here,
 * since it decides which names the tree can take. The tree is edited in place and the whole description is sent up with every change;
 * the one who owns it writes it down.
 */
@Component({
  selector: 'app-credential-schema-editor',
  standalone: true,
  imports: [TranslateModule, ButtonComponent, CredentialSchemaTreeComponent],
  templateUrl: './credential-schema-editor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CredentialSchemaEditorComponent implements OnChanges {
  /** Read only: it is chosen with the type of the credential. */
  @Input() format = '';
  /** Empty when the paths start where the format says. */
  @Input() basePath = '';
  @Input({ required: true }) schema!: SchemaNode[];
  /**
   * Whether the base path can be changed. Off: every format starts where it says (`$` in all of them today) and the block is not drawn;
   * a base path that a configuration already has is kept and used. Turning it on is all it takes to edit it.
   */
  @Input() basePathEditable = false;
  @Output() changed = new EventEmitter<CredentialDescription>();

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
