import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ApiOperation } from 'src/app/models/api-access.model';
import { ApiDefinitionFieldsComponent } from './api-definition-fields.component';

describe('ApiDefinitionFieldsComponent', () => {
  let fixture: ComponentFixture<ApiDefinitionFieldsComponent>;
  let component: ApiDefinitionFieldsComponent;
  const operations: ApiOperation[] = [{ id: 'list', action: 'read', path: '/items' }];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ApiDefinitionFieldsComponent],
    providers: [provideTranslateService()]
}).compileComponents();
    fixture = TestBed.createComponent(ApiDefinitionFieldsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('operations', operations);
    fixture.detectChanges();
  });

  it('asks for the operations only: the address is in the general information', () => {
    const root = fixture.nativeElement.querySelector('[data-cy="apiDefinitionFields"]') as HTMLElement;
    // the only forms are the ones of the operation rows: there is none for the address
    expect(root.querySelectorAll('app-dynamic-form').length).toBe(operations.length);
    expect(root.querySelector('app-api-operations-editor')).not.toBeNull();
  });

  it('shows the operations it is given', () => {
    expect(fixture.nativeElement.querySelectorAll('[data-cy="apiOperationRow"]').length).toBe(1);
  });

  it('hands up the operations the seller edits', () => {
    const emitted: ApiOperation[][] = [];
    component.operationsChange.subscribe(value => emitted.push(value));

    (fixture.nativeElement.querySelector('[data-cy="apiOperationAdd"] button, button[data-cy="apiOperationAdd"], app-button[datacy="apiOperationAdd"] button') as HTMLElement).click();

    expect(emitted.length).toBe(1);
    expect(emitted[0].length).toBe(2);
  });
});
