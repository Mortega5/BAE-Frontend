import { HttpErrorResponse, HttpEventType, HttpResponse } from '@angular/common/http';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { Dataset, DatasetService } from 'src/app/services/dataset.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { environment } from 'src/environments/environment';
import { ResourceSpecFormComponent } from './resource-spec-form.component';

describe('ResourceSpecFormComponent (dataset made before files were services)', () => {
  let component: ResourceSpecFormComponent;
  let fixture: ComponentFixture<ResourceSpecFormComponent>;
  let datasetSpy: jasmine.SpyObj<DatasetService>;
  let resSpecSpy: jasmine.SpyObj<ResourceSpecServiceService>;
  let notificationSpy: jasmine.SpyObj<NotificationService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let originalFlag: boolean;
  let originalFilesFlag: boolean;
  let routeData: any;
  const csv = new File(['a,b'], 'madrid-consumption.2025.csv', { type: 'text/csv' });
  const flush = () => new Promise<void>(resolve => setTimeout(resolve));
  const done = (body: Partial<Dataset>) => new HttpResponse({ body: body as Dataset });

  async function setup(data: any, paramId?: string) {
    routeData = data;
    await TestBed.configureTestingModule({
      imports: [ResourceSpecFormComponent, TranslateModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: { snapshot: { data: routeData, paramMap: { get: () => paramId } } } },
        { provide: DatasetService, useValue: datasetSpy },
        { provide: ResourceSpecServiceService, useValue: resSpecSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: LocalStorageService, useValue: { getValidLoginInfo: () => ({ id: 'u', logged_as: 'u', partyId: 'org-1' }) } },
        { provide: EventMessageService, useValue: { messages$: new Subject<any>().asObservable() } },
      ],
    }).overrideComponent(ResourceSpecFormComponent, { set: { template: '' } }).compileComponents();
    fixture = TestBed.createComponent(ResourceSpecFormComponent);
    component = fixture.componentInstance;
    await component.ngOnInit();
  }

  beforeEach(() => {
    originalFlag = environment.DATASETS_ENABLED;
    environment.DATASETS_ENABLED = true;
    originalFilesFlag = environment.DATASET_FILES_ENABLED;
    environment.DATASET_FILES_ENABLED = true;
    datasetSpy = jasmine.createSpyObj<DatasetService>('DatasetService', ['create', 'get', 'replaceFile', 'remove']);
    resSpecSpy = jasmine.createSpyObj<ResourceSpecServiceService>('ResourceSpecServiceService', ['getResSpecById', 'updateResSpec', 'postResSpec', 'deleteResSpec']);
    notificationSpy = jasmine.createSpyObj<NotificationService>('NotificationService', ['showSuccess', 'showError', 'showInfo']);
    routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate']);
  });

  afterEach(() => { environment.DATASETS_ENABLED = originalFlag; environment.DATASET_FILES_ENABLED = originalFilesFlag; });

  describe('create', () => {
    it('does not offer the Dataset template: datasets are made in the service form, files included', async () => {
      await setup({ mode: 'create' });
      const values = () => (component.generalFormFields.find(f => f.name === 'baseTemplate') as any).options.map((o: any) => o.value);
      expect(values()).not.toContain('dataset');
      expect(component.datasetMode).toBeFalse();
      component.embedded = true;
      expect(values()).not.toContain('dataset');
    });
  });

  describe('update', () => {
    const res = { id: 'rs-1', name: 'DS', description: 'd', category: 'dataset', lifecycleStatus: 'Launched', resourceSpecCharacteristic: [{ name: 'fileId' }] };

    beforeEach(async () => {
      resSpecSpy.getResSpecById.and.resolveTo(res);
      datasetSpy.get.and.returnValue(of({ id: 'rs-1', name: 'DS', checksum: 'sha256:x', size: 2048, mimeType: 'text/csv', visibility: 'custom' } as Dataset));
      await setup({ mode: 'update' }, 'rs-1');
    });

    it('detects the dataset and loads its file details', () => {
      expect(component.datasetMode).toBeTrue();
      expect(datasetSpy.get).toHaveBeenCalledWith('rs-1');
      expect(component.datasetFormatLabel).toBe('CSV');
      expect(component.datasetSizeLabel).toBe('2.0 KB');
    });

    it('shows the stored visibility, which cannot be changed', () => {
      expect(component.datasetVisibilityLabelKey).toBe('DATASETS._visibility_custom');
      expect(component.datasetVisibilityHintKey).toBe('DATASETS._visibility_custom_hint');
    });

    it('patches only the name and description', () => {
      resSpecSpy.updateResSpec.and.returnValue(of({}));
      component.generalForm.patchValue({ name: ' Renamed ' });

      component.save();

      expect(resSpecSpy.updateResSpec).toHaveBeenCalledWith({ name: 'Renamed', description: 'd' } as any, 'rs-1');
    });

    it('shows the stored file in the drop zone and treats it as no pending file', () => {
      expect(component.replaceForm.value.file).toEqual({ name: '-', url: '', attachmentType: 'text/csv' });
      expect(component.canReplace).toBeFalse();
      expect(component.hasUnsavedChanges()).toBeFalse();

      component.replaceForm.get('file')!.setValue({ file: csv });
      expect(component.canReplace).toBeTrue();
      expect(component.hasUnsavedChanges()).toBeTrue();
    });

    it('does not touch the file when updating without a new one', () => {
      resSpecSpy.updateResSpec.and.returnValue(of({}));
      component.save();
      expect(datasetSpy.replaceFile).not.toHaveBeenCalled();
      expect(resSpecSpy.updateResSpec).toHaveBeenCalled();
    });

    it('replaces a picked file on update and then patches name and description', () => {
      const events = new Subject<any>();
      datasetSpy.replaceFile.and.returnValue(events);
      resSpecSpy.updateResSpec.and.returnValue(of({}));
      component.replaceForm.get('file')!.setValue({ file: csv });

      component.save();
      expect(datasetSpy.replaceFile).toHaveBeenCalledWith('rs-1', csv);
      expect(resSpecSpy.updateResSpec).not.toHaveBeenCalled();

      events.next({ type: HttpEventType.UploadProgress, loaded: 1, total: 2 });
      expect(component.upload.progress).toBe(50);
      events.next(done({ id: 'rs-1', checksum: 'sha256:new' }));

      expect(component.dataset?.checksum).toBe('sha256:new');
      expect(resSpecSpy.updateResSpec).toHaveBeenCalledWith({ name: 'DS', description: 'd' } as any, 'rs-1');
    });

    it('saves nothing else when the new file is refused', () => {
      datasetSpy.replaceFile.and.returnValue(throwError(() => new HttpErrorResponse({ status: 422, error: { error: 'bad csv' } })));
      component.replaceForm.get('file')!.setValue({ file: csv });

      component.save();

      expect(notificationSpy.showError).toHaveBeenCalledWith('DATASETS._error_invalid_content', { details: 'bad csv' });
      expect(resSpecSpy.updateResSpec).not.toHaveBeenCalled();
      expect(component.upload.uploading).toBeFalse();
    });

    it('deletes through the dataset endpoint and explains a 409', () => {
      datasetSpy.remove.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'sold by X' } })));
      (component as any).deleteResource();

      expect(resSpecSpy.deleteResSpec).not.toHaveBeenCalled();
      expect(notificationSpy.showError).toHaveBeenCalledWith('DATASETS._error_in_use', { details: 'sold by X' });
    });
  });
});
