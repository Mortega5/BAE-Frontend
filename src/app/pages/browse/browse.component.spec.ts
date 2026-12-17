import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { Router } from '@angular/router';

import { BrowseComponent } from './browse.component';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { SEARCH_ACTIVE_CATEGORY_STORAGE_KEY } from 'src/app/data/availableFilters';

describe('BrowseComponent', () => {
    let component: BrowseComponent;
    let fixture: ComponentFixture<BrowseComponent>;
    let apiSpy: MockedObject<ApiServiceService>;
    let routerSpy: MockedObject<Router>;
    let localStorageSpy: MockedObject<LocalStorageService>;

    beforeEach(async () => {
        apiSpy = {
            getCategoriesByParentId: vi.fn().mockName("ApiServiceService.getCategoriesByParentId"),
            getDefaultCategories: vi.fn().mockName("ApiServiceService.getDefaultCategories"),
            getProducts: vi.fn().mockName("ApiServiceService.getProducts"),
            getProductsDetails: vi.fn().mockName("ApiServiceService.getProductsDetails")
        } as unknown as MockedObject<ApiServiceService>;
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        localStorageSpy = {
            addCategoryFilter: vi.fn().mockName("LocalStorageService.addCategoryFilter"),
            removeItem: vi.fn().mockName("LocalStorageService.removeItem"),
            setItem: vi.fn().mockName("LocalStorageService.setItem")
        } as unknown as MockedObject<LocalStorageService>;

        apiSpy.getDefaultCategories.mockResolvedValue([]);
        apiSpy.getProducts.mockResolvedValue([]);
        apiSpy.getProductsDetails.mockResolvedValue([]);
        apiSpy.getCategoriesByParentId.mockResolvedValue([]);

        await TestBed.configureTestingModule({
            imports: [BrowseComponent],
            providers: [provideTranslateService(),
                { provide: ApiServiceService, useValue: apiSpy },
                { provide: Router, useValue: routerSpy },
                { provide: LocalStorageService, useValue: localStorageSpy },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(BrowseComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should select the clicked category children before navigating to search', async () => {
        const parent = { id: 'parent-1', name: 'Cloud' };
        const childA = { id: 'child-1', name: 'IaaS' };
        const childB = { id: 'child-2', name: 'PaaS' };
        apiSpy.getCategoriesByParentId.mockResolvedValue([childA, childB]);

        await component.onCategoryClick(parent);

        expect(localStorageSpy.removeItem).toHaveBeenCalledWith('selected_categories');
        expect(localStorageSpy.setItem).toHaveBeenCalledWith(SEARCH_ACTIVE_CATEGORY_STORAGE_KEY, 'parent-1');
        expect(localStorageSpy.addCategoryFilter).toHaveBeenCalledWith(childA);
        expect(localStorageSpy.addCategoryFilter).toHaveBeenCalledWith(childB);
        expect(localStorageSpy.addCategoryFilter).not.toHaveBeenCalledWith(parent);
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/search'], { queryParams: { category: 'parent-1' } });
    });

    it('should fall back to selecting the parent category when no children are available', async () => {
        const parent = { id: 'parent-1', name: 'Cloud' };
        apiSpy.getCategoriesByParentId.mockResolvedValue([]);

        await component.onCategoryClick(parent);

        expect(localStorageSpy.addCategoryFilter).toHaveBeenCalledTimes(1);

        expect(localStorageSpy.addCategoryFilter).toHaveBeenCalledWith(parent);
        expect(routerSpy.navigate).toHaveBeenCalledWith(['/search'], { queryParams: { category: 'parent-1' } });
    });
});
