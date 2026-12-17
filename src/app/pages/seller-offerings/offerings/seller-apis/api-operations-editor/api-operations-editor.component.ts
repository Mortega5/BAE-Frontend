import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormGroup, ValidatorFn } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { API_ACTIONS, ApiAction, ApiOperation } from 'src/app/models/api-access.model';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { API_POLICY_TEMPLATE } from 'src/app/services/api-policy';
import { ClaimRestrictionsComponent } from 'src/app/shared/forms/claim-restrictions/claim-restrictions.component';
import { ClaimRestriction, PolicyClaim, withoutOrphans } from 'src/app/shared/forms/claim-restrictions/claim-restrictions';
import { operationErrors } from '../api-validation';

interface OperationRow {
  group: FormGroup;
  /** What the row shows now: the guided fields, or the custom policy's when that access is chosen. */
  fields: FormField[];
  guidedFields: FormField[];
  customFields: FormField[];
  /** Whether the row shows its fields or only its summary (id, access and path). */
  open: boolean;
  /** Whether the row has finished opening: until then its content is clipped by the animation, and after it a dropdown can go past its edge. */
  settled: boolean;
  /** Whether the access was custom the last time it was looked at, to tell a row that turns custom now from one that already was. */
  custom?: boolean;
  /** Conditions on the claims of the buyer's credential, which a guided policy adds to its path. */
  restrictions: ClaimRestriction[];
  subscription?: Subscription;
}

/** What the collapse of a row lasts: the same as the `duration-300` of its template. */
const COLLAPSE_MS = 300;
/** Messages of the checks that are not "required" (the dynamic form already says that one). */
const ERROR_MESSAGES: Record<string, string> = {
  id_format: 'API_ACCESS._err_id_format',
  id_duplicate: 'API_ACCESS._err_id_duplicate',
  path_slash: 'API_ACCESS._err_path_slash',
  path_query: 'API_ACCESS._err_path_query',
  path_dots: 'API_ACCESS._err_path_dots',
  path_empty_segment: 'API_ACCESS._err_path_empty_segment',
  path_param: 'API_ACCESS._err_path_param',
  path_param_duplicate: 'API_ACCESS._err_path_param_duplicate',
  // The errors of a custom policy are the translation keys themselves
  ...Object.fromEntries(['empty', 'invalid_json', 'not_object', 'permission', 'assignee', 'target']
    .map(error => [`DATASETS._policy_error_${error}`, `DATASETS._policy_error_${error}`])),
};

/** Rows of the API's policies: id, access, path and description, each row a dynamic form; a custom policy has the ODRL
 * policy to write instead of the path. Emits a new list on every edit; the parent owns the data. */
