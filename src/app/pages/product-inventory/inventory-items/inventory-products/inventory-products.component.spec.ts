import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { InventoryProductsComponent } from './inventory-products.component';
import { Router } from '@angular/router';
import { ProductInventoryPaths } from '../../product-inventory.paths';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('InventoryProductsComponent', () => {
  let component: InventoryProductsComponent;
  let fixture: ComponentFixture<InventoryProductsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    declarations: [InventoryProductsComponent],
    imports: [RouterTestingModule, TranslateModule.forRoot()],
    providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(InventoryProductsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('links the card of a product to its own address', () => {
    expect(component.detailPath({ id: 'urn:ngsi-ld:product:1' })).toBe(ProductInventoryPaths.detail('urn:ngsi-ld:product:1'));
  });

  it('keeps the filter of the state in the address, without a page of the history for each change', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    spyOn(component, 'getInventory').and.resolveTo();

    component.onFiltersChange({ status: ['suspended'] });
    component.onFiltersChange({ status: [] });

    expect(navigate.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({ queryParams: { status: 'suspended' }, queryParamsHandling: 'merge', replaceUrl: true }));
    expect(navigate.calls.argsFor(1)[1]).toEqual(jasmine.objectContaining({ queryParams: { status: null } }));
  });
});
