import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideTranslateService } from '@ngx-translate/core';
import { Dataset } from 'src/app/services/dataset.service';
import { buildFormGroup } from 'src/app/shared/forms/dynamic-form/build-form-group.util';
import { DATASET_REPLACE_FIELDS, DatasetFileFormatComponent, DatasetFilePanelComponent, showStoredDataset } from './dataset-file-panel.component';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

describe('DatasetFileFormatComponent', () => {
  let fixture: ComponentFixture<DatasetFileFormatComponent>;
  let component: DatasetFileFormatComponent;
  let form: FormGroup;
  const stored = { id: 'd1', name: 'Sheet', fileId: 'f-1', filename: 'sheet.xlsx', format: XLSX, visibility: 'private' } as Dataset;
  const shownFormat = () => component.shown.value.format;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NoopAnimationsModule, DatasetFileFormatComponent], providers: [provideTranslateService(), provideHttpClient(), provideHttpClientTesting()] });
    form = buildFormGroup(DATASET_REPLACE_FIELDS);
    fixture = TestBed.createComponent(DatasetFileFormatComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('form', form);
  });

  it('shows the format of the stored file while the form holds it', () => {
    showStoredDataset(form, stored);
    fixture.componentRef.setInput('stored', XLSX);
    fixture.detectChanges();

    expect(shownFormat()).toBe(XLSX);
  });

  it('shows the format of the stored file when the dataset arrives after the panel', () => {
    showStoredDataset(form, stored);
    fixture.detectChanges();
    expect(shownFormat()).toBe('');

    fixture.componentRef.setInput('stored', XLSX);
    fixture.detectChanges();
    expect(shownFormat()).toBe(XLSX);
  });

  it('shows the format of a picked file instead of the stored one, and none once the file is removed', () => {
    showStoredDataset(form, stored);
    fixture.componentRef.setInput('stored', XLSX);
    fixture.detectChanges();

    form.get('file')!.setValue({ name: 'a.csv', file: new File(['a'], 'a.csv', { type: 'text/csv' }) });
    expect(shownFormat()).toBe('text/csv');

    form.get('file')!.setValue(null);
    expect(shownFormat()).toBe('');
  });
});

describe('DatasetFilePanelComponent', () => {
  it('gives the file format the media type of the dataset it shows', () => {
    TestBed.configureTestingModule({ imports: [NoopAnimationsModule, DatasetFilePanelComponent], providers: [provideTranslateService(), provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(DatasetFilePanelComponent);
    const dataset = { id: 'd1', name: 'Sheet', fileId: 'f-1', filename: 'sheet.xlsx', format: XLSX, visibility: 'private' } as Dataset;
    const form = buildFormGroup(DATASET_REPLACE_FIELDS);
    showStoredDataset(form, dataset);
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('dataset', dataset);
    fixture.detectChanges();

    expect(fixture.componentInstance.storedFormat).toBe(XLSX);
    const format = fixture.debugElement.query(sel => sel.name === 'app-dataset-file-format');
    expect(format.componentInstance.shown.value.format).toBe(XLSX);
  });
});
