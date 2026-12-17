import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { InventoryServicesComponent } from './inventory-services.component';
import { Router, provideRouter } from '@angular/router';
import { ProductInventoryPaths } from '../product-inventory.paths';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('InventoryServicesComponent', () => {
    let component: InventoryServicesComponent;
    let fixture: ComponentFixture<InventoryServicesComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [InventoryServicesComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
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
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        const item = { id: 'urn:ngsi-ld:service:1', name: 'x' };

        component.selectService(item);

        expect(navigate).toHaveBeenCalledWith([ProductInventoryPaths.serviceDetail('urn:ngsi-ld:service:1')], { state: { item } });
    });

    it('keeps the filter of the state in the address, without a page of the history for each change', () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

        component.onFiltersChange({ status: ['active', 'inactive'] });
        component.onFiltersChange({ status: [] });

        expect(vi.mocked(navigate).mock.calls[0][1]).toEqual(expect.objectContaining({ queryParams: { status: 'active,inactive' }, queryParamsHandling: 'merge', replaceUrl: true }));
        expect(vi.mocked(navigate).mock.calls[1][1]).toEqual(expect.objectContaining({ queryParams: { status: null } }));
    });
});
