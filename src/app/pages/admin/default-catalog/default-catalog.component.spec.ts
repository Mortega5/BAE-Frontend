import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';

import { DefaultCatalogComponent } from './default-catalog.component';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { environment } from 'src/environments/environment';

describe('DefaultCatalogComponent', () => {
    let component: DefaultCatalogComponent;
    let fixture: ComponentFixture<DefaultCatalogComponent>;
    let api: MockedObject<ApiServiceService>;
    let originalDefaultCatalogId: string;

    beforeEach(async () => {
        originalDefaultCatalogId = environment.DFT_CATALOG_ID;
        environment.DFT_CATALOG_ID = '';

        api = {
            getCatalog: vi.fn().mockName("ApiServiceService.getCatalog"),
            updateAdminCatalog: vi.fn().mockName("ApiServiceService.updateAdminCatalog")
        } as unknown as MockedObject<ApiServiceService>;

        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [ReactiveFormsModule, DefaultCatalogComponent],
            providers: [provideTranslateService(),
                { provide: ApiServiceService, useValue: api }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(DefaultCatalogComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    afterEach(() => {
        environment.DFT_CATALOG_ID = originalDefaultCatalogId;
    });

    it('does not create one or change which one it is: with none yet it only says so and saves nothing', async () => {
        component.defaultCatalogForm.setValue({ name: 'Default Catalog', description: 'Main marketplace catalog' });

        await component.saveDefaultCatalog();

        expect(api.updateAdminCatalog).not.toHaveBeenCalled();
        expect(component.defaultCatalogId).toBe('');
    });

    it('updates the name and the description of the existing one, and nothing else (not its status)', async () => {
        component.defaultCatalogId = 'catalog-1';
        api.updateAdminCatalog.mockReturnValue(of({}));
        component.defaultCatalogForm.setValue({ name: ' Default Catalog ', description: 'Updated description' });

        await component.saveDefaultCatalog();

        expect(api.updateAdminCatalog).toHaveBeenCalledTimes(1);

        expect(api.updateAdminCatalog).toHaveBeenCalledWith({
            name: 'Default Catalog',
            description: 'Updated description'
        }, 'catalog-1');
        expect(component.defaultCatalogId).toBe('catalog-1');
    });
});
