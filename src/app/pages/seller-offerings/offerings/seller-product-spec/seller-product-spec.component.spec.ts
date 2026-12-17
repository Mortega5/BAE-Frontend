import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';

import { ActivatedRoute, convertToParamMap, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { productSpecKindFilter } from './product-spec-type';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { SellerProductSpecComponent } from './seller-product-spec.component';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('SellerProductSpecComponent', () => {
    let component: SellerProductSpecComponent;
    let fixture: ComponentFixture<SellerProductSpecComponent>;
    let router: Router;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [SellerProductSpecComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(SellerProductSpecComponent);
        component = fixture.componentInstance;
        router = TestBed.inject(Router);
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('goToCreate should emit seller create product spec event', () => {
        vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

        component.goToCreate();

        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.productSpecs.new()]);
    });

    it('goToUpdate should emit seller update product spec event', () => {
        const prod = { id: 'prod-1' };
        vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

        component.goToUpdate(prod.id);

        expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.productSpecs.edit(prod.id)]);
    });

    it('onTypeChange should map bundle filters and reload product specs', () => {
        const refreshSpy = vi.fn().mockName('refresh');
        component.paginatedTable = { refresh: refreshSpy } as any;

        component.onTypeChange({ target: { value: 'simple' } } as unknown as Event);
        expect(component.isBundle).toBe(false);
        expect(refreshSpy).toHaveBeenCalledWith(true);

        component.onTypeChange({ target: { value: 'bundle' } } as unknown as Event);
        expect(component.isBundle).toBe(true);

        component.onTypeChange({ target: { value: 'all' } } as unknown as Event);
        expect(component.isBundle).toBeUndefined();
    });

    it('lists the items of the active tab only, Deleted including the legacy Obsolete', async () => {
        const service = TestBed.inject(ProductSpecServiceService);
        const spy = vi.spyOn(service, 'getProdSpecByUserPaged' as any).mockResolvedValue({ items: [], total: 0 });
        component.partyId = 'party-1';
        const params = { offset: 0, limit: 10 } as any;

        await component.fetchProdSpecs(params);
        expect(vi.mocked((spy as any)).mock.lastCall[2]).toEqual(['Launched']);

        component.tabState.active = 'Active';
        await component.fetchProdSpecs(params);
        expect(vi.mocked((spy as any)).mock.lastCall[2]).toEqual(['Active']);

        component.tabState.active = 'Retired';
        await component.fetchProdSpecs(params);
        expect(vi.mocked((spy as any)).mock.lastCall[2]).toEqual(['Retired', 'Obsolete']);
    });

    describe('of a kind', () => {
        let kinded: SellerProductSpecComponent;

        beforeEach(() => {
            TestBed.resetTestingModule();
            TestBed.configureTestingModule({
                schemas: [NO_ERRORS_SCHEMA],
                imports: [SellerProductSpecComponent],
                providers: [provideTranslateService(), provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { data: { kind: 'api' }, queryParamMap: convertToParamMap({}) }, queryParamMap: of(convertToParamMap({})) } }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
            });
            router = TestBed.inject(Router);
            kinded = TestBed.createComponent(SellerProductSpecComponent).componentInstance;
        });

        it('creates and opens the specs inside its own section, with no Type column', () => {
            vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);

            kinded.goToCreate();
            kinded.goToUpdate('prod-1');

            expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.apiSpecs.new()]);
            expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.apiSpecs.edit('prod-1')]);
            expect(kinded.prodSpecColumns.map(c => c.header)).not.toContain('OFFERINGS._type');
            expect(kinded.hasCreateActions).toBe(false);
        });

        it('is told to the server as the filter of the kind', () => {
            expect(productSpecKindFilter('api')).toEqual({ 'productSpecCharacteristic.name': 'apiAccess' });
            expect(productSpecKindFilter('dataset')).toEqual({ 'productSpecCharacteristic.name': 'dataset' });
            expect(productSpecKindFilter('blueprint')).toEqual({ '@type': 'BlueprintProductSpecification' });
        });

        it('lets the list of all of them create any kind from the split button', () => {
            vi.spyOn(router, 'navigate').mockReturnValue(undefined as never);
            kinded.onCreateAction('blueprint');
            expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.blueprintSpecs.new()]);
        });
    });
});
