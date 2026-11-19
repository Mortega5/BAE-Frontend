import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { CharacteristicItem, CharacteristicsEditorComponent } from '../characteristics-editor/characteristics-editor.component';
import { itemsToMetadata, METADATA_VALUE_TYPES, metadataToItems } from './spec-metadata';

/** The content of the metadata step of a dataset or an API optional characteristics that describe it. It is given the ones the seller can edit (the
 * characteristics the kind keeps are not part of them) and says the new ones when they change. */
@Component({
  selector: 'app-spec-metadata',
  standalone: true,
  imports: [TranslateModule, CharacteristicsEditorComponent],
  template: `
    <div class="flex flex-col gap-5" data-cy="specMetadata">
      <div>
        <h2 class="text-2xl font-bold text-content">{{ 'METADATA._step_title' | translate }}</h2>
        <p class="text-sm text-content-muted mt-2">{{ 'METADATA._step_subtitle' | translate }}</p>
      </div>
      <app-characteristics-editor [characteristics]="items" [supportedTypes]="valueTypes" [metadata]="true" (characteristicsChange)="onChange($event)" />
    </div>
  `,
})
export class SpecMetadataComponent {
  readonly valueTypes = METADATA_VALUE_TYPES;
  items: CharacteristicItem[] = [];
  /** What this component last said: the parent gives it back, and it is not read again. */
  private lastEmitted?: any[];

  @Input() set metadata(value: any[] | undefined) {
    if (value === this.lastEmitted) return;
    this.items = metadataToItems(value ?? []);
  }
  @Output() metadataChange = new EventEmitter<any[]>();

  onChange(items: CharacteristicItem[]): void {
    this.items = items;
    this.lastEmitted = itemsToMetadata(items);
    this.metadataChange.emit(this.lastEmitted);
  }
}
