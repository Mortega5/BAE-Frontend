import type { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { FormControl, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { NotificationService } from 'src/app/services/notification.service';
import { noWhitespaceValidator } from 'src/app/validators/validators';
import { environment } from 'src/environments/environment';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { LoadingSpinnerComponent } from '../../../shared/loading-spinner/loading-spinner.component';
import { DynamicFormComponent } from '../../../shared/forms/dynamic-form/dynamic-form.component';
import { ButtonComponent } from '../../../shared/button/button.component';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'default-catalog',
    templateUrl: './default-catalog.component.html',
    styleUrl: './default-catalog.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, LoadingSpinnerComponent, DynamicFormComponent, FormsModule, ReactiveFormsModule, ButtonComponent, TranslatePipe]
})
export class DefaultCatalogComponent implements OnInit {
  private api = inject(ApiServiceService);
  private cdr = inject(ChangeDetectorRef);
  private notificationService = inject(NotificationService);

  loading = false;
  loadingDefaultCatalog = false;
  defaultCatalogId = '';

  defaultCatalogFormFields: FormField[] = [
    { type: 'string', name: 'name', label: 'ADMIN._name', required: true, maxLength: 100, dataCy: 'adminDefaultCatalogName' },
    { type: 'markdownTextarea', name: 'description', label: 'CREATE_CATALOG._description', dataCy: 'adminDefaultCatalogDescription' },
  ];

  defaultCatalogForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.maxLength(100), noWhitespaceValidator]),
    description: new FormControl('', [Validators.maxLength(100000)])
  });

  ngOnInit() {
    void this.loadDefaultCatalogInfo();
  }

  async loadDefaultCatalogInfo() {
    this.defaultCatalogId = environment.DFT_CATALOG_ID ?? '';

    if (!this.defaultCatalogId) {
      return;
    }

    this.loadingDefaultCatalog = true;
    try {
      const catalog = await this.api.getCatalog(this.defaultCatalogId);
      this.defaultCatalogForm.patchValue({
        name: catalog?.name ?? '',
        description: catalog?.description ?? ''
      });
    } catch (error) {
      this.defaultCatalogId = '';
      this.handleError(error, 'There was an error while loading the default catalog.');
    } finally {
      this.loadingDefaultCatalog = false;
      this.cdr.markForCheck();
    }
  }

  /** The default catalog is the platform's: the proxy makes sure there is one when it starts and its id never changes, so only its name and
   * description are edited. */
  async saveDefaultCatalog() {
    if (!this.defaultCatalogId || this.defaultCatalogForm.invalid || this.loading) {
      this.defaultCatalogForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    try {
      await firstValueFrom(this.api.updateAdminCatalog({
        name: this.defaultCatalogForm.value.name?.trim(),
        description: this.defaultCatalogForm.value.description ?? ''
      }, this.defaultCatalogId));

      this.notificationService.showSuccess('ADMIN._defaultCatalogSaveSuccess');
    } catch (error) {
      this.handleError(error, 'ADMIN._defaultCatalogSaveError');
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  /** `fallbackKey` is an i18n key (resolved by the toast's own `| translate` pipe). The
   * toast always shows that translated message; any raw backend/exception detail goes
   * behind its "view details" toggle instead of being baked into the shown text. */
  private handleError(error: unknown, fallbackKey: string) {
    const httpError = error as HttpErrorResponse | undefined;
    const details = httpError?.error?.error || httpError?.message || undefined;
    this.notificationService.showError(fallbackKey, { details });
  }
}
