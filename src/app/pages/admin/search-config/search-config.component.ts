import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { NotificationService } from 'src/app/services/notification.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { LoadingSpinnerComponent } from 'src/app/shared/loading-spinner/loading-spinner.component';
import { environment } from 'src/environments/environment';

/** Where the proxy sends marketplace searches (`keyword`) and how it builds the engine's query. */
/** The search settings as the proxy stores them: nothing is guaranteed, so each field is checked when read. */
interface RawSearchSettings {
  searchUrl?: unknown;
  url?: unknown;
  useQueryKeyword?: unknown;
}

/** Either the settings themselves or nested under `search`. */
interface RawSearchConfig extends RawSearchSettings {
  search?: RawSearchSettings;
}

@Component({
    selector: 'search-config',
    imports: [TranslatePipe, ContentCardComponent, DynamicFormComponent, ButtonComponent, LoadingSpinnerComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './search-config.component.html'
})
export class SearchConfigComponent implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private notificationService = inject(NotificationService);

  loading = false;
  saving = false;

  readonly fields: FormField[] = [
    { type: 'string', name: 'searchUrl', label: 'ADMIN.SEARCH_CONFIG._search_url', help: 'ADMIN.SEARCH_CONFIG._search_url_help', dataCy: 'adminSearchUrl' },
    {
      type: 'boolean', name: 'useQueryKeyword', label: 'ADMIN.SEARCH_CONFIG._use_query_keyword',
      help: 'ADMIN.SEARCH_CONFIG._use_query_keyword_hint', dataCy: 'adminSearchUseQueryKeyword'
    },
  ];
  readonly form = buildFormGroup(this.fields);

  private readonly url = `${environment.BASE_URL}/config/search`;

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    try {
      this.applyConfig(await firstValueFrom(this.http.get<RawSearchConfig>(this.url)));
    } catch (error: unknown) {
      this.notificationService.showError('ADMIN.SEARCH_CONFIG._load_error', { details: this.errorDetail(error) });
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  async save(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    try {
      const payload = {
        searchUrl: (this.form.value.searchUrl ?? '').trim(),
        useQueryKeyword: this.form.value.useQueryKeyword === true,
      };
      await firstValueFrom(this.http.patch<unknown>(this.url, payload));
      this.applyConfig(await firstValueFrom(this.http.get<RawSearchConfig>(this.url)));
      this.notificationService.showSuccess('ADMIN.SEARCH_CONFIG._save_success');
    } catch (error: unknown) {
      this.notificationService.showError('ADMIN.SEARCH_CONFIG._save_error', { details: this.errorDetail(error) });
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  /** The proxy has returned the settings both flat and nested under `search`. */
  private applyConfig(config: RawSearchConfig): void {
    const search: RawSearchSettings = config?.search && typeof config.search === 'object' ? config.search : config;
    const url = search?.searchUrl ?? search?.url;
    this.form.reset({
      searchUrl: typeof url === 'string' ? url.trim() : '',
      useQueryKeyword: search?.useQueryKeyword === true,
    });
  }

  private errorDetail(error: unknown): string | undefined {
    const httpError = error as HttpErrorResponse | undefined;
    return httpError?.error?.error || httpError?.error?.message || httpError?.message || undefined;
  }
}
