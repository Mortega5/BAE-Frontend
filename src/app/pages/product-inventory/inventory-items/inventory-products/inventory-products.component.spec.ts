import type { MockInstance } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideMarkdown } from 'ngx-markdown';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';

import { InventoryProductsComponent } from './inventory-products.component';
import { Router } from '@angular/router';
import { ProductInventoryPaths } from '../../product-inventory.paths';

describe('InventoryProductsComponent', () => {
    let component: InventoryProductsComponent;
    let fixture: ComponentFixture<InventoryProductsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [InventoryProductsComponent, HttpClientTestingModule, RouterTestingModule], providers: [provideTranslateService(), provideMarkdown()],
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

    describe('pages', () => {
        const items = (from: number, count: number) => Array.from({ length: count }, (_, i) => ({ id: `p${from + i}` }));
        let getPaged: MockInstance;

        beforeEach(() => {
            getPaged = vi.spyOn((component as any).paginationService, 'getInventoryPaged').mockImplementation(async (params: any) => ({ items: items(params.offset, params.limit), total: 20 }));
        });

        it('loads 6 products every time', async () => {
            await component.getInventory(false);
            await component.getInventory(true);
            await component.getInventory(true);

            expect(vi.mocked(getPaged).mock.calls.map(args => [args[0].limit, args[0].offset])).toEqual([[6, 0], [6, 6], [6, 12]]);
            expect(component.inventory.length).toBe(18);
        });

        it('offers a button below the list, and not a tile in it, while there are more', async () => {
            await component.getInventory(false);
            fixture.detectChanges();

            const button: HTMLElement = fixture.nativeElement.querySelector('.mt-6 app-button');
            expect(button).not.toBeNull();
            expect(button.closest('.grid')).toBeNull();

            component.total = component.inventory.length;
            fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
            fixture.detectChanges();
            expect(fixture.nativeElement.querySelector('.mt-6 app-button')).toBeNull();
        });
    });
});
