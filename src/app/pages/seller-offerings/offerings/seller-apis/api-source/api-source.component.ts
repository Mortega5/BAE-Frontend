import { ChangeDetectorRef, Component, DoCheck, Input, inject } from '@angular/core';
import { CredentialsConfigSectionComponent } from 'src/app/shared/forms/credentials-config/credentials-config-section.component';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { claimsOf, PolicyClaim } from 'src/app/shared/forms/claim-restrictions/claim-restrictions';
import { ApiDefinitionFieldsComponent } from '../api-definition-fields/api-definition-fields.component';
import { ApiSourceModel } from './api-source.model';

/** The step of a form that sells an API: how it is had and, for a new one, its operations. What reusing an API shows (the API or
 * the product picked) is given by the form, as the content of this one. Without a `choice` the API is always a new one. */
@Component({
    selector: 'app-api-source',
    imports: [DynamicFormComponent, ApiDefinitionFieldsComponent, CredentialsConfigSectionComponent],
    host: { class: 'flex flex-col gap-5' },
    template: `
    @if (choice) {
    <app-dynamic-form class="block" [fields]="model.sourceFields" [formGroup]="model.sourceForm" />
    }
    @if (credentials && (!model.existing || credentialsOnExisting)) {
    <!-- Before the policies of the operations, which can be restricted by their claims: the credentials the buyer has to present, kept in the product of the API -->
    <app-credentials-config-section [model]="model.credentials" dataCy="apiCredentialsConfiguration" titleKey="API_ACCESS._credentials_title"
      descKey="API_ACCESS._credentials_desc" requiredKey="API_ACCESS._credentials_required" [readonly]="readonly" />
    }
    @if (model.existing) {
    <div animate.enter="anim-swap" class="w-full">
      <ng-content />
    </div>
    } @else {
    <div animate.enter="anim-swap">
      <app-api-definition-fields [operations]="model.operations" [readonly]="readonly" [claims]="claims" (operationsChange)="model.setOperations($event)" />
    </div>
    }
  `
})
export class ApiSourceComponent implements DoCheck {
  private readonly cdr = inject(ChangeDetectorRef);
  private seen = '';

  /** What the view reads of the model changes in the model (the forms it holds, set by the form that owns it): compared on every check of the parent. */
  ngDoCheck(): void {
    const m = this.model;
    if (!m) return;
    const seen = `${m.existing}|${m.operations.length}|${m.credentials.required}|${m.credentials.text}`;
    if (seen !== this.seen) {
      this.seen = seen;
      this.cdr.markForCheck();
    }
  }

  @Input({ required: true }) model!: ApiSourceModel;
  /** The seller chooses between a new API and one they already have. */
  @Input() choice = true;
  /** Asks for the credentials configuration of the API's product, before its operations (their policies can be restricted by its claims). Each form that asks for it keeps it where it belongs: the product of the API, or the API itself. */
  @Input() credentials = false;
  /** The credentials are asked for when the API reused is picked too, for the form whose product is always a new one (the offer's reuses the product, which has its own). */
  @Input() credentialsOnExisting = false;
  /** The operations (the policies of the API) and its credentials can be seen and not changed. */
  @Input() readonly = false;

  /** What the policies can be restricted by: the claims of the credentials configuration, when the form asks for one. */
  get claims(): PolicyClaim[] {
    const text = this.credentials ? this.model.credentialsText : '';
    if (text !== this.claimsOfText) {
      this.claimsOfText = text;
      this.cachedClaims = text ? claimsOf(this.model.credentialsObject) : [];
    }
    return this.cachedClaims;
  }
  /** The claims are worked out again only when the text of the configuration changes, so that the inputs below keep their value between checks. */
  private claimsOfText = '';
  private cachedClaims: PolicyClaim[] = [];
}
