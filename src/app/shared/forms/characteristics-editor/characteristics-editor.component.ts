
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { faXmark } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { TableColumn } from 'src/app/models/table-column.model';
import { v4 as uuidv4 } from 'uuid';
import { BadgeStatus } from '../../badge/badge.component';
import { ButtonComponent } from '../../button/button.component';
import { ModalComponent } from '../../modal/modal.component';
import { TruncateValuePipe } from '../../pipes/truncate-value.pipe';
import { CharValueType } from '../characteristic-value-spec/characteristic-value-spec-form.component';
import { CharacteristicRole, configurableOf } from '../spec-characteristics/spec-characteristics';
import { CharacteristicFormValue, SpecificationCharacteristicFormComponent } from '../specification-characteristic/specification-characteristic-form.component';
import { TableInputComponent } from '../table-input/table-input.component';

import { AlertComponent } from 'src/app/shared/alert/alert.component';
export interface CharacteristicItem extends CharacteristicFormValue {
  id?: string;
}

@Component({
    selector: 'app-characteristics-editor',
    imports: [AlertComponent, TranslatePipe, TableInputComponent, SpecificationCharacteristicFormComponent, ButtonComponent, ModalComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './characteristics-editor.component.html'
})
export class CharacteristicsEditorComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  @Input() characteristics: CharacteristicItem[] = [];
  @Input() supportedTypes: CharValueType[] = [];
  @Input() readonly = false;
  /** Which of the two lists of a product specification this edits. Set, it decides if what is written is configurable, so the seller is not asked
   * and the column is not shown; left out, the seller says it for each characteristic. */
  @Input() role?: CharacteristicRole;
  /** The names the list next to this one already has: a name is one for the whole specification. */
  @Input() otherNames: string[] = [];
  @Output() characteristicsChange = new EventEmitter<CharacteristicItem[]>();

  showForm = false;
  editingChar: CharacteristicItem | null = null;
  currentChar: CharacteristicFormValue | null = null;
  errorMessage = '';
  showError = false;


  private readonly truncateValuePipe = new TruncateValuePipe();

  /** The text of the editor for what it edits: metadata has its own words, and anything else is a configuration option. */
  text(what: 'none' | 'new' | 'edit' | 'save'): string {
    const metadata = this.role === 'metadata';
    switch (what) {
      case 'none': return metadata ? 'CHAR_SPEC._no_metadata' : 'CHAR_SPEC._no_chars';
      case 'new': return metadata ? 'CHAR_SPEC._new_metadata' : 'CHAR_SPEC._new_char';
      case 'edit': return metadata ? 'CHAR_SPEC._edit_metadata' : 'CHAR_SPEC._edit_char';
      case 'save': return metadata ? 'CHAR_SPEC._save_metadata' : 'CHAR_SPEC._save_char';
    }
  }

  /** What the role fixes for the flag, or nothing when the seller chooses it. */
  get lockedConfigurable(): boolean | undefined {
    return this.role ? configurableOf(this.role) : undefined;
  }

  get canSave(): boolean {
    return !!this.currentChar?.name?.trim() &&
      ((this.currentChar?.values?.length ?? 0) > 0 || !!this.currentChar?.configurable);
  }

  /** Shown above Save while editing: a configurable characteristic left with no
   * predefined values is filled in freely by whoever orders the offering, not
   * picked from a list — worth calling out since nothing else in the form says so. */
  get showFreeValueBanner(): boolean {
    return !!this.currentChar?.configurable && (this.currentChar?.values?.length ?? 0) === 0;
  }

  get columns(): TableColumn[] {
    const cols: TableColumn[] = [
      {
        header: 'CHAR_SPEC._char_name', getValue: (c: CharacteristicItem) => c.name,
        cellClass: (c: CharacteristicItem) => this.hasLongWord(c.name, 20) ? 'break-all' : 'break-words',
      },
      {
        header: 'CHAR_SPEC._description', getValue: (c: CharacteristicItem) => c.description,
        cellClass: (c: CharacteristicItem) => this.hasLongWord(c.description, 20) ? 'break-all' : 'break-words',
        hideOnMobile: true,
      },
      {
        header: 'CHAR_SPEC._values', getValue: (c: CharacteristicItem) => this.formatValues(c),
        cellClass: () => 'break-all',
      },
    ];
    if (!this.role) {
      cols.push({
        header: 'CHAR_SPEC._configurable', type: 'status-badge', width: 'w-32',
        getValue: (c: CharacteristicItem) => c.configurable ? '_yes' : '_no',
        getStatus: (c: CharacteristicItem): BadgeStatus => c.configurable ? 'success' : 'danger',
      });
    }
    if (!this.readonly) {
      cols.push({
        header: 'CHAR_SPEC._actions', type: 'actions', width: 'w-24',
        actions: [{
          icon: faXmark, tooltip: '_delete', dataCy: 'deleteChar',
          buttonClass: 'bg-red-500 hover:bg-red-600 focus:ring-red-300 text-white',
          onClick: (c: CharacteristicItem) => this.deleteChar(c),
        }],
      });
    }
    return cols;
  }

  onRowClick(item: CharacteristicItem): void {
    if (this.readonly) return;
    this.editingChar = item;
    this.showForm = true;
  }

  onFormChange(value: CharacteristicFormValue): void {
    this.currentChar = value;
  }

  save(): void {
    if (!this.currentChar?.name) return;
    const duplicate = this.characteristics.find(c => c.name === this.currentChar!.name && c !== this.editingChar)
      || this.otherNames.includes(this.currentChar.name);
    if (duplicate) {
      this.errorMessage = 'CHAR_SPEC._duplicate_name';
      this.showError = true;
      this.cdr.markForCheck();
      setTimeout(() => {
        this.showError = false;
        this.cdr.markForCheck();
      }, 3000);
      return;
    }

    const item: CharacteristicItem = {
      // The charging backend matches price-plan profiles against characteristic ids,
      // so every characteristic needs one from the moment it's created.
      id: this.editingChar?.id ?? `urn:ngsi-ld:characteristic:${uuidv4()}`,
      name: this.currentChar.name,
      description: this.currentChar.description ?? '',
      configurable: this.lockedConfigurable ?? this.currentChar.configurable,
      valueType: this.currentChar.valueType,
      values: this.currentChar.values,
      schemaLocation: this.currentChar.schemaLocation,
    };

    let updated: CharacteristicItem[];
    if (this.editingChar != null) {
      const index = this.characteristics.indexOf(this.editingChar);
      updated = [...this.characteristics];
      if (index !== -1) updated[index] = item;
    } else {
      updated = [...this.characteristics, item];
    }
    this.characteristicsChange.emit(updated);
    this.cancel();
  }

  deleteChar(item: CharacteristicItem): void {
    if (this.editingChar === item) this.cancel();
    this.characteristicsChange.emit(this.characteristics.filter(c => c !== item));
  }

  cancel(): void {
    this.currentChar = null;
    this.editingChar = null;
    this.showForm = false;
  }

  private formatValues(c: CharacteristicItem): string {
    return (c.values ?? [])
      .map((v: any) => {
        if (v.value !== undefined && v.value !== null) {
          return v.unitOfMeasure ? `${this.truncateValuePipe.transform(v.value)} (${v.unitOfMeasure})` : this.truncateValuePipe.transform(v.value);
        }
        return `${v.valueFrom} - ${v.valueTo} (${v.unitOfMeasure})`;
      })
      .join(', ');
  }

  private hasLongWord(str: string | undefined, threshold = 20): boolean {
    return str ? str.split(/\s+/).some(word => word.length > threshold) : false;
  }
}
