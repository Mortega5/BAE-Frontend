import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { UsageSpecMetricsComponent } from './usage-spec-metrics.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('UsageSpecMetricsComponent', () => {
    let component: UsageSpecMetricsComponent;
    let fixture: ComponentFixture<UsageSpecMetricsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [UsageSpecMetricsComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(UsageSpecMetricsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should not accept a metric whose name already exists, ignoring case', () => {
        component.writeValue([{ id: 'm1', name: 'CPU', description: '', valueType: 'number' }]);
        component.metricsForm.setValue({ name: ' cpu ', description: '' });
        expect(component.metricsForm.controls.name.hasError('nonUniqueName')).toBe(true);
        component.saveMetric();
        expect(component.metrics.length).toBe(1);
    });

    it('should save a trimmed, unique metric and report it as a metrics change', () => {
        const emitted: any[] = [];
        (component as any).eventMessage.emitSubformChange = (c: any) => emitted.push(c);
        component.metricsForm.setValue({ name: ' ram ', description: 'd' });
        component.saveMetric();
        expect(component.metrics.map(m => m.name)).toEqual(['ram']);
        expect(emitted[0].subformType).toBe('metrics');
        component.deleteMetric(component.metrics[0]);
        expect(component.metrics).toEqual([]);
        expect(emitted[1].subformType).toBe('metrics');
    });
});
