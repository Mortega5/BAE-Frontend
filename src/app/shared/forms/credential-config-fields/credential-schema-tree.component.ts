import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { SelectOption } from 'src/app/models/formFields/form-field.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { SearchSelectComponent } from 'src/app/shared/search-select/search-select.component';
import { hasRole, NodeProblem, nodeProblem, SCHEMA_NODE_TYPES, SchemaNode, SchemaNodeType, SchemaShape } from './credential-schema';

/** The types a field that is not the `roles` of the credential can have: `role` is only offered at the top level, and once. */
const PLAIN_TYPES = SCHEMA_NODE_TYPES.filter((type) => type !== 'role');

/** A type to choose, with what it is: the name, and a line that says what the field holds. */
const optionOf = (type: SchemaNodeType): SelectOption => ({
  value: type,
  label: `CREDENTIAL_CONFIGS._type_${type}`,
  subtitle: `CREDENTIAL_CONFIGS._type_desc_${type}`,
});
const ALL_OPTIONS = SCHEMA_NODE_TYPES.map(optionOf);
const PLAIN_OPTIONS = PLAIN_TYPES.map(optionOf);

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
  imports: [NgTemplateOutlet, TranslatePipe, ButtonComponent, SearchSelectComponent],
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

  /** The fields whose children are hidden: only the view, it is not part of the description. */
  private readonly collapsed = new Set<SchemaNode>();

  /** The types of the elements of a list: any but `role`. */
  readonly plainOptions = PLAIN_OPTIONS;

  /** The types that a field can be changed to: `role` only at the top level, and when no other field is one. */
  typesFor(node: SchemaNode): SelectOption[] {
    return this.topLevel && (node.type === 'role' || !hasRole(this.nodes)) ? ALL_OPTIONS : PLAIN_OPTIONS;
  }

  /** A field has something to hide when it is an object or a list. */
  canCollapse(node: SchemaNode): boolean {
    return node.type === 'object' || node.type === 'array';
  }

  isCollapsed(node: SchemaNode): boolean {
    return this.collapsed.has(node);
  }

  toggle(node: SchemaNode): void {
    if (!this.collapsed.delete(node)) this.collapsed.add(node);
  }

  problem(node: SchemaNode): NodeProblem | undefined {
    return nodeProblem(this.format, this.nodes, node, this.topLevel);
  }

  add(): void {
    this.nodes.push({ name: '', type: 'string' });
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
  retype(shape: SchemaShape, type: unknown): void {
    // The select emits `unknown` (an array when it is multiple); these ones are single, so anything but a string is ignored
    if (typeof type !== 'string') return;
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
