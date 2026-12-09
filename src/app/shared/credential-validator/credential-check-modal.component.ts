import { Component, ChangeDetectorRef, EventEmitter, inject, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { AlertComponent } from 'src/app/shared/alert/alert.component';
import { BadgeComponent, BadgeStatus } from 'src/app/shared/badge/badge.component';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { SegmentedToggleComponent, SegmentedToggleOption } from 'src/app/shared/segmented-toggle/segmented-toggle.component';
import {
  ClaimResult, ClaimStatus, ReadResult, SessionCredentialResult, TypeStatus, ValidationResult, deepEqual, readCredential,
  readSessionCredential, validateCredential,
} from './credential-validator';

/**
 * A claim that finds nothing in the credential passes (there is nothing to forbid), and so does one by name that the credential does
 * not have. Both are a warning and not a success: nothing was checked, which is also what a misspelt path or name looks like.
 */
const CLAIM_BADGE: Record<ClaimStatus, BadgeStatus> = {
  pass: 'success', noMatch: 'warning', skipped: 'warning', fail: 'danger', badPath: 'danger',
};
const TYPE_BADGE: Record<TypeStatus, BadgeStatus> = { checked: 'success', base: 'neutral', notCovered: 'danger' };

/** What can be checked: a credential that is pasted, or the one of the session (when there is one). */
const SOURCE_OPTIONS: SegmentedToggleOption[] = [
  { value: 'paste', label: 'CREDENTIAL_CHECK._source_paste', dataCy: 'credentialCheckSourcePaste' },
  { value: 'mine', label: 'CREDENTIAL_CHECK._source_mine', dataCy: 'credentialCheckSourceMine' },
];

/**
 * Where a credential is pasted to see whether it would pass the credential configuration that is being edited, and why it does not when
 * it does not: the type that does not match, or the claim that fails with what it found and what it allows. It is judged here, in the
 * browser, as the credential is typed or pasted; nothing is sent anywhere and nobody's signature is checked.
 */
@Component({
    selector: 'app-credential-check-modal',
    imports: [TranslatePipe, ModalComponent, ButtonComponent, AlertComponent, BadgeComponent, DynamicFormComponent, SegmentedToggleComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './credential-check-modal.component.html'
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
  readonly sourceOptions = SOURCE_OPTIONS;

  read: ReadResult = { ok: false, reason: 'empty' };
  result?: ValidationResult;

  /** The credential that the user logged in with, if they did with one: what the button "use mine" would check. */
  session: SessionCredentialResult = { ok: false, reason: 'noSession' };
  /** Whether what is being checked is the credential of the session. It is never shown, nor put in the text area. */
  usingSession = false;

  private readonly localStorage = inject(LocalStorageService);
  private readonly cdr = inject(ChangeDetectorRef);

  private subscription?: Subscription;

  ngOnInit(): void {
    this.subscription = this.form.controls['credential'].valueChanges.subscribe(() => {
      this.evaluate();
      // The result is derived from the control: draw it whoever changed the value
      this.cdr.markForCheck();
    });
    this.evaluate();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']) {
      // The credential of the session is looked at when the modal opens (the token is renewed from time to time), and what was used of it
      // is let go when it closes: nothing of it stays in the page while the modal is not there
      this.usingSession = false;
      this.session = this.visible
        ? readSessionCredential(this.localStorage.getValidLoginInfo()?.token)
        : { ok: false, reason: 'noSession' };
    }
    this.evaluate();
  }

  /**
   * Which credential is checked: the one that is pasted, or the one of the session. The credential of the session is not shown: only
   * what the configuration looks at is. The toggle is always there to go back, and it is not offered when there is none to use.
   */
  setSource(source: string): void {
    this.usingSession = source === 'mine' && this.session.ok;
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
    const session = this.session;
    this.read = this.usingSession && session.ok
      ? { ok: true, credential: session.credential }
      : readCredential(this.form.controls['credential'].value ?? '');
    this.result = this.read.ok ? validateCredential(this.read.credential, this.config) : undefined;
  }
}
