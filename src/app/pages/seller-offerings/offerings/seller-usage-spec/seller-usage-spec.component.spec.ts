import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { SellerUsageSpecComponent } from './seller-usage-spec.component';
import { UsageServiceService } from 'src/app/services/usage-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('SellerUsageSpecComponent', () => {
    let component: SellerUsageSpecComponent;
    let fixture: ComponentFixture<SellerUsageSpecComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [SellerUsageSpecComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(SellerUsageSpecComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('lists the items of the active tab only, Deleted including the legacy Obsolete', async () => {
        const service = TestBed.inject(UsageServiceService);
        const spy = vi.spyOn(service, 'getUsageSpecByUserPaged' as any).mockResolvedValue({ items: [], total: 0 });
        component.partyId = 'party-1';
        const params = { offset: 0, limit: 10 } as any;

        await component.fetchUsageSpecs(params);
        expect(vi.mocked((spy as any)).mock.lastCall[2]).toEqual(['Launched']);

        component.tabState.active = 'Active';
        await component.fetchUsageSpecs(params);
        expect(vi.mocked((spy as any)).mock.lastCall[2]).toEqual(['Active']);

        component.tabState.active = 'Retired';
        await component.fetchUsageSpecs(params);
        expect(vi.mocked((spy as any)).mock.lastCall[2]).toEqual(['Retired', 'Obsolete']);
    });
});
