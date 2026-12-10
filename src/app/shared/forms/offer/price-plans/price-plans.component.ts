import { OptionCardsComponent } from 'src/app/shared/forms/option-cards/option-cards.component';
import { OptionCardOption } from 'src/app/models/formFields/form-field.model';
import { Component, Input, OnInit, forwardRef, ChangeDetectorRef, OnDestroy, Output, EventEmitter, ChangeDetectionStrategy, inject } from '@angular/core';
import {
  ControlValueAccessor, FormArray,
  FormBuilder,
  FormGroup,
  NG_VALUE_ACCESSOR,
  Validators,
  FormControl
} from '@angular/forms';
import {PricePlansTableComponent} from "./price-plans-table/price-plans-table.component";
import {TranslatePipe} from "@ngx-translate/core";
import {PricePlanDrawerComponent} from "./price-plan-drawer/price-plan-drawer.component";
import {PlanSubtypeModalComponent} from "./plan-subtype-modal/plan-subtype-modal.component";
import { isProfileSelectableCharacteristic } from "./profile-value.util";
import { v4 as uuidv4 } from 'uuid';
import {pricePlanValidator, uniqueNameValidatorFactory} from "../../../../validators/validators";
import { ReactiveFormsModule } from '@angular/forms';
import { EventMessageService } from "src/app/services/event-message.service";
import { FormChangeState, PricePlanChangeState } from "src/app/models/interfaces";
import { Subscription, debounceTime, distinctUntilChanged, filter, Subject } from "rxjs";
import { takeUntil } from 'rxjs/operators';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import type { ProductSpecification, ProductSpecificationCharacteristic } from 'src/app/models/tmf/product-catalog';
import type { PlanSubType, PriceComponent, PriceComponentChange, PricePlan, PricePlanChange } from './price-plan.model';

