import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PaginationService } from './pagination.service';
import { ApiServiceService } from './product-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

interface OfferItem {
    product: {
        name?: string;
        unavailable?: boolean;
        [key: string]: unknown;
    };
}

describe('PaginationService', () => {
    let service: PaginationService;

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
        service = TestBed.inject(PaginationService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('getOffers', () => {
        let api: MockedObject<any>;
        const inv = (id: string, offering: string) => ({ id, name: `inv-${id}`, productOffering: { id: offering } });

        beforeEach(() => {
            api = TestBed.inject(ApiServiceService) as any;
            vi.spyOn(console, 'error').mockReturnValue(undefined);
        });

        it('returns the item flagged, with the data of the inventory, when its offering cannot be read', async () => {
            vi.spyOn(api, 'getProductById').mockImplementation((id: any) => id === 'gone' ? Promise.reject(new Error('404')) : Promise.resolve({ name: 'Offer', productSpecification: { id: 's' } }));
            vi.spyOn(api, 'getProductSpecification').mockResolvedValue({ attachment: [] });

            const result = (await service.getOffers([inv('1', 'gone'), inv('2', 'ok')])) as unknown as OfferItem[];

            expect(result.length).toBe(2);
            expect(result[0].product).toEqual({ id: '1', name: 'inv-1', unavailable: true });
            expect(result[1].product.name).toBe('Offer');
            expect(result[1].product.unavailable).toBeUndefined();
        });

        it('keeps the offering and flags the item when only its specification cannot be read', async () => {
            vi.spyOn(api, 'getProductById').mockResolvedValue({ name: 'Offer', productSpecification: { id: 's' } });
            vi.spyOn(api, 'getProductSpecification').mockRejectedValue(new Error('404'));

            const [item] = (await service.getOffers([inv('1', 'ok')])) as unknown as OfferItem[];

            expect(item.product.name).toBe('Offer');
            expect(item.product.unavailable).toBe(true);
        });
    });
});
