import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { InventoryResourcesComponent } from './inventory-resources.component';
import { Router, provideRouter } from '@angular/router';
import { ProductInventoryPaths } from '../product-inventory.paths';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('InventoryResourcesComponent', () => {
    let component: InventoryResourcesComponent;
    let fixture: ComponentFixture<InventoryResourcesComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [InventoryResourcesComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(InventoryResourcesComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('opens the detail of a resource at its own address, with the item it has', () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        const item = { id: 'urn:ngsi-ld:resource:1', name: 'x' };

        component.selectResource(item);

        expect(navigate).toHaveBeenCalledWith([ProductInventoryPaths.resourceDetail('urn:ngsi-ld:resource:1')], { state: { item } });
    });

    it('keeps the filter of the state in the address, without a page of the history for each change', () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

        component.onFiltersChange({ status: ['active', 'inactive'] });
        component.onFiltersChange({ status: [] });

        expect(vi.mocked(navigate).mock.calls[0][1]).toEqual(expect.objectContaining({ queryParams: { status: 'active,inactive' }, queryParamsHandling: 'merge', replaceUrl: true }));
        expect(vi.mocked(navigate).mock.calls[1][1]).toEqual(expect.objectContaining({ queryParams: { status: null } }));
    });
});
