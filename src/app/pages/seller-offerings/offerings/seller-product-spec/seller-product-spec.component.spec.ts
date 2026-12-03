import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { TranslateModule } from '@ngx-translate/core';

import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { productSpecKindFilter } from './product-spec-type';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { SellerProductSpecComponent } from './seller-product-spec.component';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('SellerProductSpecComponent', () => {
  let component: SellerProductSpecComponent;
  let fixture: ComponentFixture<SellerProductSpecComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    declarations: [SellerProductSpecComponent],
    imports: [RouterTestingModule, TranslateModule.forRoot()],
    providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
      .compileComponents();

    fixture = TestBed.createComponent(SellerProductSpecComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('goToCreate should emit seller create product spec event', () => {
    spyOn(router, 'navigate');

    component.goToCreate();

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.productSpecs.new()]);
  });

  it('goToUpdate should emit seller update product spec event', () => {
    const prod = { id: 'prod-1' };
    spyOn(router, 'navigate');

    component.goToUpdate(prod.id);

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.productSpecs.edit(prod.id)]);
  });

  it('onTypeChange should map bundle filters and reload product specs', () => {
    const refreshSpy = jasmine.createSpy('refresh');
    component.paginatedTable = { refresh: refreshSpy } as any;

    component.onTypeChange({ target: { value: 'simple' } });
    expect(component.isBundle).toBeFalse();
    expect(refreshSpy).toHaveBeenCalledWith(true);

    component.onTypeChange({ target: { value: 'bundle' } });
    expect(component.isBundle).toBeTrue();

    component.onTypeChange({ target: { value: 'all' } });
    expect(component.isBundle).toBeUndefined();
  });

  it('lists the items of the active tab only, Deleted including the legacy Obsolete', async () => {
    const service = TestBed.inject(ProductSpecServiceService);
    const spy = spyOn(service, 'getProdSpecByUserPaged' as any).and.resolveTo({ items: [], total: 0 });
    component.partyId = 'party-1';
    const params = { offset: 0, limit: 10 } as any;

    await component.fetchProdSpecs(params);
    expect((spy as any).calls.mostRecent().args[2]).toEqual(['Launched']);

    component.tabState.active = 'Active';
    await component.fetchProdSpecs(params);
    expect((spy as any).calls.mostRecent().args[2]).toEqual(['Active']);

    component.tabState.active = 'Retired';
    await component.fetchProdSpecs(params);
    expect((spy as any).calls.mostRecent().args[2]).toEqual(['Retired', 'Obsolete']);
  });

  describe('of a kind', () => {
    let kinded: SellerProductSpecComponent;

    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    declarations: [SellerProductSpecComponent],
    imports: [RouterTestingModule, TranslateModule.forRoot()],
    providers: [{ provide: ActivatedRoute, useValue: { snapshot: { data: { kind: 'api' }, queryParamMap: convertToParamMap({}) }, queryParamMap: of(convertToParamMap({})) } }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
});
      router = TestBed.inject(Router);
      kinded = TestBed.createComponent(SellerProductSpecComponent).componentInstance;
    });

    it('creates and opens the specs inside its own section, with no Type column', () => {
      spyOn(router, 'navigate');

      kinded.goToCreate();
      kinded.goToUpdate('prod-1');

      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.apiSpecs.new()]);
      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.apiSpecs.edit('prod-1')]);
      expect(kinded.prodSpecColumns.map(c => c.header)).not.toContain('OFFERINGS._type');
      expect(kinded.hasCreateActions).toBeFalse();
    });

    it('is told to the server as the filter of the kind', () => {
      expect(productSpecKindFilter('api')).toEqual({ 'productSpecCharacteristic.name': 'apiAccess' });
      expect(productSpecKindFilter('dataset')).toEqual({ 'productSpecCharacteristic.name': 'dataset' });
      expect(productSpecKindFilter('blueprint')).toEqual({ '@type': 'BlueprintProductSpecification' });
    });

    it('lets the list of all of them create any kind from the split button', () => {
      spyOn(router, 'navigate');
      kinded.onCreateAction('blueprint');
      expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.blueprintSpecs.new()]);
    });
  });
});
