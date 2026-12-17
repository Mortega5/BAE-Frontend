import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { InventoryProductsComponent } from './inventory-products.component';
import { Router, provideRouter } from '@angular/router';
import { ProductInventoryPaths } from '../../product-inventory.paths';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('InventoryProductsComponent', () => {
    let component: InventoryProductsComponent;
    let fixture: ComponentFixture<InventoryProductsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [InventoryProductsComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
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
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        vi.spyOn(component, 'getInventory').mockResolvedValue();

        component.onFiltersChange({ status: ['suspended'] });
        component.onFiltersChange({ status: [] });

        expect(vi.mocked(navigate).mock.calls[0][1]).toEqual(expect.objectContaining({ queryParams: { status: 'suspended' }, queryParamsHandling: 'merge', replaceUrl: true }));
        expect(vi.mocked(navigate).mock.calls[1][1]).toEqual(expect.objectContaining({ queryParams: { status: null } }));
    });
});
