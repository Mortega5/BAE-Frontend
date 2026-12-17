import { HttpClient } from '@angular/common/http';
import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { FormGroup, FormControl, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';
import { NotificationService } from 'src/app/services/notification.service';
import { environment } from 'src/environments/environment';
import { ContentCardComponent } from '../../../shared/content-card/content-card.component';
import { DynamicFormComponent } from '../../../shared/forms/dynamic-form/dynamic-form.component';
import { ButtonComponent } from '../../../shared/button/button.component';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'verification',
    templateUrl: './verification.component.html',
    styleUrl: './verification.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ContentCardComponent, DynamicFormComponent, FormsModule, ReactiveFormsModule, ButtonComponent, TranslatePipe]
})
export class VerificationComponent {
  private router = inject(Router);
  private http = inject(HttpClient);
  private notificationService = inject(NotificationService);


  verificationFormFields: FormField[] = [
    { type: 'string', name: 'productId', label: 'ADMIN._productId', required: true, dataCy: 'adminVerificationProductId' },
    { type: 'textarea', name: 'vc', label: 'ADMIN._vc', required: true, rows: 8, placeholder: 'Add credential...', dataCy: 'adminVerifiableCredential' },
  ];

  verificationForm = new FormGroup({
    productId: new FormControl('', [Validators.required]),
    vc: new FormControl('', [Validators.required]),
  });

  goBack() {
    this.router.navigate([AdminPaths.categories.list()]);
  }

  verifyCredential() {
    // Get the product specification
    const url = `${environment.BASE_URL}/admin/uploadcertificate/${this.verificationForm.value.productId}`;
    const body = {
      vc: this.verificationForm.value.vc
    }

    return this.http.patch<unknown>(url, body).subscribe({
      next: () => {
        this.notificationService.showSuccess('ADMIN._verificationSuccess');
        this.goBack();
      },
      error: error => {
        console.error('There was an error while updating!', error);
        const details = error?.error?.error || error?.error?.message || error?.message;
        this.notificationService.showError('ADMIN._verificationError', details ? { details } : undefined);
      }
    })
  }
}
