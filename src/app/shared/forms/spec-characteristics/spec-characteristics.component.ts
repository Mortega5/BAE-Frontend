import type { ProductSpecificationCharacteristic } from 'src/app/models/tmf/product-catalog';
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CharacteristicItem, CharacteristicsEditorComponent } from '../characteristics-editor/characteristics-editor.component';
import { CharacteristicRole, characteristicsToItems, configurableOf, hasCharacteristicRole, itemsToCharacteristics, METADATA_VALUE_TYPES, ofRole } from './spec-characteristics';

/** The content of a step that edits the metadata or the configuration options (the `role`) of the product of a dataset or an API. It is given all the
 * characteristics the seller edits and says all of them when they change: it shows only the ones of its role and passes the others through untouched,
 * so two of these, one for each role, edit the same list. */
@Component({
    selector: 'app-spec-characteristics',
    imports: [TranslatePipe, CharacteristicsEditorComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="flex flex-col gap-5" data-cy="specMetadata">
      <div>
        <h2 class="text-2xl font-bold text-content">{{ titleKey | translate }}</h2>
        <p class="text-sm text-content-muted mt-2">{{ subtitleKey | translate }}</p>
      </div>
      <app-characteristics-editor [characteristics]="items" [supportedTypes]="valueTypes" [role]="role" [otherNames]="otherNames"
        (characteristicsChange)="onChange($event)" />
    </div>
  `
})
export class SpecCharacteristicsComponent {
  readonly valueTypes = METADATA_VALUE_TYPES;
  items: CharacteristicItem[] = [];
  otherNames: string[] = [];
  private all: ProductSpecificationCharacteristic[] = [];
  private _role: CharacteristicRole = 'metadata';
  /** What this component last said: the parent gives it back, and it is not read again. */
  private lastEmitted?: ProductSpecificationCharacteristic[];

  @Input() set role(value: CharacteristicRole) {
    this._role = value;
    this.load(this.all);
  }
  get role(): CharacteristicRole {
    return this._role;
  }

  @Input() set characteristics(value: ProductSpecificationCharacteristic[] | undefined) {
    if (value === this.lastEmitted) return;
    this.load(value ?? []);
  }
  @Output() characteristicsChange = new EventEmitter<ProductSpecificationCharacteristic[]>();

  get titleKey(): string {
    return this._role === 'metadata' ? 'CHAR_SPEC._metadata_step_title' : 'CHAR_SPEC._step_title';
  }

  get subtitleKey(): string {
    return this._role === 'metadata' ? 'CHAR_SPEC._metadata_step_subtitle' : 'CHAR_SPEC._step_subtitle';
  }

  private load(all: ProductSpecificationCharacteristic[]): void {
    this.all = all;
    const role = this._role;
    this.items = characteristicsToItems(ofRole(all, role)).map(item => ({ ...item, configurable: configurableOf(role) }));
    this.otherNames = all.filter(c => !hasCharacteristicRole(c, role)).map(c => c.name!);
  }

  onChange(items: CharacteristicItem[]): void {
    this.items = items;
    const role = this._role;
    this.lastEmitted = [...this.all.filter(c => !hasCharacteristicRole(c, role)), ...itemsToCharacteristics(items)];
    this.all = this.lastEmitted;
    this.characteristicsChange.emit(this.lastEmitted);
  }
}
