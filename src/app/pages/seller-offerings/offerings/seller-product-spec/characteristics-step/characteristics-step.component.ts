import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { CharValueType } from 'src/app/shared/forms/characteristic-value-spec/characteristic-value-spec-form.component';
import { CharacteristicItem, CharacteristicsEditorComponent } from 'src/app/shared/forms/characteristics-editor/characteristics-editor.component';
import { CharacteristicRole } from 'src/app/shared/forms/spec-characteristics/spec-characteristics';
import { DATA_SPACE_CHARACTERISTIC_TYPES } from '../product-spec-characteristics';

/** A step of the product specification form that edits one of the two lists of characteristics: the metadata, or the configuration options. The
 * options step also has the table of the data space configuration, as a list of its own. */
@Component({
    selector: 'app-characteristics-step',
    imports: [TranslateModule, CharacteristicsEditorComponent],
    host: { class: 'flex flex-col gap-5' },
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <div [attr.data-cy]="role === 'metadata' ? 'specMetadata' : 'specConfigurationOptions'" class="flex flex-col gap-5">
      <div>
        <h2 class="text-2xl font-bold text-content">{{ (role === 'metadata' ? 'CHAR_SPEC._metadata_step_title' : 'CHAR_SPEC._step_title') | translate }}</h2>
        <p class="text-sm text-content-muted mt-2">{{ (role === 'metadata' ? 'CHAR_SPEC._metadata_step_subtitle' : 'CHAR_SPEC._step_subtitle') | translate }}</p>
      </div>
      <app-characteristics-editor [characteristics]="items" [role]="role" [otherNames]="otherNames" [supportedTypes]="supportedTypes"
        (characteristicsChange)="itemsChange.emit($event)" />
      @if (role === 'options' && dataspace) {
      <div class="flex flex-col gap-4 pt-4 border-t border-line" data-cy="dataspaceConfiguration">
        <div>
          <h3 class="text-xl font-bold text-content">{{ 'CREATE_PROD_SPEC._dataspace_configuration' | translate }}</h3>
          <p class="text-sm text-content-muted mt-2">{{ 'CREATE_PROD_SPEC._dataspace_configuration_desc' | translate }}</p>
        </div>
        <app-characteristics-editor [characteristics]="dataspaceItems" [otherNames]="dataspaceOtherNames" [supportedTypes]="dataspaceTypes"
          (characteristicsChange)="dataspaceChange.emit($event)" />
      </div>
      }
    </div>
  `
})
export class CharacteristicsStepComponent {
  @Input({ required: true }) role!: CharacteristicRole;
  @Input() items: CharacteristicItem[] = [];
  /** The names of the other list: a name is one for the whole product specification. */
  @Input() otherNames: string[] = [];
  /** The product of a dataset or an API has no switches (boolean characteristics). */
  @Input() kindMode = false;
  /** The step shows the table of the data space configuration. */
  @Input() dataspace = false;
  @Input() dataspaceItems: CharacteristicItem[] = [];
  @Input() dataspaceOtherNames: string[] = [];
  @Output() itemsChange = new EventEmitter<CharacteristicItem[]>();
  @Output() dataspaceChange = new EventEmitter<CharacteristicItem[]>();

  readonly dataspaceTypes = DATA_SPACE_CHARACTERISTIC_TYPES as CharValueType[];

  get supportedTypes(): CharValueType[] {
    return this.kindMode ? ['string', 'number', 'range', 'object'] : ['string', 'number', 'range', 'boolean', 'object'];
  }
}
