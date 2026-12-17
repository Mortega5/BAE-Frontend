import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PolicyClaim } from 'src/app/shared/forms/claim-restrictions/claim-restrictions';
import { ApiOperation } from 'src/app/models/api-access.model';
import { ApiOperationsEditorComponent } from '../api-operations-editor/api-operations-editor.component';

/** The operations of an API, as its offer asks for them (where it is served from is in the general information). The same form when the
 * API is made with the offer and when the offer edits it. The parent owns the data. */
@Component({
    selector: 'app-api-definition-fields',
    imports: [TranslatePipe, ApiOperationsEditorComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './api-definition-fields.component.html'
})
export class ApiDefinitionFieldsComponent {
  @Input() operations: ApiOperation[] = [];
  @Input() readonly = false;
  /** The claims of the API's credentials that its policies can be restricted by. */
  @Input() claims: PolicyClaim[] = [];
  @Output() operationsChange = new EventEmitter<ApiOperation[]>();
}
