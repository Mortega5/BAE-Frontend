import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { InventoryServicesComponent } from './inventory-services.component';
import { Router } from '@angular/router';
import { ProductInventoryPaths } from '../product-inventory.paths';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('InventoryServicesComponent', () => {
  let component: InventoryServicesComponent;
  let fixture: ComponentFixture<InventoryServicesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    declarations: [InventoryServicesComponent],
    imports: [RouterTestingModule, TranslateModule.forRoot()],
    providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(InventoryServicesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('opens the detail of a service at its own address, with the item it has', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const item = { id: 'urn:ngsi-ld:service:1', name: 'x' };

    component.selectService(item);

    expect(navigate).toHaveBeenCalledWith([ProductInventoryPaths.serviceDetail('urn:ngsi-ld:service:1')], { state: { item } });
  });

  it('keeps the filter of the state in the address, without a page of the history for each change', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    component.onFiltersChange({ status: ['active', 'inactive'] });
    component.onFiltersChange({ status: [] });

    expect(navigate.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({ queryParams: { status: 'active,inactive' }, queryParamsHandling: 'merge', replaceUrl: true }));
    expect(navigate.calls.argsFor(1)[1]).toEqual(jasmine.objectContaining({ queryParams: { status: null } }));
  });
});
