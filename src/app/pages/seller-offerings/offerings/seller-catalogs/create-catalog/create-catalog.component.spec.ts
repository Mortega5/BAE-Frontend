import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { environment } from 'src/environments/environment';

import { Router, provideRouter } from '@angular/router';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';
import { CreateCatalogComponent } from './create-catalog.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CreateCatalogComponent', () => {
    let component: CreateCatalogComponent;
    let fixture: ComponentFixture<CreateCatalogComponent>;
    let router: Router;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [CreateCatalogComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(CreateCatalogComponent);
        component = fixture.componentInstance;
        router = TestBed.inject(Router);
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('setCatalogData should build catalog payload from form values', () => {
        component.partyId = 'party-1';
        component.generalForm.patchValue({
            name: 'My Catalog',
            description: 'Catalog description',
        });

        component.setCatalogData();

        expect(component.catalogToCreate?.name).toBe('My Catalog');
        expect(component.catalogToCreate?.description).toBe('Catalog description');
        expect(component.catalogToCreate?.lifecycleStatus).toBe('Active');
        expect(component.catalogToCreate?.relatedParty?.[0]?.id).toBe('party-1');
        expect(component.catalogToCreate?.relatedParty?.[0]?.role).toBe(environment.SELLER_ROLE);
    });

    it('goBack should emit seller catalog event', () => {
        vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

        component.goBack();

        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.catalogues.list()], { queryParams: undefined });
    });

    it('onSubmitCatalog should populate catalogToCreate from the current form (no step change needed, since the wizard has a single step)', () => {
        component.partyId = 'party-1';
        component.generalForm.patchValue({
            name: 'My Catalog',
            description: 'Catalog description',
        });

        component.onSubmitCatalog();

        expect(component.catalogToCreate?.name).toBe('My Catalog');
        expect(component.catalogToCreate?.description).toBe('Catalog description');
        expect(component.showPublishDraftModal).toBe(true);
    });
});
