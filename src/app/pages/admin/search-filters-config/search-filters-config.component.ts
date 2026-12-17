import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { applyRuntimeSearchFiltersConfig } from 'src/app/data/availableFilters';
import { NotificationService } from 'src/app/services/notification.service';
import { environment } from 'src/environments/environment';
import { ButtonComponent } from '../../../shared/button/button.component';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { LoadingSpinnerComponent } from '../../../shared/loading-spinner/loading-spinner.component';

type PrimaryCategoriesMode = 'catalogFirstLevel' | 'rooted';
type OfferFormPlacement = 'none' | 'generalInfo' | 'categorySection';

/** A filter as the backend or the pasted JSON has it: nothing is known about what each property holds until it is checked. */
interface RawSearchFilter {
  name?: unknown;
  label?: unknown;
  source?: unknown;
  rootName?: unknown;
  offerFormPlacement?: unknown;
  children?: unknown;
}

interface RawSearchFiltersConfig {
  primaryCategoriesMode?: unknown;
  primaryRootName?: unknown;
  filters?: unknown;
}

/** A filter as it is sent to the backend. */
interface FilterPayload {
  name: string;
  source: 'configured' | 'categoryRoot';
  label?: string;
  rootName?: string;
  offerFormPlacement?: OfferFormPlacement;
  children?: { name: string; label?: string }[];
}

