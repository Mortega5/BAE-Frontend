import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { AssetType } from 'src/app/models/asset-type.model';
import { FormField } from 'src/app/models/formFields/form-field.model';
import { DynamicFormComponent } from 'src/app/shared/forms/dynamic-form/dynamic-form.component';
import { ManagedFileComponent } from 'src/app/shared/managed-file/managed-file.component';

/**
 * The step of a service or a resource that is of a type of asset (a plugin): the file it works on, when the type asks for one, and the
 * fields the plugin describes. What it shows is kept by an `AssetTypeDetails` of the form that owns the step; the inputs are what that
 * holds, and are replaced (never changed in place) each time a type is chosen, so the component can be OnPush.
 */
@Component({
  selector: 'app-asset-type-details',
  standalone: true,
  imports: [TranslateModule, DynamicFormComponent, ManagedFileComponent],
  templateUrl: './asset-type-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AssetTypeDetailsComponent {
  @Input({ required: true }) type!: AssetType;
  /** The prefix of the keys of the texts: CREATE_SERV_SPEC or CREATE_RES_SPEC. */
  @Input({ required: true }) i18nPrefix!: string;
  @Input() fileFields: FormField[] = [];
  @Input() fileForm: FormGroup = new FormGroup({});
  @Input() metadataFields: FormField[] = [];
  @Input() metadataForm: FormGroup = new FormGroup({});
  /** The id of the asset that keeps the file already saved; it is shown while no other file is picked. */
  @Input() storedFileId = '';
  @Input() pickedFile = false;
}
