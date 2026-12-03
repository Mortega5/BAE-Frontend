import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { TranslateModule } from '@ngx-translate/core';

import { Router } from '@angular/router';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { SellerServiceSpecComponent } from './seller-service-spec.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('SellerServiceSpecComponent', () => {
  let component: SellerServiceSpecComponent;
  let fixture: ComponentFixture<SellerServiceSpecComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    declarations: [SellerServiceSpecComponent],
    imports: [RouterTestingModule, TranslateModule.forRoot()],
    providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
      .compileComponents();

    fixture = TestBed.createComponent(SellerServiceSpecComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('goToCreate should emit seller create service spec event', () => {
    spyOn(router, 'navigate');

    component.goToCreate();

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.serviceSpecs.new()]);
  });

  it('goToUpdate should emit seller update service spec event', () => {
    const serv = { id: 'serv-1' };
    spyOn(router, 'navigate');

    component.goToUpdate(serv.id);

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.serviceSpecs.edit(serv.id)]);
  });

  it('hasLongWord should detect long words and handle undefined', () => {
    expect(component.hasLongWord('short text', 20)).toBeFalse();
    expect(component.hasLongWord('averyveryverylongword', 10)).toBeTrue();
    expect(component.hasLongWord(undefined, 10)).toBeFalse();
  });

  it('starts on the published tab', () => {
    expect(component.tabState.active).toBe('Launched');
  });

  it('lists the specs of the active tab only, Deleted including the legacy Obsolete', async () => {
    const service = TestBed.inject(ServiceSpecServiceService);
    const spy = spyOn(service, 'getServiceSpecByUserPaged').and.resolveTo({ items: [], total: 0 });
    component.partyId = 'party-1';
    const params = { offset: 0, limit: 10 } as any;

    await component.fetchServSpecs(params);
    expect(spy.calls.mostRecent().args[2]).toEqual(['Launched']);

    component.tabState.active = 'Active';
    await component.fetchServSpecs(params);
    expect(spy.calls.mostRecent().args[2]).toEqual(['Active']);

    component.tabState.active = 'Retired';
    await component.fetchServSpecs(params);
    expect(spy.calls.mostRecent().args[2]).toEqual(['Retired', 'Obsolete']);
  });

  it('keeps the tab in the URL and reloads the table from the first page when it changes', () => {
    spyOn(router, 'navigate');
    const refresh = jasmine.createSpy('refresh');
    (component as any).paginatedTable = { refresh };

    component.onTabChange('Launched');

    expect(component.tabState.active).toBe('Launched');
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: { status: 'Launched' }, replaceUrl: true }));
    expect(refresh).toHaveBeenCalledWith(true);
  });

  it('shows the kind of a dataset or an API service as its type, and the @type of the rest', () => {
    const type = component.servSpecColumns.find(c => c.header === 'OFFERINGS._type')!;

    expect(type.getValue!({ specCharacteristic: [{ name: 'apiOperations' }] })).toBe('WORKSPACE._type_api');
    expect(type.getValue!({ specCharacteristic: [{ name: 'datasetUrl' }] })).toBe('WORKSPACE._type_dataset');
    expect(type.getValue!({ '@type': 'ServiceSpecification' })).toBe('ServiceSpecification');
  });
});