@Component({
  selector: 'search-filters-config',
  templateUrl: './search-filters-config.component.html',
  styleUrl: './search-filters-config.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ContentCardComponent, LoadingSpinnerComponent, FormsModule, ButtonComponent, ReactiveFormsModule, TranslatePipe]
})
export class SearchFiltersConfigComponent implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private notificationService = inject(NotificationService);

  loading = false;
  saving = false;
  providedJson = '';

  searchFiltersForm = new FormGroup({
    primaryCategoriesMode: new FormControl<PrimaryCategoriesMode>('catalogFirstLevel', [Validators.required]),
    primaryRootName: new FormControl<string>(''),
    filters: new FormArray<FormGroup>([])
  });

  ngOnInit(): void {
    void this.loadConfig();
  }

  async loadConfig(): Promise<void> {
    this.loading = true;

    try {
      await this.syncFromBackend();
    } catch (error) {
      this.handleError(error, 'ADMIN.SEARCH_FILTERS_CONFIG._load_error');
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  async saveConfig(): Promise<void> {
    if (this.saving) {
      return;
    }

    this.saving = true;

    try {
      const mode = (this.searchFiltersForm.value.primaryCategoriesMode ?? 'catalogFirstLevel') as PrimaryCategoriesMode;
      const searchFiltersPayload = mode === 'catalogFirstLevel'
        ? {
          primaryCategoriesMode: 'catalogFirstLevel' as PrimaryCategoriesMode,
          primaryRootName: '',
          filters: []
        }
        : {
          primaryCategoriesMode: 'rooted' as PrimaryCategoriesMode,
          primaryRootName: this.requirePrimaryRootName(),
          filters: this.buildFiltersPayload()
        };

      const payload = searchFiltersPayload;
      const url = `${environment.BASE_URL}/config/filters`;
      await firstValueFrom(this.http.patch<unknown>(url, payload));

      applyRuntimeSearchFiltersConfig({ searchFilters: payload });
      await this.syncFromBackend();

      this.notificationService.showSuccess('ADMIN._searchFiltersSaveSuccess');
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN._searchFiltersSaveError');
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  async saveProvidedJson(): Promise<void> {
    if (this.saving) {
      return;
    }

    this.saving = true;

    try {
      const parsed = this.parseProvidedJson(this.providedJson);
      const payload = this.normalizeProvidedSearchFiltersForSave(parsed);
      const url = `${environment.BASE_URL}/config/filters`;
      await firstValueFrom(this.http.patch<unknown>(url, payload));

      applyRuntimeSearchFiltersConfig({ searchFilters: payload });
      await this.syncFromBackend();

      this.notificationService.showSuccess('ADMIN._searchFiltersJsonSaveSuccess');
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN._searchFiltersJsonSaveError');
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  loadProvidedJsonIntoForm(): void {
    try {
      const parsed = this.parseProvidedJson(this.providedJson);
      const normalized = this.normalizeRuntimeSearchFilters(parsed);

      this.searchFiltersForm.patchValue({
        primaryCategoriesMode: normalized.primaryCategoriesMode,
        primaryRootName: normalized.primaryRootName
      });
      this.loadFilters(normalized.filters);
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN._load_json_into_form_error');
    }
  }

  onPrimaryModeChange(): void {
    if (this.isCatalogFirstLevelMode) {
      this.searchFiltersForm.patchValue({ primaryRootName: '' });
      this.loadFilters([]);
    }
  }

  get isCatalogFirstLevelMode(): boolean {
    return this.searchFiltersForm.get('primaryCategoriesMode')?.value === 'catalogFirstLevel';
  }

  private async syncFromBackend(): Promise<void> {
    const url = `${environment.BASE_URL}/config`;
    const config = await firstValueFrom(this.http.get<{ searchFilters?: unknown }>(url));
    const normalized = this.normalizeRuntimeSearchFilters((config?.searchFilters ?? {}) as RawSearchFiltersConfig);

    this.providedJson = JSON.stringify(normalized, null, 2);
    this.searchFiltersForm.patchValue({
      primaryCategoriesMode: normalized.primaryCategoriesMode,
      primaryRootName: normalized.primaryRootName
    });
    this.loadFilters(normalized.filters);
  }

  get filtersArray(): FormArray<FormGroup> {
    return this.searchFiltersForm.get('filters') as FormArray<FormGroup>;
  }

  getOptionsArray(filterIndex: number): FormArray<FormGroup> {
    return this.filtersArray.at(filterIndex).get('options') as FormArray<FormGroup>;
  }

  addFilter(): void {
    this.filtersArray.push(this.createFilterGroup());
  }

  removeFilter(index: number): void {
    this.filtersArray.removeAt(index);
  }

  addOption(filterIndex: number): void {
    this.getOptionsArray(filterIndex).push(this.createOptionGroup());
  }

  removeOption(filterIndex: number, optionIndex: number): void {
    this.getOptionsArray(filterIndex).removeAt(optionIndex);
  }

  onFilterSourceChange(filterIndex: number): void {
    const source = this.filtersArray.at(filterIndex).get('source')?.value;
    const filterControl = this.filtersArray.at(filterIndex);

    if (source !== 'categoryRoot') {
      filterControl.patchValue({ offerFormPlacement: 'none' });
      return;
    }

    const options = this.getOptionsArray(filterIndex);
    while (options.length > 0) {
      options.removeAt(0);
    }
  }

  private loadFilters(rawFilters: RawSearchFilter[]): void {
    while (this.filtersArray.length > 0) {
      this.filtersArray.removeAt(0);
    }

    for (const raw of rawFilters) {
      this.filtersArray.push(this.createFilterGroup(this.mapRuntimeFilter(raw)));
    }
  }

  private mapRuntimeFilter(raw: RawSearchFilter | null | undefined): {
    name: string;
    label: string;
    source: 'configured' | 'categoryRoot';
    rootName: string;
    offerFormPlacement: OfferFormPlacement;
    options: { name: string; label: string }[];
  } {
    const source: 'configured' | 'categoryRoot' = raw?.source === 'categoryRoot' ? 'categoryRoot' : 'configured';
    const offerFormPlacement: OfferFormPlacement = source === 'categoryRoot' && (
      raw?.offerFormPlacement === 'generalInfo' || raw?.offerFormPlacement === 'categorySection'
    )
      ? raw.offerFormPlacement
      : 'none';
    const options = source === 'configured' && Array.isArray(raw?.children)
      ? raw.children
        .filter((child: RawSearchFilter | null) => typeof child?.name === 'string' && child.name.trim() !== '')
        .map((child: { name: string; label?: unknown }) => ({
          name: child.name.trim(),
          label: typeof child?.label === 'string' ? child.label : ''
        }))
      : [];

    return {
      name: typeof raw?.name === 'string' ? raw.name : '',
      label: typeof raw?.label === 'string' ? raw.label : '',
      source,
      rootName: typeof raw?.rootName === 'string' ? raw.rootName : '',
      offerFormPlacement,
      options
    };
  }

  private createFilterGroup(filter?: {
    name: string;
    label: string;
    source: 'configured' | 'categoryRoot';
    rootName: string;
    offerFormPlacement: OfferFormPlacement;
    options: { name: string; label: string }[];
  }): FormGroup {
    return new FormGroup({
      name: new FormControl<string>(filter?.name ?? '', [Validators.required]),
      label: new FormControl<string>(filter?.label ?? ''),
      source: new FormControl<'configured' | 'categoryRoot'>(filter?.source ?? 'configured', [Validators.required]),
      rootName: new FormControl<string>(filter?.rootName ?? ''),
      offerFormPlacement: new FormControl<OfferFormPlacement>(filter?.offerFormPlacement ?? 'none', [Validators.required]),
      options: new FormArray<FormGroup>(
        (filter?.options ?? []).map(option => this.createOptionGroup(option))
      )
    });
  }

  private createOptionGroup(option?: { name: string; label: string }): FormGroup {
    return new FormGroup({
      name: new FormControl<string>(option?.name ?? '', [Validators.required]),
      label: new FormControl<string>(option?.label ?? '')
    });
  }

  private buildFiltersPayload(): FilterPayload[] {
    const payloads: FilterPayload[] = this.filtersArray.controls.map((filterControl, filterIndex) => {
      const name = (filterControl.get('name')?.value ?? '').trim();
      const label = (filterControl.get('label')?.value ?? '').trim();
      const source = filterControl.get('source')?.value === 'categoryRoot' ? 'categoryRoot' : 'configured';
      const rootName = (filterControl.get('rootName')?.value ?? '').trim();
      const selectedOfferFormPlacement = filterControl.get('offerFormPlacement')?.value;
      const offerFormPlacement: OfferFormPlacement = source === 'categoryRoot' && (
        selectedOfferFormPlacement === 'generalInfo' || selectedOfferFormPlacement === 'categorySection'
      )
        ? selectedOfferFormPlacement
        : 'none';

      if (!name) {
        throw new Error(`Filter ${filterIndex + 1}: name is required.`);
      }

      const payload: FilterPayload = {
        name,
        source
      };
      if (label) {
        payload.label = label;
      }

      if (source === 'categoryRoot') {
        if (!rootName) {
          throw new Error(`Filter "${name}": root name is required when source is categoryRoot.`);
        }
        payload.rootName = rootName;
        if (offerFormPlacement !== 'none') {
          payload.offerFormPlacement = offerFormPlacement;
        }
      } else {
        const options = this.getOptionsArray(filterIndex).controls
          .map((optionControl, optionIndex) => {
            const optionName = (optionControl.get('name')?.value ?? '').trim();
            const optionLabel = (optionControl.get('label')?.value ?? '').trim();
            if (!optionName) {
              throw new Error(`Filter "${name}", option ${optionIndex + 1}: name is required.`);
            }
            const optionPayload: { name: string; label?: string } = { name: optionName };
            if (optionLabel) {
              optionPayload.label = optionLabel;
            }
            return optionPayload;
          });
        payload.children = options;
      }

      return payload;
    });

    this.assertSingleGeneralInfoPlacement(payloads);

    return payloads;
  }

  private normalizeRuntimeSearchFilters(runtime: RawSearchFiltersConfig | null | undefined): {
    primaryCategoriesMode: PrimaryCategoriesMode;
    primaryRootName: string;
    filters: RawSearchFilter[];
  } {
    const mode: PrimaryCategoriesMode = runtime?.primaryCategoriesMode === 'rooted'
      ? 'rooted'
      : 'catalogFirstLevel';

    if (mode === 'catalogFirstLevel') {
      return {
        primaryCategoriesMode: 'catalogFirstLevel',
        primaryRootName: '',
        filters: []
      };
    }

    return {
      primaryCategoriesMode: 'rooted',
      primaryRootName: typeof runtime?.primaryRootName === 'string' ? runtime.primaryRootName.trim() : '',
      filters: Array.isArray(runtime?.filters) ? (runtime.filters as RawSearchFilter[]) : []
    };
  }

  private assertSingleGeneralInfoPlacement(filters: RawSearchFilter[]): void {
    const invalidPlacement = (filters || []).find((filter) =>
      filter?.source !== 'categoryRoot'
      && (filter?.offerFormPlacement === 'generalInfo' || filter?.offerFormPlacement === 'categorySection')
    );

    if (invalidPlacement) {
      throw new Error(`Filter "${invalidPlacement.name || 'unnamed'}": offer form placement is only supported for categoryRoot filters.`);
    }

    const generalInfoFilters = (filters || []).filter((filter) =>
      filter?.source === 'categoryRoot' && filter?.offerFormPlacement === 'generalInfo'
    );

    if (generalInfoFilters.length > 1) {
      throw new Error('Only one categoryRoot filter can be placed in the offer General Info section.');
    }
  }

  private requirePrimaryRootName(): string {
    const rootName = (this.searchFiltersForm.value.primaryRootName ?? '').trim();
    if (!rootName) {
      throw new Error('Primary root name is required when mode is rooted.');
    }
    return rootName;
  }

  private parseProvidedJson(raw: string): RawSearchFiltersConfig {
    const text = raw.trim();
    if (!text) {
      throw new Error('Please provide a JSON value.');
    }

    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Provided JSON must be an object.');
      }
      return parsed;
    } catch {
      throw new Error('Provided JSON is invalid.');
    }
  }

  private normalizeProvidedSearchFiltersForSave(parsed: RawSearchFiltersConfig): {
    primaryCategoriesMode: PrimaryCategoriesMode;
    primaryRootName: string;
    filters: RawSearchFilter[];
  } {
    if (Object.prototype.hasOwnProperty.call(parsed, 'searchFilters')) {
      throw new Error('Provide only the searchFilters JSON object, not the full /config payload.');
    }

    const normalized = this.normalizeRuntimeSearchFilters(parsed);
    this.assertSingleGeneralInfoPlacement(normalized.filters);

    return normalized;
  }

  /** `fallbackKey` is an i18n key (resolved by the toast's own `| translate` pipe). The
   * toast always shows that translated message; any raw backend/exception detail goes
   * behind its "view details" toggle instead of being baked into the shown text. */
  private handleError(error: unknown, fallbackKey: string): void {
    const failure = error as { error?: { error?: string }; message?: string } | null | undefined;
    const details = failure?.error?.error || failure?.message || undefined;
    this.notificationService.showError(fallbackKey, { details });
  }
}