@Component({
    selector: 'app-price-plans-form',
    templateUrl: './price-plans.component.html',
    styleUrl: './price-plans.component.css',
    imports: [
        PricePlansTableComponent,
        TranslatePipe,
        PricePlanDrawerComponent,
        PlanSubtypeModalComponent,
        OptionCardsComponent,
        ReactiveFormsModule,
        ButtonComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => PricePlansComponent),
            multi: true
        }
    ]
})
export class PricePlansComponent implements OnInit, OnDestroy, ControlValueAccessor {
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);
  private eventMessage = inject(EventMessageService);

  @Input() form!: FormGroup;  // Recibe el formulario del padre
  @Input() prodSpec: ProductSpecification | null = null;  // Y con este se acceder a prodSpec
  @Input() custom = false;
  @Output() formChange = new EventEmitter<FormChangeState>();

  /** Whether the product spec has configuration options a standard plan's profile can pick from. */
  get hasConfigurationOptions(): boolean {
    return (this.prodSpec?.productSpecCharacteristic ?? []).some(isProfileSelectableCharacteristic);
  }

  pricePlansForm = this.fb.array<FormGroup>([], { validators: [] });
  paymentOnline = false;  // Estado global del checkbox
  paymentOnlineControl = new FormControl({ value: false, disabled: false });

  pricePlans: PricePlan[] = [];
  existingPlanNames: string[] = [];
  selectedPricePlan: FormGroup | null = null;
  showDrawer = false;
  pricePlanForm!: FormGroup;  // This will be passed to the drawer
  action = 'create'; // What are we doing?
  originalValue: unknown;
  formSubscription: Subscription | null = null;
  priceType='free';
  showSubtypeModal = false;

  private originalPricePlans: PricePlan[] = [];
  private originalPriceComponents: Record<string, PriceComponent[]> = {};
  private lastKnownState: PricePlan[] = [];
  private destroy$ = new Subject<void>();

  ngOnInit() {
    console.log('🔄 Initializing PricePlansComponent');
    this.pricePlanForm = this.createPricePlanForm();

    // ✅ Get existing price plans from parent form
    const existingPlans = this.form.get('pricePlans')?.value || [];
    console.log('📋 Existing plans:', existingPlans);
    
    this.pricePlansForm = this.fb.array<FormGroup>(
      existingPlans.map((plan: PricePlan) => this.createPricePlanForm(plan))
    );

    // ✅ Sync the displayed list with the form array
    this.pricePlans = this.pricePlansForm.value;
    console.log('💰 Initial price plans:', this.pricePlans);
    
    // Set initial payment online state based on existing plans
    if (this.pricePlans.length > 0) {
      this.paymentOnline = this.pricePlans[0].paymentOnline;
      if(this.paymentOnline){
        this.priceType='paid'
      } else {
        this.priceType='tailored'
      }
      //this.paymentOnlineControl.setValue(this.paymentOnline);
      //this.paymentOnlineControl.disable();
    } else {
      this.priceType='free'
    }

    // Guardar el estado original
    this.originalPricePlans = this.pricePlans.map((plan: PricePlan) => ({
      id: plan['id'],
      name: plan['name'],
      description: plan['description'],
      isBundle: plan['isBundle'],
      lastUpdate: plan['lastUpdate'],
      lifecycleStatus: plan['lifecycleStatus'],
      paymentOnline: plan['paymentOnline'],
      priceType: plan['priceType'],
      planSubType: plan['planSubType'] ?? null,
      currency: plan['currency'],
      unitOfMeasure: plan['unitOfMeasure'],
      validFor: plan['validFor'],
      forbiddenCharacteristic: plan['forbiddenCharacteristic'] || [],
      constraintPriceId: plan['constraintPriceId'] ?? null,
      priceComponents: plan['priceComponents']?.map((comp: PriceComponent) => ({
        id: comp['id'],
        name: comp['name'],
        price: comp['price'],
        currency: comp['currency'],
        recurringPeriod: comp['recurringPeriod'],
        usageUnit: comp['usageUnit']
      })) || []
    }));

    // Guardar el estado inicial como último estado conocido
    this.lastKnownState = this.pricePlans.map((plan: PricePlan) => ({
      id: plan['id'],
      name: plan['name'],
      description: plan['description'],
      isBundle: plan['isBundle'],
      lastUpdate: plan['lastUpdate'],
      lifecycleStatus: plan['lifecycleStatus'],
      paymentOnline: plan['paymentOnline'],
      priceType: plan['priceType'],
      planSubType: plan['planSubType'] ?? null,
      currency: plan['currency'],
      unitOfMeasure: plan['unitOfMeasure'],
      validFor: plan['validFor'],
      forbiddenCharacteristic: plan['forbiddenCharacteristic'] || [],
      constraintPriceId: plan['constraintPriceId'] ?? null,
      priceComponents: plan['priceComponents']?.map((comp: PriceComponent) => ({
        id: comp['id'],
        name: comp['name'],
        price: comp['price'],
        currency: comp['currency'],
        recurringPeriod: comp['recurringPeriod'],
        usageUnit: comp['usageUnit']
      })) || []
    }));

    this.existingPlanNames = this.pricePlans
    .map(p => p.name)
    .filter(name => !!name);

    console.log('📝 Original state:', this.originalPricePlans);
    console.log('🔍 Last known state:', this.lastKnownState);

    // Subscribe to form array changes
    this.formSubscription = this.pricePlansForm.valueChanges
      .pipe(
        debounceTime(500),
        distinctUntilChanged(),
        filter(() => this.pricePlansForm.dirty),
        takeUntil(this.destroy$)
      )
      .subscribe((newValue) => {
        console.log('📊 Form array value changed:', newValue);
        this.checkChanges();
      });

    // Subscribe to individual price plan changes
    this.pricePlansForm.controls.forEach((control, index) => {
      control.valueChanges
        .pipe(
          debounceTime(500),
          distinctUntilChanged(),
          takeUntil(this.destroy$)
        )
        .subscribe((newValue) => {
          console.log(`📈 Price plan ${index} changed:`, newValue);
          this.checkChanges();
        });
    });
  }

  ngOnDestroy() {
    if (this.formSubscription) {
      this.formSubscription.unsubscribe();
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  private checkChanges() {
    console.log('🔍 Checking for changes...');
    const currentValue = this.pricePlansForm.getRawValue() as PricePlan[];
    console.log('📊 Current form value:', currentValue);

    const changes = this.getDetailedChanges(currentValue);
    console.log('📝 Detailed changes:', changes);

    const changeState: PricePlanChangeState = {
      subformType: 'pricePlans',
      isDirty: this.pricePlansForm.dirty,
      dirtyFields: Object.keys(this.pricePlansForm.controls)
        .filter(key => this.pricePlansForm.get(key)?.dirty),
      originalValue: this.originalValue,
      currentValue,
      priceComponentsChanged: changes.some(change =>
        change.priceComponents.added.length > 0 || 
        change.priceComponents.modified.length > 0 || 
        change.priceComponents.deleted.length > 0
      ),
      profileChanged: this.checkProfileChanges(),
      modifiedPricePlans: changes
    };

    console.log('🚀 Emitting price plans change state:', changeState);
    this.formChange.emit(changeState);

    // Actualizar el último estado conocido
    this.lastKnownState = currentValue.map(plan => {
      const mappedPlan: PricePlan = {
        id: plan['id'],
        name: plan['name'],
        description: plan['description'],
        isBundle: plan['isBundle'],
        lastUpdate: plan['lastUpdate'],
        lifecycleStatus: plan['lifecycleStatus'],
        paymentOnline: plan['paymentOnline'],
        priceType: plan['priceType'],
        planSubType: plan['planSubType'] ?? null,
        currency: plan['currency'],
        unitOfMeasure: plan['unitOfMeasure'],
        validFor: plan['validFor'],
        forbiddenCharacteristic: plan['forbiddenCharacteristic'] || [],
        constraintPriceId: plan['constraintPriceId'] ?? null,
        priceComponents: plan['priceComponents']?.map((comp: PriceComponent) => ({
          id: comp['id'],
          name: comp['name'],
          price: comp['price'],
          currency: comp['currency'],
          recurringPeriod: comp['recurringPeriod'],
          usageUnit: comp['usageUnit']
        })) || []
      };
      return mappedPlan;
    });
  }

  private getDetailedChanges(currentValue: PricePlan[]): PricePlanChange[] {
    const changes: PricePlanChange[] = [];

    currentValue.forEach((plan: PricePlan) => {
      const originalPlan = this.originalPricePlans['find'](p => p['id'] === plan['id']);
      const lastKnownPlan = this.lastKnownState['find']((p: PricePlan) => p['id'] === plan['id']);
      
      // Detectar cambios en el plan
      const modifiedFields = this.getModifiedFields(originalPlan, plan);
      const planChanges = this.getModifiedFields(lastKnownPlan, plan);
      
      // Detectar cambios en los componentes
      const originalComponents = originalPlan?.priceComponents || [];
      const lastKnownComponents = lastKnownPlan?.priceComponents || [];
      const currentComponents = plan.priceComponents || [];

      const priceComponents = this.getDetailedComponentChanges(
        originalComponents,
        lastKnownComponents,
        currentComponents
      );

      if (modifiedFields.length > 0 || 
          planChanges.length > 0 ||
          priceComponents.added.length > 0 || 
          priceComponents.modified.length > 0 || 
          priceComponents.deleted.length > 0) {
        changes.push({
          id: plan['id'],
          isNew: !originalPlan,
          modifiedFields,
          oldValue: lastKnownPlan,
          newValue: plan,
          priceComponents
        });
      }
    });

    return changes;
  }

  private getDetailedComponentChanges(
    originalComponents: PriceComponent[],
    lastKnownComponents: PriceComponent[],
    currentComponents: PriceComponent[]
  ): {
    added: PriceComponentChange[];
    modified: PriceComponentChange[];
    deleted: string[];
  } {
    const added = currentComponents
      .filter(comp => !originalComponents['find'](o => o['id'] === comp['id']))
      .map(comp => ({
        id: comp['id'],
        name: comp['name'],
        price: comp['price'],
        currency: comp['currency'],
        recurringPeriod: comp['recurringPeriod'],
        usageUnit: comp['usageUnit'],
        modifiedFields: Object.keys(comp),
        newValue: comp
      }));

    const deleted = originalComponents
      .filter(comp => !currentComponents['find'](c => c['id'] === comp['id']))
      .map(comp => comp['id']);

    const modified = currentComponents
      .filter(comp => {
        const originalComp = originalComponents['find'](o => o['id'] === comp['id']);
        const lastKnownComp = lastKnownComponents['find'](l => l['id'] === comp['id']);
        return originalComp && (
          this.getModifiedFields(originalComp, comp).length > 0 ||
          this.getModifiedFields(lastKnownComp, comp).length > 0
        );
      })
      .map(comp => {
        const lastKnownComp = lastKnownComponents['find'](l => l['id'] === comp['id']);
        return {
          id: comp['id'],
          name: comp['name'],
          price: comp['price'],
          currency: comp['currency'],
          recurringPeriod: comp['recurringPeriod'],
          usageUnit: comp['usageUnit'],
          modifiedFields: this.getModifiedFields(lastKnownComp, comp),
          oldValue: lastKnownComp,
          newValue: comp
        };
      });

    return { added, modified, deleted };
  }

  private getModifiedFields(original: PricePlan | PriceComponent | undefined, current: PricePlan | PriceComponent): string[] {
    if (!original) return Object.keys(current);
    
    return Object.keys(current).filter(key => {
      // Ignorar campos que no queremos comparar
      if (key === 'priceComponents' || key === 'productProfile' || key === 'controls' || key === '_parent') {
        return false;
      }

      const originalValue = (original as object as Record<string, unknown>)[key];
      const currentValue = (current as object as Record<string, unknown>)[key];

      // Si alguno de los valores es un FormGroup o FormArray, comparar sus valores
      if (originalValue instanceof FormGroup || currentValue instanceof FormGroup ||
          originalValue instanceof FormArray || currentValue instanceof FormArray) {
        return JSON.stringify(this.valueOf(originalValue)) !== JSON.stringify(this.valueOf(currentValue));
      }

      // Para otros tipos de valores, comparar directamente
      return JSON.stringify(originalValue) !== JSON.stringify(currentValue);
    });
  }

  private valueOf(value: unknown): unknown {
    return (value as { value?: unknown } | null | undefined)?.value;
  }

  private checkProfileChanges(): boolean {
    // `pricePlansForm` is the FormArray itself and each plan holds `productProfile` as a control: the flags are the control's, not the value's.
    return this.pricePlansForm.controls.some(plan => {
      const profile = plan.get('productProfile');
      return !!(profile?.dirty || profile?.touched);
    });
  }

  private tierOptions?: { custom: boolean; options: OptionCardOption[] };

  /** The tiers that can be chosen: a custom offer has no tailored one. Kept while `custom` does not change, so the cards are not rebuilt on every check. */
  get priceTierOptions(): OptionCardOption[] {
    if (this.tierOptions?.custom !== !!this.custom) {
      const tier = (value: string, key: string): OptionCardOption =>
        ({ value, label: `CREATE_OFFER._price_tier_${key}`, description: `CREATE_OFFER._price_tier_${key}_desc`, dataCy: `pricePlanType${value[0].toUpperCase()}${value.slice(1)}` });
      this.tierOptions = {
        custom: !!this.custom,
        options: [tier('free', 'free'), ...(this.custom ? [] : [tier('tailored', 'tailored')]), tier('paid', 'online')],
      };
    }
    return this.tierOptions.options;
  }

  selectPriceTier(tier: 'free' | 'tailored' | 'paid') {
    if (this.pricePlans.length > 0) return; // Locked once a plan exists
    this.priceType = tier;
    this.paymentOnline = tier === 'paid';
    this.cdr.detectChanges();
  }

  /** Frontend-only field: the backend doesn't persist it, so it must be re-derived for plans loaded from an existing offer. */
  private inferPlanSubType(plan: Partial<PricePlan> | null): PlanSubType | null {
    if (!plan?.paymentOnline) return null;
    if (plan?.planSubType === 'standard' || plan?.planSubType === 'flex') return plan.planSubType;
    const hasProfile = ((plan?.prodSpecCharValueUse?.length ?? 0) > 0) || ((plan?.productProfile?.selectedValues?.length ?? 0) > 0);
    return hasProfile ? 'standard' : 'flex';
  }

  private createPricePlanForm(plan: Partial<PricePlan> | null = null): FormGroup {
    return this.fb.group(
      {
        id: [plan?.id || this.generateId()],
        href: [plan?.href || null],
        name: [
          plan?.name || '',
          { validators: [Validators.required] }
        ],
        description: [
          plan?.description || '',
          { validators: [Validators.required] }
        ],
        isBundle: [plan?.isBundle || false],
        lastUpdate: [plan?.lastUpdate || null],
        lifecycleStatus: [plan?.lifecycleStatus || 'Active'],
        paymentOnline: [plan?.paymentOnline ?? this.paymentOnline],  // Use global state
        priceType: [plan?.priceType || 'custom'],
        planSubType: [plan?.planSubType ?? this.inferPlanSubType(plan)],
        prodSpecCharValueUse: [plan?.prodSpecCharValueUse || null],
        forbiddenCharacteristic: [plan?.forbiddenCharacteristic || []],
        constraintPriceId: [plan?.constraintPriceId || null],
        currency: [plan?.price?.unit || 'EUR'],
        unitOfMeasure: [plan?.unitOfMeasure || null],
        productProfile: plan?.productProfile ? plan.productProfile : this.mapProductProfile(plan?.prodSpecCharValueUse || []),
        priceComponents: [plan?.priceComponents || []],
        validFor: [plan?.validFor || null],
      },
      { validators: [pricePlanValidator, uniqueNameValidatorFactory(() => this.existingPlanNames)] } // Custom validator
    );
  }

  private mapProductProfile(prodSpecCharValueUse: ProductSpecificationCharacteristic[]): FormGroup {
    return this.fb.group({
      selectedValues: this.fb.array(
        prodSpecCharValueUse.map(spec =>
          this.fb.group({
            id: [spec.id],
            name: [spec.name],
            selectedValue: [
              spec.productSpecCharacteristicValue?.find(v => v.isDefault)?.value ?? null,
              Validators.required
            ]
          })
        )
      )
    });
  }

  addPricePlan(plan?: Partial<PricePlan>) {
    console.log('add plan')
    // Determinar el valor correcto de paymentOnline
    const paymentOnlineValue = plan?.paymentOnline ?? this.paymentOnline;

    const pricePlanGroup = this.createPricePlanForm({
      ...plan,
      paymentOnline: paymentOnlineValue
    });
    this.pricePlansForm.push(pricePlanGroup);
    this.existingPlanNames = this.pricePlans
    //.filter((p: PricePlan) => p.id !== this.selectedPricePlan.value.id) // exclude the one being edited
    .map(p => p.name)
    .filter(name => !!name);
    this.form.updateValueAndValidity();
    this.syncPricePlans();
  }

  removePricePlan(index: number) {
    if (index !== -1) {
      this.pricePlansForm.removeAt(index);
      console.log(this.pricePlansForm)
      this.syncPricePlans();
      this.checkChanges();
      
      // Si se eliminaron todos los price plans, permitir cambiar el estado de payment online
      if (this.pricePlans.length === 0) {
        this.paymentOnline = false;
        this.priceType='free';
        //this.paymentOnlineControl.setValue(false);
        //this.paymentOnlineControl.enable();
        this.cdr.detectChanges();
      }
    }
  }

  savePricePlan(plan: Partial<PricePlan>) {
    const index = this.pricePlansForm.controls.findIndex(p => p.getRawValue().id === this.selectedPricePlan?.getRawValue().id);

    // Determinar el valor correcto de paymentOnline
    const paymentOnlineValue = this.action === 'edit' 
      ? this.selectedPricePlan?.getRawValue().paymentOnline // Mantener el valor original para edición
      : this.paymentOnline; // Usar el valor global para nuevos planes

    // Asegurarse de que el plan mantenga el valor de paymentOnline correcto
    const updatedPlan = {
      ...plan,
      paymentOnline: paymentOnlineValue
    };

    if (index > -1) {
      this.pricePlansForm.at(index).patchValue(updatedPlan);
    } else {
      this.addPricePlan(updatedPlan);
    }

    this.syncPricePlans();
    this.showDrawer = false;
    this.selectedPricePlan = null;
    // detectChanges() above clears the dirty flag, so what is set after it needs its own mark (the component is OnPush)
    this.cdr.markForCheck();
  }

  private generateId(): string {
    return `temp-id:${uuidv4()}`; // Generates a random ID
  }

  openPricePlanDrawer(plan: PricePlan | null = null) {
    if (plan) {
      console.log('📝 Editing existing price plan:', plan);

      // Buscar el FormGroup en pricePlansForm en base al ID del plan
      const index = this.pricePlansForm.controls.findIndex(p => p.value.id === plan.id);
      console.log(index)
      if (index !== -1) {
        this.selectedPricePlan = this.pricePlansForm.at(index) as FormGroup;
      } else {
        // Si no lo encuentra, creamos un nuevo FormGroup con los datos del plan
        this.selectedPricePlan = this.createPricePlanForm(plan);
        const editedId = this.selectedPricePlan.value.id;
        this.existingPlanNames = this.pricePlans
        .filter((p: PricePlan) => p.id !== editedId) // exclude the one being edited
        .map(p => p.name)
        .filter(name => !!name);
        this.form.updateValueAndValidity();
      }

      this.action = 'edit';
      this.showDrawer = true;
    } else if (this.priceType === 'paid') {
      // Paid plans require picking Standard/Flex first; the drawer opens once that's confirmed.
      this.showSubtypeModal = true;
    } else {
      console.log('➕ Creating a new price plan');
      this.action = 'create';
      // Crear el nuevo price plan con el valor actual de paymentOnline
      this.selectedPricePlan = this.createPricePlanForm({
        paymentOnline: this.paymentOnline
      });
      this.existingPlanNames = this.pricePlans
      .map(p => p.name)
      .filter(name => !!name);
      this.form.updateValueAndValidity();
      this.pricePlansForm.push(this.selectedPricePlan);
      this.showDrawer = true;
    }
    this.cdr.markForCheck();
  }

  onSubtypeSelected(subType: 'standard' | 'flex') {
    this.showSubtypeModal = false;
    this.action = 'create';
    this.selectedPricePlan = this.createPricePlanForm({
      paymentOnline: true,
      planSubType: subType
    });
    this.existingPlanNames = this.pricePlans
      .map(p => p.name)
      .filter(name => !!name);
    this.form.updateValueAndValidity();
    this.pricePlansForm.push(this.selectedPricePlan);
    this.showDrawer = true;
    this.cdr.markForCheck();
  }

  closeSubtypeModal() {
    this.showSubtypeModal = false;
    this.cdr.markForCheck();
  }

  closeDrawer() {
    this.showDrawer = false;
    if(this.action == 'create'){
      this.removePricePlan(this.pricePlansForm.length - 1);
    }
    // detectChanges() above clears the dirty flag, so what is set after it needs its own mark (the component is OnPush)
    this.cdr.markForCheck();
  }

  editPricePlan(plan: PricePlan | null) {
    console.log('Editing Price Plan:', plan);

    if (plan) {
      this.action = 'edit';
      // Mantener el valor de paymentOnline del plan original
      this.selectedPricePlan = this.createPricePlanForm({
        ...plan,
        paymentOnline: plan.paymentOnline // Asegurarse de mantener el valor original
      });

      const editedId = this.selectedPricePlan.value.id;
      this.existingPlanNames = this.pricePlans
      .filter((p: PricePlan) => p.id !== editedId) // exclude the one being edited
      .map(p => p.name)
      .filter(name => !!name);
      this.form.updateValueAndValidity();
    } else {
      this.action = 'create';
      this.selectedPricePlan = this.createPricePlanForm({
        paymentOnline: this.paymentOnline // Usar el valor global para nuevos planes
      });
      this.existingPlanNames = this.pricePlans
      .map(p => p.name)
      .filter(name => !!name);
      this.form.updateValueAndValidity();
    }

    console.log('📝 Form after patching:', this.selectedPricePlan.value);
    this.cdr.detectChanges();
    this.showDrawer = true;
    // detectChanges() above clears the dirty flag, so what is set after it needs its own mark (the component is OnPush)
    this.cdr.markForCheck();
  }

  private syncPricePlans() {
    // Usar getRawValue() para incluir campos deshabilitados
    this.pricePlans = this.pricePlansForm.controls.map(control => control.getRawValue());
    this.form.get('pricePlans')?.setValue(this.pricePlans);
    this.onChange(this.pricePlans);
    if (this.pricePlans.length === 0) {
      this.priceType='free';
    }
    /*if (this.pricePlans.length === 0) {
      this.paymentOnlineControl.enable();
    } else {
      this.paymentOnlineControl.disable();
    }*/
    this.cdr.detectChanges();
  }

  // Métodos del ControlValueAccessor para conectar con `formControlName`
  onChange: (value: PricePlan[]) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: Partial<PricePlan>[] | null): void {
    this.pricePlansForm.clear();
    value?.forEach(plan => this.addPricePlan(plan));
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: PricePlan[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
}