@Component({
    selector: 'app-api-operations-editor',
    imports: [TranslatePipe, ButtonComponent, DynamicFormComponent, ClaimRestrictionsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './api-operations-editor.component.html'
})
export class ApiOperationsEditorComponent implements OnChanges, OnDestroy {
  private cdr = inject(ChangeDetectorRef);

  @Input() operations: ApiOperation[] = [];
  /** The operations can be seen and not changed. */
  @Input() readonly = false;
  /** The claims of the credentials configuration of the API, which the guided policies can be restricted by. */
  @Input() claims: PolicyClaim[] = [];
  @Output() operationsChange = new EventEmitter<ApiOperation[]>();

  rows: OperationRow[] = [];
  /** What this editor last sent up, so the parent handing it back is not mistaken for a new list. */
  private lastEmitted: ApiOperation[] | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    const claims = changes['claims'];
    if (claims && !claims.firstChange && !this.readonly && ((claims.previousValue as PolicyClaim[] | undefined) ?? []).length > 0) this.dropOrphans();
    if ((changes['operations'] && this.operations !== this.lastEmitted) || changes['readonly']) {
      this.rows.forEach(row => row.subscription?.unsubscribe());
      // Rows loaded with the API start folded: only a new one is worth opening
      this.rows = this.operations.map(operation => this.buildRow(operation, false));
      this.revalidate();
    }
  }

  ngOnDestroy(): void {
    this.rows.forEach(row => row.subscription?.unsubscribe());
  }

  setRestrictions(row: OperationRow, restrictions: ClaimRestriction[]): void {
    row.restrictions = restrictions;
    this.emit();
  }
  /** Whether a row can be restricted by claims: a custom policy says its own conditions. */
  restrictable(row: OperationRow): boolean {
    return this.claims.length > 0 && row.group.get('action')?.value !== 'custom';
  }
  /** The conditions whose claim the credentials no longer have go with it. Not done while the credentials are still being loaded (no claims yet). */
  private dropOrphans(): void {
    let changed = false;
    for (const row of this.rows) {
      const kept = withoutOrphans(row.restrictions, this.claims);
      if (kept.length !== row.restrictions.length) {
        row.restrictions = kept;
        changed = true;
      }
    }
    if (changed) this.emit();
  }
  add(): void {
    this.rows = [...this.rows, this.buildRow({ id: '', action: 'read', path: '', description: '' }, true)];
    this.revalidate();
    this.emit();
  }

  remove(index: number): void {
    this.rows[index].subscription?.unsubscribe();
    this.rows = this.rows.filter((_, i) => i !== index);
    this.revalidate();
    this.emit();
  }

  toggle(row: OperationRow): void {
    // Folding a row with problems must not hide them: they show in its summary
    if (row.open) row.group.markAllAsTouched();
    row.open = !row.open;
    row.settled = false;
    if (row.open) setTimeout(() => { row.settled = row.open; }, COLLAPSE_MS);
  }

  /** What the folded row shows: the operation as the seller has typed it so far. */
  summary(row: OperationRow): ApiOperation {
    return this.operationOf(row);
  }

  hasProblems(row: OperationRow): boolean {
    return row.group.invalid && row.group.touched;
  }

  private buildRow(operation: ApiOperation, open: boolean): OperationRow {
    const row = { open, settled: open, restrictions: operation.restrictions ?? [] } as OperationRow;
    const id: FormField = {
        type: 'string', name: 'id', readonly: this.readonly, label: 'API_ACCESS._operation_id', required: true, colSpan: 1, dataCy: 'apiOperationId',
        placeholder: 'API_ACCESS._operation_id_placeholder', validators: [this.checkOf(row, 'id')], errorMessages: ERROR_MESSAGES,
      };
    const action: FormField = {
        // A dropdown that says under each access what it allows
        type: 'select', name: 'action', readonly: this.readonly, label: 'API_ACCESS._operation_action', required: true, colSpan: 1, dataCy: 'apiOperationAction',
        searchable: true, showSearch: false,
        options: API_ACTIONS.map(value => ({ value, label: `API_ACCESS._action_${value}`, subtitle: `API_ACCESS._action_${value}_desc` })),
      };
    const path: FormField = {
        type: 'string', name: 'path', readonly: this.readonly, label: 'API_ACCESS._operation_path', required: true, colSpan: 1, dataCy: 'apiOperationPath',
        placeholder: 'API_ACCESS._operation_path_placeholder', validators: [this.checkOf(row, 'path')], errorMessages: ERROR_MESSAGES,
      };
    const policy: FormField = {
        type: 'odrlPolicy', name: 'policy', readonly: this.readonly, label: 'API_ACCESS._operation_policy', help: 'API_ACCESS._operation_policy_hint',
        colSpan: 3, rows: 12, required: true, predefined: true, dataCy: 'apiOperationPolicy',
        validators: [this.checkOf(row, 'policy')], errorMessages: ERROR_MESSAGES,
      };
    const description: FormField = {
      type: 'textarea', name: 'description', readonly: this.readonly, label: 'API_ACCESS._operation_description', placeholder: 'API_ACCESS._operation_description_placeholder',
    };
    row.guidedFields = [id, action, path, description];
    row.customFields = [id, action, policy, description];
    row.fields = row.guidedFields;
    row.group = buildFormGroup([id, action, path, policy, description]);
    row.group.patchValue({
      id: operation.id, action: operation.action, path: operation.path, policy: operation.policy ?? '', description: operation.description ?? '',
    }, { emitEvent: false });
    this.syncAccess(row);
    row.subscription = row.group.valueChanges.subscribe(() => {
      this.syncAccess(row);
      this.revalidate();
      this.emit();
      this.cdr.markForCheck();
    });
    return row;
  }

  /** A custom policy has no path (it says its own target) and a guided one has no policy: the fields of the other
   * access are off, which also keeps them out of the form's validity. */
  private syncAccess(row: OperationRow): void {
    const custom = row.group.get('action')?.value === 'custom';
    const path = row.group.get('path')!;
    const policy = row.group.get('policy')!;
    row.fields = custom ? row.customFields : row.guidedFields;
    // The template is a starting point for a row that turns custom: one whose policy the seller emptied stays empty, and is asked for
    const turnsCustom = custom && !row.custom;
    row.custom = custom;
    if (custom) {
      path.disable({ emitEvent: false });
      policy.enable({ emitEvent: false });
      if (turnsCustom && !policy.value?.trim()) policy.setValue(API_POLICY_TEMPLATE, { emitEvent: false });
    } else {
      policy.disable({ emitEvent: false });
      path.enable({ emitEvent: false });
    }
  }

  /** A check that needs the other rows (an id used twice), read lazily so it follows rows being added and removed.
   * "Required" is left to the dynamic form. */
  private checkOf(row: OperationRow, field: 'id' | 'path' | 'policy'): ValidatorFn {
    return () => {
      const error: string | undefined = operationErrors(this.currentOperations())[this.rows.indexOf(row)]?.[field];
      return error && !error.endsWith('_required') ? { [error]: true } : null;
    };
  }

  /** Rows judge each other (ids must be unique), so a change in one can make another valid or not. */
  private revalidate(): void {
    this.rows.forEach(row => ['id', 'path', 'policy'].forEach(name => row.group.get(name)?.updateValueAndValidity({ emitEvent: false })));
  }

  private operationOf(row: OperationRow): ApiOperation {
    const value = row.group.getRawValue();
    const operation: ApiOperation = { id: value.id ?? '', action: value.action as ApiAction, path: value.path ?? '', description: value.description ?? '' };
    if (operation.action === 'custom') {
      operation.path = '';
      operation.policy = value.policy ?? '';
    } else if (row.restrictions.length > 0) {
      operation.restrictions = row.restrictions;
    }
    return operation;
  }

  private currentOperations(): ApiOperation[] {
    return this.rows.map(row => this.operationOf(row));
  }

  private emit(): void {
    this.lastEmitted = this.currentOperations();
    this.operationsChange.emit(this.lastEmitted);
  }
}
