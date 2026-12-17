import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { AbstractControl, FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { NotificationService } from 'src/app/services/notification.service';
import {
  applyRuntimeFeaturesConfig,
  FEATURE_FLAG_DEFINITIONS,
  FeatureFlagDefinition,
  readFeaturesConfig
} from 'src/app/data/featuresConfig';
import { environment } from 'src/environments/environment';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { LoadingSpinnerComponent } from '../../../shared/loading-spinner/loading-spinner.component';
import { SearchInputComponent } from '../../../shared/search-input/search-input.component';
import { ItemCardComponent } from '../../../shared/item-card/item-card.component';
import { ButtonComponent } from '../../../shared/button/button.component';

/** Lowercase and without accents, so that "presupuesto" finds "Presupuestos". */
const normalize = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

type FeatureFlagFormGroup = FormGroup<{
  key: FormControl<string>;
  enabled: FormControl<boolean>;
}>;

@Component({
    selector: 'features-config',
    templateUrl: './features-config.component.html',
    styleUrl: './features-config.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, LoadingSpinnerComponent, SearchInputComponent, FormsModule, ReactiveFormsModule, ItemCardComponent, ButtonComponent, TranslatePipe]
})
export class FeaturesConfigComponent implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private translate = inject(TranslateService);
  private notificationService = inject(NotificationService);

  readonly definitions = FEATURE_FLAG_DEFINITIONS;
  loading = false;
  saving = false;

  /** Narrows the features that are shown; every feature stays in the form, so saving does not drop the hidden ones. */
  readonly searchField = new FormControl<string | null>(null);

  featuresForm = new FormGroup({
    flags: new FormArray<FeatureFlagFormGroup>([])
  });

  ngOnInit(): void {
    void this.loadConfig();
  }

  get flagsArray(): FormArray<FeatureFlagFormGroup> {
    return this.featuresForm.get('flags') as FormArray<FeatureFlagFormGroup>;
  }

  /** Whether a feature matches what was typed: every word of it must be in its name, its description or its key. */
  isVisible(flagControl: AbstractControl): boolean {
    const words = normalize(this.searchField.value ?? '').split(/\s+/).filter(Boolean);
    if (words.length === 0) return true;
    const key: string = flagControl.get('key')?.value ?? '';
    const definition = this.getDefinition(key);
    const text = normalize([
      key,
      definition ? this.translate.instant(definition.labelKey) : '',
      definition ? this.translate.instant(definition.descriptionKey) : '',
    ].join(' '));
    return words.every(word => text.includes(word));
  }

  get hasMatches(): boolean {
    return this.flagsArray.controls.some(flagControl => this.isVisible(flagControl));
  }

  getDefinition(key: string): FeatureFlagDefinition | undefined {
    return this.definitions.find(definition => definition.key === key);
  }

  async loadConfig(): Promise<void> {
    this.loading = true;

    try {
      await this.syncFromBackend();
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN.FEATURES._load_error');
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
      const payload = this.buildFeaturesPayload();
      const url = `${environment.BASE_URL}/config/features`;
      // The proxy answers with the effective flags it stored: apply those, not what was sent
      const effective = await firstValueFrom(this.http.patch<unknown>(url, payload));

      applyRuntimeFeaturesConfig(effective);
      this.loadFeatureFlags(readFeaturesConfig(effective));

      this.notificationService.showSuccess('ADMIN.FEATURES._save_success');
    } catch (error: unknown) {
      this.handleError(error, 'ADMIN.FEATURES._save_error');
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  private async syncFromBackend(): Promise<void> {
    const url = `${environment.BASE_URL}/config`;
    const config = await firstValueFrom(this.http.get<unknown>(url));
    const features = readFeaturesConfig(config);
    this.loadFeatureFlags(features);
  }

  private loadFeatureFlags(features: Record<string, boolean | undefined>): void {
    while (this.flagsArray.length > 0) {
      this.flagsArray.removeAt(0);
    }

    for (const definition of this.definitions) {
      this.flagsArray.push(this.createFeatureGroup(definition.key, features[definition.key] ?? false));
    }
  }

  private createFeatureGroup(key: string, enabled: boolean): FeatureFlagFormGroup {
    return new FormGroup({
      key: new FormControl<string>(key, { nonNullable: true }),
      enabled: new FormControl<boolean>(enabled, { nonNullable: true })
    });
  }

  private buildFeaturesPayload(): Record<string, boolean> {
    const payload: Record<string, boolean> = {};
    const seenKeys = new Set<string>();

    this.flagsArray.controls.forEach((flagControl, index) => {
      const key = (flagControl.get('key')?.value ?? '').trim();
      const enabled = flagControl.get('enabled')?.value === true;

      if (!key) {
        throw new Error(this.translate.instant('ADMIN.FEATURES._key_required_error', { index: index + 1 }));
      }
      if (seenKeys.has(key)) {
        throw new Error(this.translate.instant('ADMIN.FEATURES._duplicated_key_error', { key }));
      }

      seenKeys.add(key);
      payload[key] = enabled;
    });

    return payload;
  }

  private handleError(error: unknown, fallbackMessage: string): void {
    const httpError = error as HttpErrorResponse | undefined;
    let message: string;
    if (httpError?.error?.error) {
      message = this.translate.instant('ERRORS._error_prefix', { message: httpError.error.error });
    } else if (httpError?.message) {
      message = httpError.message;
    } else {
      message = fallbackMessage;
    }

    this.notificationService.showError(message);
  }
}
