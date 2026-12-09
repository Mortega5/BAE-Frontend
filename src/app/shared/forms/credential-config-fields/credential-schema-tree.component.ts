import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { hasRole, NodeProblem, nodeProblem, SCHEMA_NODE_TYPES, SchemaNode, SchemaNodeType, SchemaShape } from './credential-schema';

/** The types a field that is not the `roles` of the credential can have: `role` is only offered at the top level, and once. */
const PLAIN_TYPES = SCHEMA_NODE_TYPES.filter((type) => type !== 'role');

/** The name that the `role` shortcut takes: it stands for the `roles` of the credential. */
export const ROLE_NODE_NAME = 'roles';

/**
 * The fields of a credential as a tree that is edited in place: each one has a name and a type, an object has fields of its own, and a
 * list has the type of its elements (which can be an object, or another list). It changes the list it is given and says so with
 * `changed`; the one who owns the list writes it down. It uses itself for the fields of an object.
 */
@Component({
  selector: 'app-credential-schema-tree',
  standalone: true,
  imports: [NgTemplateOutlet, TranslateModule, ButtonComponent],
  templateUrl: './credential-schema-tree.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CredentialSchemaTreeComponent {
  @Input({ required: true }) nodes!: SchemaNode[];
  /** The format of the credential, which reserves some names at the top level. */
  @Input() format = '';
  /** The top level is where the claims of the credential are: the `role` shortcut is offered there only. */
  @Input() topLevel = false;
  @Output() changed = new EventEmitter<void>();

  readonly plainTypes = PLAIN_TYPES;

  /** The types that a field can be changed to: `role` only at the top level, and when no other field is one. */
  typesFor(node: SchemaNode): readonly SchemaNodeType[] {
    return this.topLevel && (node.type === 'role' || !hasRole(this.nodes)) ? SCHEMA_NODE_TYPES : PLAIN_TYPES;
  }

  /** Whether `role` can be added: only once, and not where a field already has the name that it takes. */
  get canAddRole(): boolean {
    return this.topLevel && !hasRole(this.nodes) && !this.nodes.some((node) => node.name === ROLE_NODE_NAME);
  }

  problem(node: SchemaNode): NodeProblem | undefined {
    return nodeProblem(this.format, this.nodes, node, this.topLevel);
  }

  add(): void {
    this.nodes.push({ name: '', type: 'string' });
    this.changed.emit();
  }

  addRole(): void {
    this.nodes.push({ name: ROLE_NODE_NAME, type: 'role' });
    this.changed.emit();
  }

  remove(index: number): void {
    this.nodes.splice(index, 1);
    this.changed.emit();
  }

  rename(node: SchemaNode, name: string): void {
    node.name = name;
    this.changed.emit();
  }

  /** Changes what a field (or the elements of a list) is, keeping what the new type has in common and dropping the rest. */
  retype(shape: SchemaShape, type: string): void {
    const next = type as SchemaNodeType;
    shape.type = next;
    if (next === 'object') {
      shape.children = shape.children ?? [];
      delete shape.items;
    } else if (next === 'array') {
      shape.items = shape.items ?? { type: 'string' };
      delete shape.children;
    } else {
      delete shape.children;
      delete shape.items;
    }
    if (next === 'role') (shape as SchemaNode).name = ROLE_NODE_NAME;
    this.changed.emit();
  }
}
