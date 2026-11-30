import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { AlertComponent } from 'src/app/shared/alert/alert.component';
import { BadgeComponent, BadgeStatus } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import {
  ClaimResult, ClaimStatus, ReadResult, TypeStatus, ValidationResult, deepEqual, readCredential, validateCredential,
} from './credential-validator';

/**
 * A claim that finds nothing in the credential passes (there is nothing to forbid), and so does one by name that the credential does
 * not have. Both are a warning and not a success: nothing was checked, which is also what a misspelt path or name looks like.
 */
const CLAIM_BADGE: Record<ClaimStatus, BadgeStatus> = {
  pass: 'success', noMatch: 'warning', skipped: 'warning', fail: 'danger', badPath: 'danger',
};
const TYPE_BADGE: Record<TypeStatus, BadgeStatus> = { checked: 'success', base: 'neutral', notCovered: 'danger' };

/**
 * Where a credential is pasted to see whether it would pass the credential configuration that is being edited, and why it does not when
 * it does not: the type that does not match, or the claim that fails with what it found and what it allows. It is judged here, in the
 * browser, as the credential is typed or pasted; nothing is sent anywhere and nobody's signature is checked.
 */
@Component({
  selector: 'app-credential-check-modal',
  standalone: true,
  imports: [TranslateModule, ModalComponent, ButtonComponent, AlertComponent, BadgeComponent, DynamicFormComponent],
  templateUrl: './credential-check-modal.component.html',
})
export class CredentialCheckModalComponent implements OnInit, OnChanges, OnDestroy {
  @Input() visible = false;
  /** The configuration to judge by, as the object that the characteristic holds; undefined when it is not JSON yet. */
  @Input() config: unknown;
  @Output() closed = new EventEmitter<void>();

  readonly fields: FormField[] = [{
    type: 'textarea', name: 'credential', label: 'CREDENTIAL_CHECK._input_label', rows: 9,
    placeholder: 'CREDENTIAL_CHECK._input_placeholder', dataCy: 'credentialCheckInput',
  }];
  readonly form = buildFormGroup(this.fields);

  readonly claimBadge = CLAIM_BADGE;
  readonly typeBadge = TYPE_BADGE;

  read: ReadResult = { ok: false, reason: 'empty' };
  result?: ValidationResult;

  private subscription?: Subscription;

  ngOnInit(): void {
    this.subscription = this.form.controls['credential'].valueChanges.subscribe(() => this.evaluate());
    this.evaluate();
  }

  ngOnChanges(): void {
    this.evaluate();
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  /** The type that the configuration is for, to say it when the credential does not have it. */
  get configType(): string {
    const type = (this.config as { credentialsType?: unknown } | undefined)?.credentialsType;
    return typeof type === 'string' ? type.trim() : '';
  }

  /** The types of the credential, to say them when the configuration does not apply to it. */
  get credentialTypes(): string {
    return this.result?.types.map((item) => item.type).join(', ') || '—';
  }

  /** A value as it is written in the credential, for the explanations. */
  show(value: unknown): string {
    return value === undefined ? '' : JSON.stringify(value);
  }

  /**
   * A value as it is shown in its own label: a text as it is, without quotes (the label already sets it apart), and anything else as
   * JSON, so that `18`, `true`, `null` and an object are not taken for texts. An empty text is shown as `""`, or its label would be empty.
   */
  display(value: unknown): string {
    if (typeof value === 'string') return value === '' ? '""' : value;
    return this.show(value);
  }

  /** What a claim found as values to show one by one: the items of a list, or the single value. */
  valuesOf(found: unknown): unknown[] {
    if (Array.isArray(found)) return found;
    return found === undefined ? [] : [found];
  }

  /** Whether a value that a claim found is one of those that it does not allow, to mark it. */
  isRejected(claim: ClaimResult, value: unknown): boolean {
    return (claim.rejected ?? []).some((rejected) => deepEqual(rejected, value));
  }

  /** Whether what a claim found is a list of several values, for which every one has to be allowed. */
  isList(value: unknown): boolean {
    return Array.isArray(value) && value.length > 1;
  }

  showAll(values: unknown[] | undefined): string {
    return (values ?? []).map((value) => this.show(value)).join(', ');
  }

  private evaluate(): void {
    this.read = readCredential(this.form.controls['credential'].value ?? '');
    this.result = this.read.ok ? validateCredential(this.read.credential, this.config) : undefined;
  }
}
