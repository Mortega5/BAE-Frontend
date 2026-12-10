import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { TranslatePipe } from '@ngx-translate/core';
import { IconCategory, POPULAR_ICON_CATEGORIES } from 'src/app/config/popular-icons';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { MarkdownTextareaComponent } from 'src/app/shared/forms/markdown-textarea/markdown-textarea.component';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { SpecContentItem, SpecContentItemType, buildSpecContentItemColumns } from 'src/app/pages/seller-offerings/offerings/seller-product-spec/spec-content-item-columns';
import { ProductDetails } from './product-details.utils';

interface DetailSection {
  type: SpecContentItemType;
  list: 'keyFeatures' | 'businessBenefits' | 'useCases';
  title: string;
  add: string;
  empty: string;
  addCy: string;
}

/** Edits the structured product details: how it works, key features, business benefits and use cases. It edits the given object in place. */
@Component({
    selector: 'app-product-details-form',
    imports: [CommonModule, FormsModule, TranslatePipe, FaIconComponent, ButtonComponent, MarkdownTextareaComponent, TableInputComponent, ModalComponent],
    templateUrl: './product-details-form.component.html'
})
export class ProductDetailsFormComponent {
  @Input({ required: true }) details!: ProductDetails;
  /** Emits whenever the seller changes something, so the host can tell the form is dirty. */
  @Output() changed = new EventEmitter<void>();

  readonly sections: DetailSection[] = [
    { type: 'feature', list: 'keyFeatures', title: 'CREATE_PROD_SPEC._key_features', add: 'CREATE_PROD_SPEC._add_key_feature', empty: 'CREATE_PROD_SPEC._no_key_features', addCy: 'addKeyFeature' },
    { type: 'benefit', list: 'businessBenefits', title: 'CREATE_PROD_SPEC._business_benefits', add: 'CREATE_PROD_SPEC._add_business_benefit', empty: 'CREATE_PROD_SPEC._no_business_benefits', addCy: 'addBusinessBenefit' },
    { type: 'usecase', list: 'useCases', title: 'CREATE_PROD_SPEC._use_cases', add: 'CREATE_PROD_SPEC._add_use_case', empty: 'CREATE_PROD_SPEC._no_use_cases', addCy: 'addUseCase' },
  ];
  readonly columns = {
    feature: this.buildColumns('feature'),
    benefit: this.buildColumns('benefit'),
    usecase: this.buildColumns('usecase'),
  };
  readonly iconCategories: IconCategory[] = POPULAR_ICON_CATEGORIES;
  readonly placeholders = {
    feature: { name: 'CREATE_PROD_SPEC._feature_name_placeholder', desc: 'CREATE_PROD_SPEC._feature_desc_placeholder' },
    benefit: { name: 'CREATE_PROD_SPEC._benefit_name_placeholder', desc: 'CREATE_PROD_SPEC._benefit_desc_placeholder' },
    usecase: { name: 'CREATE_PROD_SPEC._usecase_name_placeholder', desc: 'CREATE_PROD_SPEC._usecase_desc_placeholder' },
  };
  readonly modalTexts = {
    feature: { title: 'CREATE_PROD_SPEC._modal_title_feature', desc: 'CREATE_PROD_SPEC._modal_desc_feature', save: 'CREATE_PROD_SPEC._save_feature' },
    benefit: { title: 'CREATE_PROD_SPEC._modal_title_benefit', desc: 'CREATE_PROD_SPEC._modal_desc_benefit', save: 'CREATE_PROD_SPEC._save_benefit' },
    usecase: { title: 'CREATE_PROD_SPEC._modal_title_usecase', desc: 'CREATE_PROD_SPEC._modal_desc_usecase', save: 'CREATE_PROD_SPEC._save_usecase' },
  };

  itemModal: { type: SpecContentItemType | null; name: string; description: string; icon: string | null; editIdx: number | null } =
    { type: null, name: '', description: '', icon: null, editIdx: null };

  listFor(type: SpecContentItemType): SpecContentItem[] {
    return this.details[this.sections.find(s => s.type === type)!.list];
  }

  itemDescriptionLimit(type: SpecContentItemType | null): number {
    return type === 'usecase' ? 400 : 200;
  }

  openItemModal(type: SpecContentItemType, editIdx: number | null = null): void {
    const existing: SpecContentItem | null = editIdx !== null ? this.listFor(type)[editIdx] : null;
    this.itemModal = { type, name: existing?.name || '', description: existing?.description || '', icon: existing?.icon ?? null, editIdx };
  }

  closeItemModal(): void {
    this.itemModal = { type: null, name: '', description: '', icon: null, editIdx: null };
  }

  selectModalIcon(name: string): void {
    this.itemModal.icon = this.itemModal.icon === name ? null : name;
  }

  saveItemModal(): void {
    const name = (this.itemModal.name || '').trim();
    const type = this.itemModal.type;
    if (!name || !type) return;
    const description = (this.itemModal.description || '').trim();
    const entry: SpecContentItem = type === 'benefit' ? { name, description } : { name, description, icon: this.itemModal.icon };
    // A new array each time: the table is OnPush and does not see a list that changes in place.
    const list = [...this.listFor(type)];
    if (this.itemModal.editIdx !== null) list[this.itemModal.editIdx] = entry;
    else list.push(entry);
    this.setList(type, list);
    this.closeItemModal();
    this.changed.emit();
  }

  removeItem(type: SpecContentItemType, idx: number): void {
    this.setList(type, this.listFor(type).filter((_, i) => i !== idx));
    this.changed.emit();
  }

  private setList(type: SpecContentItemType, list: SpecContentItem[]): void {
    this.details[this.sections.find(s => s.type === type)!.list] = list;
  }

  private buildColumns(type: SpecContentItemType) {
    const indexOf = (item: SpecContentItem) => this.listFor(type).indexOf(item);
    return buildSpecContentItemColumns(type, item => this.openItemModal(type, indexOf(item)), item => this.removeItem(type, indexOf(item)));
  }
}
