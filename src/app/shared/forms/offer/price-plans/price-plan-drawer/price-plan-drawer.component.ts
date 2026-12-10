import { Component, EventEmitter, Input, Output, OnInit, HostListener, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {MarkdownTextareaComponent} from "../../../markdown-textarea/markdown-textarea.component";
import {TranslatePipe} from "@ngx-translate/core";
import { NgClass } from "@angular/common";
import {PriceComponentsTableComponent} from "../price-components-table/price-components-table.component";
import {PriceComponentDrawerComponent} from "../price-component-drawer/price-component-drawer.component";
import {currencies} from "currencies.json";
import {
  ConfigurationProfileDrawerComponent
} from "../configuration-profile-drawer/configuration-profile-drawer.component";
import {TierPricingDrawerComponent} from "../tier-pricing-drawer/tier-pricing-drawer.component";
import {Subject, merge} from "rxjs";
import { takeUntil } from 'rxjs/operators';
import { SelectOption } from 'src/app/models/formFields/form-field.model';
import { SearchSelectComponent } from 'src/app/shared/search-select/search-select.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { DrawerComponent } from 'src/app/shared/drawer/drawer.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import {
  PricePlanCharacteristicsDrawerComponent
} from "../price-plan-characteristics-drawer/price-plan-characteristics-drawer.component";
import { applyCharacteristicConstraints, CharacteristicConstraintValueUse, isChoosableCharacteristic } from "../../../../price-plan-constraint.utils";
import { formatSelectedProfileValue, sameProfileValue } from '../profile-value.util';
import type { ProductSpecification, ProductSpecificationCharacteristic } from 'src/app/models/tmf/product-catalog';
import type { PriceComponent, PricePlan, ProfileRow, ProfileSelection } from '../price-plan.model';
import { PageRequest, PageResult } from 'src/app/models/pagination.model';
import { TableColumn } from 'src/app/models/table-column.model';
import { PaginatedTableComponent } from 'src/app/shared/forms/paginated-table/paginated-table.component';


import { AlertComponent } from 'src/app/shared/alert/alert.component';
/** The ranges priced so far for one range characteristic: the whole range, and for each start the ends of the sub-ranges that begin there. */
interface RangeCoverage {
  totalRange: { from: number; to: number };
  [from: number]: number[];
}

@Component({
    selector: 'app-price-plan-drawer',
    templateUrl: './price-plan-drawer.component.html',
    imports: [
    AlertComponent,
    ReactiveFormsModule,
    TranslatePipe,
    NgClass,
    MarkdownTextareaComponent,
    PriceComponentDrawerComponent,
    PriceComponentsTableComponent,
    ConfigurationProfileDrawerComponent,
    TierPricingDrawerComponent,
    PricePlanCharacteristicsDrawerComponent,
    SearchSelectComponent,
    ButtonComponent,
    DrawerComponent,
    ContentCardComponent,
    PaginatedTableComponent
],
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './price-plan-drawer.component.css'
})
export class PricePlanDrawerComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);


  @Input() formGroup!: FormGroup;  // Receive the parent form
  @Input() prodSpec: ProductSpecification | null = null;  // Access to prodSpec

  @Input() action = 'create';
  @Output() save = new EventEmitter<PricePlan>();
  @Output() closed = new EventEmitter<void>();

  isOpen = false;
  showPriceComponentDrawer = false;
  showConfigurationDrawer = false;
  showTierPricingDrawer = false;
  showPricePlanCharacteristicsDrawer = false;
  editingComponent: PriceComponent | null = null;
  protected readonly currencies = currencies;
  protected readonly currencyOptions: SelectOption[] = currencies.map(curr => ({
    value: curr.code,
    label: `(${curr.code}) ${curr.name}`
  }));
  private destroy$ = new Subject<void>();
  rangeValidationError: string | null = null;
  profileRequiredError: string | null = null;
  constraintsConflictError: string | null = null;

  get planSubType(): 'standard' | 'flex' | null {
    return this.formGroup?.get('planSubType')?.value ?? null;
  }

  ngOnInit() {
    console.log('--- PROD PROF ----')
    console.log(this.formGroup?.get('productProfile')?.value)
    console.log(' --- --- ')
    setTimeout(() => {
      this.isOpen = true;
      document.body.style.overflow = 'hidden';
      this.cdr.markForCheck();
    }, 50);

    if (!this.formGroup) {
      console.error('❌ Error: `formGroup` is not a FormGroup!', this.formGroup);
      return;
    }

    // 🔹 Ensure dynamic updates work
    this.formGroup.get('paymentOnline')?.valueChanges
    .pipe(takeUntil(this.destroy$))
    .subscribe(value => {
      if (!value) {
        this.formGroup.get('priceType')?.setValue('custom');
      } else {
        this.formGroup.get('priceType')?.setValue('');
      }
    });

    // 🔹 Mark the form as touched when changes occur
    this.formGroup.valueChanges
    .pipe(takeUntil(this.destroy$))
    .subscribe(() => {
      this.formGroup.markAsTouched();
    });

    // The template reads the form's values and validity directly, and the form is also patched by
    // nested drawers and children, so any change has to schedule a check.
    merge(this.formGroup.valueChanges, this.formGroup.statusChanges)
    .pipe(takeUntil(this.destroy$))
    .subscribe(() => this.cdr.markForCheck());

    // Deshabilitar el control paymentOnline al inicio
    const paymentOnlineControl = this.formGroup.get('paymentOnline');
    if (paymentOnlineControl) {
      paymentOnlineControl.disable();
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  savePricePlan() {
    if (this.formGroup.invalid) return;

    this.constraintsConflictError = null;
    // Defense in depth: the UI already keeps the profile and the characteristic
    // constraints mutually exclusive by disabling each other's button, but a plan
    // loaded from stale/legacy data could carry both at once — never persist that.
    if (this.hasProfilePricePlan() && this.hasPricePlanConstraints()) {
      this.constraintsConflictError = 'CREATE_OFFER._profile_disabled_by_constraints';
      return;
    }

    this.profileRequiredError = null;
    if (this.planSubType === 'standard' && this.checkProfileData()) {
      this.profileRequiredError = 'FORMS.PRICE_PLANS._profile_required_for_standard';
      return;
    }

    // Validate range characteristics coverage
    if (!this.validateRangeCharacteristicsCoverage()) {
      console.log('Range characteristics validation failed');
      return;
    }

    // Clear any previous validation errors
    this.rangeValidationError = null;

    this.save.emit(this.formGroup.getRawValue());
    this.closeDrawer();
  }

  private validateRangeCharacteristicsCoverage(): boolean {
    const antiCollision: Record<string, RangeCoverage> = {};
    const rangeCharMap: Record<string, string | undefined> = {}; // To store characteristic names by ID

    // Step 1: Initialize antiCollision with range characteristics from prodSpec
    const rangeCharacteristics = this.getRangeCharacteristics();

    for (const rangeChar of rangeCharacteristics) {
      const specValue = rangeChar.productSpecCharacteristicValue![0];
      antiCollision[rangeChar.id!] = {
        totalRange: {
          from: Number(specValue.valueFrom),
          to: Number(specValue.valueTo)
        }
      };
      rangeCharMap[rangeChar.id!] = rangeChar.name;
    }

    // Step 2: Add price components to the antiCollision map
    const priceComponents: PriceComponent[] = this.formGroup.get('priceComponents')?.value || [];

    for (const pc of priceComponents) {
      const selectedChar = pc.selectedCharacteristic?.[0];
      if (!selectedChar) continue;

      // Check if this price component is for a range characteristic
      if (selectedChar.id && antiCollision[selectedChar.id]) {
        const charValue = selectedChar.productSpecCharacteristicValue?.[0];
        if (charValue && 'valueFrom' in charValue && 'valueTo' in charValue) {
          const from = Number(charValue.valueFrom);
          const to = Number(charValue.valueTo);

          // Initialize array if not exists
          const ranges = antiCollision[selectedChar.id];
          if (!ranges[from]) {
            ranges[from] = [];
          }
          ranges[from].push(to);
        }
      }
    }

    // Step 3: Validate coverage for each range characteristic
    for (const [charId, data] of Object.entries(antiCollision)) {
      const keys = Object.keys(data);

      // If only totalRange exists, no price components → valid
      if (keys.length === 1 && keys[0] === 'totalRange') {
        continue;
      }

      // If there are price components, check if they cover the full range
      const totalRange = data.totalRange;
      if (!this.hasCompletePathDFS(data, totalRange.from, totalRange.to)) {
        const charName = rangeCharMap[charId] || charId;
        this.rangeValidationError = `The range characteristic "${charName}" does not have complete coverage from ${totalRange.from} to ${totalRange.to}. Please ensure all ranges are continuous and cover the full specification range.`;
        console.log(`Range characteristic with ID "${charId}" does not have complete coverage`);
        console.log('   Range data:', data);
        return false;
      }
    }

    return true;
  }

  private getRangeCharacteristics(): ProductSpecificationCharacteristic[] {
    // Coverage must be validated against the allowed (post-constraint) range, since
    // that's the only range tier pricing can actually offer values within.
    return this.prodSpecCharacteristics.filter(char => {
      const firstValue = char.productSpecCharacteristicValue?.[0];
      return firstValue && 'valueFrom' in firstValue && 'valueTo' in firstValue;
    });
  }

  private hasCompletePathDFS(rangeData: RangeCoverage, start: number, end: number): boolean {
    const visited = new Set<number>();

    const dfs = (currentFrom: number): boolean => {
      // Get all possible valueTo from current valueFrom
      const possibleTos = rangeData[currentFrom];
      if (!possibleTos || possibleTos.length === 0) return false;

      // Try each possible valueTo
      for (const valueTo of possibleTos) {
        // If valueTo equals the end of totalRange, we found a complete path
        if (valueTo === end) return true;

        // The next range should start at valueTo + 1 (continuity)
        const nextFrom = valueTo + 1;

        // Avoid infinite loops
        if (visited.has(nextFrom)) continue;
        visited.add(nextFrom);

        // Check if there's a key for the next valueFrom
        if (rangeData[nextFrom]) {
          if (dfs(nextFrom)) return true;
        }
      }

      return false;
    };

    return dfs(start);
  }

  openPriceComponentDrawer(component: PriceComponent | null = null) {
    this.editingComponent = component;
    this.showPriceComponentDrawer = true;
  }

  closePriceComponentDrawer(updatedComponent: PriceComponent | null) {
    if (updatedComponent) {
      // Copy: the table is OnPush and only notices a new array reference
      const components: PriceComponent[] = [...(this.formGroup.get('priceComponents')?.value || [])];
      if (this.editingComponent) {
        // Editar componente existente
        const index = components.findIndex(c => c.id === this.editingComponent!.id);
        if (index > -1) {
          if (!this.editingComponent.id?.startsWith('temp-id')) {
            updatedComponent.id = this.editingComponent.id
          }          
          components[index] = updatedComponent;
        }
      } else {
        // Agregar nuevo componente
        components.push(updatedComponent);
      }
      this.formGroup.get('priceComponents')?.setValue(components);
      console.log(this.formGroup.get('priceComponents')?.value)
    }
    this.showPriceComponentDrawer = false;
    this.editingComponent = null;
  }

  editPriceComponent(component: PriceComponent) {
    this.openPriceComponentDrawer(component);
  }

  deletePriceComponent(componentId: string) {
    const components: PriceComponent[] = this.formGroup.get('priceComponents')?.value || [];
    this.formGroup.get('priceComponents')?.setValue(
      components.filter(c => c.id !== componentId)
    );
  }

  checkPriceCompChars(): boolean {
    const priceComponents = this.formGroup.get('priceComponents')?.value ?? [];

    const hasSelectedCharacteristic = priceComponents.some(
      (item: PriceComponent) => item.selectedCharacteristic != null
    );
    return hasSelectedCharacteristic;
  }

  get pricePlanTranslationKey(): string {
    return this.action === 'create' ? 'FORMS.PRICE_PLANS._new_price_plan' : 'FORMS.PRICE_PLANS._edit_price_plan';
  }

  closeDrawer() {
    this.isOpen = false;
    document.body.style.overflow = '';
    // If editing, do nothing; if creating, clear form
    setTimeout(() => this.closed.emit(), 500);
  }

  @HostListener('document:keydown.escape', ['$event'])
  handleEscapeKey(_event: Event) {
    if (this.showConfigurationDrawer) {
      this.showConfigurationDrawer = false;
    } else if(!this.showPriceComponentDrawer)
      this.closeDrawer();
  }

  openConfigurationProfileDrawer() {
    if (this.hasPricePlanConstraints()) return;
    this.showConfigurationDrawer = true;
  }

  /** Characteristics available to this plan and its price components, once the
   * seller's forbidden-characteristic selection (if any) has been applied. */
  get prodSpecCharacteristics(): ProductSpecificationCharacteristic[] {
    return applyCharacteristicConstraints(
      this.prodSpec?.productSpecCharacteristic || [],
      this.getCurrentForbiddenCharacteristics()
    );
  }

  /** What "choose options" offers and the hint counts: the characteristics that can be chosen, not the ones that make the product a dataset or an API. */
  get choosableCharacteristics(): ProductSpecificationCharacteristic[] {
    return (this.prodSpec?.productSpecCharacteristic || []).filter(isChoosableCharacteristic);
  }

  get allowedPricePlanCharacteristicCount(): number {
    return applyCharacteristicConstraints(this.choosableCharacteristics, this.getCurrentForbiddenCharacteristics()).length;
  }

  hasPricePlanConstraints(): boolean {
    return this.getCurrentForbiddenCharacteristics().length > 0;
  }

  openPricePlanCharacteristicsDrawer() {
    if (this.hasProfilePricePlan()) return;
    this.showPricePlanCharacteristicsDrawer = true;
  }

  closePricePlanCharacteristicsDrawer() {
    this.showPricePlanCharacteristicsDrawer = false;
  }

  savePricePlanCharacteristics(forbiddenCharacteristics: CharacteristicConstraintValueUse[]) {
    this.formGroup.get('forbiddenCharacteristic')?.setValue(forbiddenCharacteristics);
    this.showPricePlanCharacteristicsDrawer = false;
  }

  removePricePlanConstraints() {
    this.formGroup.get('forbiddenCharacteristic')?.setValue([]);
  }

  private getCurrentForbiddenCharacteristics(): CharacteristicConstraintValueUse[] {
    const forbiddenCharacteristics = this.formGroup?.get('forbiddenCharacteristic')?.value;
    return Array.isArray(forbiddenCharacteristics) ? forbiddenCharacteristics : [];
  }

  updateConfigurationProfile(updatedProfile: ProductSpecificationCharacteristic[]) {
    this.formGroup.get('prodSpecCharValueUse')?.setValue(updatedProfile);
    this.fetchProfilePage = this.buildProfilePageFetcher();
    this.showConfigurationDrawer = false;
  }

  get configurationProfileButtonText(): string {
    return this.formGroup?.get('prodSpecCharValueUse')?.value?.length > 0
      ? 'FORMS.PRICE_PLANS._edit_profile'
      : 'FORMS.PRICE_PLANS._add_profile';
  }

  readonly profileColumns: TableColumn[] = [
    { header: 'FORMS.PRICE_PLANS._char_name', getValue: (char: ProfileRow) => char.name },
    {
      header: 'FORMS.PRICE_PLANS._char_value', cellClass: 'break-words',
      getValue: (char: ProfileRow) => char.selectedValue !== null && char.selectedValue !== undefined
        ? formatSelectedProfileValue(char.selectedValue)
        : 'FORMS.PRICE_PLANS._no_value_selected',
    },
  ];

  // Client-side pages over the plan's profile. Swapped for a fresh function whenever the profile
  // is saved, which is what makes app-paginated-table reload (it refetches on a new fetchPage).
  fetchProfilePage = this.buildProfilePageFetcher();

  private buildProfilePageFetcher() {
    return async (params: PageRequest): Promise<PageResult<ProfileRow>> => {
      const data = this.getProcessedProfileData();
      return { items: data.slice(params.offset, params.offset + params.limit), total: data.length };
    };
  }

  private isOptionalToggleCharacteristicName(name: string | undefined): boolean {
    return (name ?? '').toString().trim().toLowerCase().endsWith('- enabled');
  }


  getProcessedProfileData(): ProfileRow[] {
    if(this.formGroup?.get('prodSpecCharValueUse')?.value){
      return this.formGroup?.get('prodSpecCharValueUse')?.value
        ?.filter((char: ProductSpecificationCharacteristic) => !this.isOptionalToggleCharacteristicName(char?.name))
        .map((char: ProductSpecificationCharacteristic) => ({
        ...char,
        selectedValue: char.productSpecCharacteristicValue?.find(v => v.isDefault) || null
      })) || [];
    } else {
      return this.formGroup?.get('productProfile')?.value?.selectedValues
        ?.filter((char: ProfileSelection) => !this.isOptionalToggleCharacteristicName(char?.name)) || [];
    }

  }

  updateIsDefault(profileData: ProductSpecificationCharacteristic[], selectedValues: ProfileSelection[]) {
    return profileData.map((char) => {
      // Find the selected value for the current characteristic
      const selectedChar = selectedValues.find((sel) => sel.id === char.id);
  
      if (selectedChar) {
        return {
          ...char,
          productSpecCharacteristicValue: char.productSpecCharacteristicValue?.map(opt => ({
            ...opt,
            isDefault: sameProfileValue(opt.value, selectedChar.selectedValue),
          })),
        };
      }
      return char;
    });
  }
  

  getProfileData() {
    let profileData = this.formGroup?.get('prodSpecCharValueUse')?.value;

    if (!profileData || profileData.length === 0) {
      // If no profile, chars come from prodSpec
      if(this.formGroup?.get('productProfile')?.value?.selectedValues.length >0){
        profileData = this.updateIsDefault(this.prodSpec?.productSpecCharacteristic ?? [],this.formGroup?.get('productProfile')?.value?.selectedValues)
      } else {
        profileData = this.prodSpec?.productSpecCharacteristic || [];
      }      
    }

    return profileData;
  }

  checkProfileData() {
    let profileData = this.formGroup?.get('prodSpecCharValueUse')?.value;

    if(!profileData && this.formGroup?.get('productProfile')?.value){
      profileData=this.formGroup?.get('productProfile')?.value.selectedValues
    }

    if (!profileData || profileData.length === 0) {
      return true;
    } else {
      return false;
    }
  }

  openTierPricingDrawer() {
    this.showTierPricingDrawer = true;
  }

  closeTierPricingDrawer(priceComponents: PriceComponent[] | null) {
    if (priceComponents && Array.isArray(priceComponents)) {
      // Add all tier pricing components to the price components array
      const components: PriceComponent[] = [...(this.formGroup.get('priceComponents')?.value || [])];
      components.push(...priceComponents);
      this.formGroup.get('priceComponents')?.setValue(components);
      console.log('Tier pricing components added:', priceComponents);
    }
    this.showTierPricingDrawer = false;
  }

  hasRangeCharacteristics(): boolean {
    // Check if there are any range characteristics still available once forbidden
    // characteristics/values have been excluded.
    return this.prodSpecCharacteristics.some(char => {
      const firstValue = char.productSpecCharacteristicValue?.[0];
      return firstValue && 'valueFrom' in firstValue && 'valueTo' in firstValue;
    });
  }

  hasProfilePricePlan(): boolean {
    const profileData = this.formGroup?.get('prodSpecCharValueUse')?.value;
    return profileData && profileData.length > 0;
  }

}
