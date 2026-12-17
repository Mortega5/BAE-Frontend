import { FormControl } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { UsageServiceService } from 'src/app/services/usage-service.service';

import { UsageSpecComponent } from './usage-spec.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('UsageSpecComponent', () => {
    let component: UsageSpecComponent;
    let fixture: ComponentFixture<UsageSpecComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [UsageSpecComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(UsageSpecComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should require at least one metric', () => {
        const metrics = component.usageSpecForm.get('metrics')!;
        expect(metrics.hasError('metricsRequired')).toBe(true);

        metrics.setValue([{ name: 'cpu' }]);
        expect(metrics.valid).toBe(true);
    });

    it('should treat a spec without lifecycle status as a draft', () => {
        component.usageSpec = { id: 'u1' };
        expect(component.isDraft).toBe(true);

        component.usageSpec = { id: 'u1', lifecycleStatus: 'Launched' };
        expect(component.isDraft).toBe(false);
    });

    describe('delete', () => {
        let api: ApiServiceService;
        let usageService: UsageServiceService;

        beforeEach(() => {
            api = TestBed.inject(ApiServiceService);
            usageService = TestBed.inject(UsageServiceService);
            component.usageSpec = { id: 'u1', name: 'Metric', lifecycleStatus: 'Active' };
        });

        it('should block deleting a metric used by a live offer', async () => {
            vi.spyOn(api, 'getOfferingsUsingUsageSpec').mockResolvedValue([
                { id: 'o1', name: 'Live offer', lifecycleStatus: 'Launched' },
                { id: 'o2', name: 'Old offer', lifecycleStatus: 'Retired' },
            ]);

            component.openDeleteConfirm();
            await fixture.whenStable();

            expect(component.deleteCheck).toBe('blocked');
        });

        it('should allow deleting a metric only used by retired offers', async () => {
            vi.spyOn(api, 'getOfferingsUsingUsageSpec').mockResolvedValue([{ id: 'o2', lifecycleStatus: 'Obsolete' }]);

            component.openDeleteConfirm();
            await fixture.whenStable();

            expect(component.deleteCheck).toBe('ok');
        });

        it('should not allow deleting when the check fails', async () => {
            vi.spyOn(api, 'getOfferingsUsingUsageSpec').mockRejectedValue(new Error('boom'));

            component.openDeleteConfirm();
            await fixture.whenStable();

            expect(component.deleteCheck).toBe('error');
        });

        it('should mark a draft as Obsolete and a published metric as Retired', () => {
            const updateSpy = vi.spyOn(usageService, 'updateUsageSpec').mockReturnValue(of({}));
            vi.spyOn(component, 'goBack').mockReturnValue(undefined);
            component.deleteCheck = 'ok';

            component.onDeleteResolved(true);
            expect(updateSpy).toHaveBeenCalledWith({ lifecycleStatus: 'Obsolete' }, 'u1');

            component.usageSpec = { id: 'u2', lifecycleStatus: 'Launched' };
            component.onDeleteResolved(true);
            expect(updateSpy).toHaveBeenCalledWith({ lifecycleStatus: 'Retired' }, 'u2');
        });

        it('should not delete while the in-use check has not passed', () => {
            const updateSpy = vi.spyOn(usageService, 'updateUsageSpec').mockReturnValue(of({}));
            component.deleteCheck = 'blocked';

            component.onDeleteResolved(true);

            expect(updateSpy).not.toHaveBeenCalled();
        });
    });

    it('should ask whether to publish or save a draft when creating', () => {
        component.formType = 'create';
        component.submitForm();
        expect(component.showPublishDraftModal).toBe(true);
    });

    it('should create the metric with the status chosen in the publish/draft modal', () => {
        const usageService = TestBed.inject(UsageServiceService);
        const postSpy = vi.spyOn(usageService, 'postUsageSpec').mockReturnValue(of({}));
        vi.spyOn(component, 'goBack').mockReturnValue(undefined);
        component.usageSpecForm.patchValue({ metrics: [{ id: 'm1', name: 'cpu' }] });

        component.publish();
        expect((vi.mocked(postSpy).mock.lastCall![0] as {
            lifecycleStatus?: string;
        }).lifecycleStatus).toBe('Launched');

        component.saveDraft();
        expect((vi.mocked(postSpy).mock.lastCall![0] as {
            lifecycleStatus?: string;
        }).lifecycleStatus).toBe('Active');
    });

    it('should publish a draft and keep the page open', () => {
        const usageService = TestBed.inject(UsageServiceService);
        const updateSpy = vi.spyOn(usageService, 'updateUsageSpec').mockReturnValue(of({}));
        const backSpy = vi.spyOn(component, 'goBack').mockReturnValue(undefined);
        component.usageSpec = { id: 'u1', lifecycleStatus: 'Active' };

        component.onPublishResolved(true);

        expect(updateSpy).toHaveBeenCalledWith({ lifecycleStatus: 'Launched' }, 'u1');
        expect(component.usageSpec.lifecycleStatus).toBe('Launched');
        expect(backSpy).not.toHaveBeenCalled();
    });

    it('should keep the status when publishing fails', () => {
        const usageService = TestBed.inject(UsageServiceService);
        vi.spyOn(usageService, 'updateUsageSpec').mockReturnValue(throwError(() => ({ error: { error: 'nope' } })));
        component.usageSpec = { id: 'u1', lifecycleStatus: 'Active' };

        component.onPublishResolved(true);

        expect(component.usageSpec.lifecycleStatus).toBe('Active');
        expect(component.actionLoading).toBe(false);
    });

    it('should reject metrics with the same name, ignoring case and surrounding spaces', () => {
        const metrics = component.usageSpecForm.get('metrics')!;
        metrics.setValue([{ name: 'CPU' }, { name: ' cpu ' }]);
        expect(metrics.hasError('duplicateMetricNames')).toBe(true);
        metrics.setValue([{ name: 'cpu' }, { name: 'ram' }]);
        expect(metrics.valid).toBe(true);
    });

    it('should update from the form values, keeping each metric but not its local id', () => {
        const usageService = TestBed.inject(UsageServiceService);
        const updateSpy = vi.spyOn(usageService, 'updateUsageSpec').mockReturnValue(of({}));
        vi.spyOn(component, 'goBack').mockReturnValue(undefined);
        component.formType = 'update';
        component.usageSpec = { id: 'u1', name: 'Old', description: 'old' };
        (component.usageSpecForm.get('generalInfo') as any).addControl('name', new FormControl(' New '));
        (component.usageSpecForm.get('generalInfo') as any).addControl('description', new FormControl('desc'));
        component.usageSpecForm.patchValue({ metrics: [{ id: 'local', name: 'cpu', description: 'd', valueType: 'number', '@type': 'X' }] });
        component.updateUsageSpec();
        expect(updateSpy).toHaveBeenCalledWith({
            name: 'New',
            description: 'desc',
            specCharacteristic: [{ name: 'cpu', description: 'd', valueType: 'number', '@type': 'X' }]
        }, 'u1');
    });
});
