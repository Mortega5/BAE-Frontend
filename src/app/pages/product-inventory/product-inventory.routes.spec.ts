import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter } from '@angular/router';
import { ProductInventoryPaths } from './product-inventory.paths';
import { productInventoryRoutes } from './product-inventory.routes';

@Component({ standalone: true, changeDetection: ChangeDetectionStrategy.Eager,
    template: '' })
class Stub {
}

/** The routes as they are, with each component replaced by an empty one. */
const withStubs = (routes: Routes): Routes => routes.map(route => ({ ...route, ...(route.component ? { component: Stub } : {}) }));

describe('product inventory routes', () => {
    let router: Router;
    const ID = 'urn:ngsi-ld:product:7f59459a-600e-448c-8509-1b6683d53cfc';

    beforeEach(async () => {
        await TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'dashboard/product-inventory', children: withStubs(productInventoryRoutes) }])],
            imports: [],
        }).compileComponents();
        router = TestBed.inject(Router);
    });

    it('gives every element of the inventory an address of its own', async () => {
        for (const path of [ProductInventoryPaths.detail(ID), ProductInventoryPaths.serviceDetail(ID), ProductInventoryPaths.resourceDetail(ID)]) {
            expect(await router.navigateByUrl(path)).toBe(true);
            expect(router.url).toBe(path);
        }
    });

    it('builds the address of each kind under its list, with the id as it is', () => {
        expect(ProductInventoryPaths.detail(ID)).toBe(`${ProductInventoryPaths.products()}/${ID}`);
        expect(ProductInventoryPaths.serviceDetail(ID)).toBe(`${ProductInventoryPaths.services()}/${ID}`);
        expect(ProductInventoryPaths.resourceDetail(ID)).toBe(`${ProductInventoryPaths.resources()}/${ID}`);
    });

    it('keeps working the address a product had before, which was the id under the inventory', async () => {
        await router.navigateByUrl(`${ProductInventoryPaths.root()}/${ID}`);

        expect(router.url).toBe(ProductInventoryPaths.detail(ID));
    });

    it('does not take a list for the address of a product', async () => {
        await router.navigateByUrl(ProductInventoryPaths.services());

        expect(router.url).toBe(ProductInventoryPaths.services());
    });

    it('opens the products when no list is asked for', async () => {
        await router.navigateByUrl(ProductInventoryPaths.root());

        expect(router.url).toBe(ProductInventoryPaths.products());
    });
});
