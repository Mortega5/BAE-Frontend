import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { ServiceSpecsPickerComponent } from './service-specs-picker.component';

describe('ServiceSpecsPickerComponent', () => {
    let component: ServiceSpecsPickerComponent;
    let fixture: ComponentFixture<ServiceSpecsPickerComponent>;
    let servSpecServiceSpy: MockedObject<ServiceSpecServiceService>;

    beforeEach(async () => {
        servSpecServiceSpy = {
            getServiceSpecByUserPaged: vi.fn().mockName("ServiceSpecServiceService.getServiceSpecByUserPaged")
        } as unknown as MockedObject<ServiceSpecServiceService>;
        servSpecServiceSpy.getServiceSpecByUserPaged.mockResolvedValue({ items: [], total: 0 } as any);
        await TestBed.configureTestingModule({
            imports: [ServiceSpecsPickerComponent],
            providers: [provideTranslateService(), { provide: ServiceSpecServiceService, useValue: servSpecServiceSpy }],
        }).compileComponents();
        fixture = TestBed.createComponent(ServiceSpecsPickerComponent);
        component = fixture.componentInstance;
        component.partyId = 'party-1';
    });

    it('fetchPage should ask for the active and launched service specs of the party', async () => {
        const params = { limit: 10, offset: 0 } as any;
        await component.fetchPage(params);
        expect(servSpecServiceSpy.getServiceSpecByUserPaged).toHaveBeenCalledWith(params, undefined, ['Active', 'Launched'], 'party-1');
    });

    it('select should emit the new selection', () => {
        const emitted: any[][] = [];
        component.selectedChange.subscribe(value => emitted.push(value));
        component.select([{ id: 'srv-1' }]);
        expect(component.selected).toEqual([{ id: 'srv-1' }]);
        expect(emitted).toEqual([[{ id: 'srv-1' }]]);
    });

    it('a created service spec is added to the selection and closes the modal', () => {
        component.showCreateModal = true;
        component.selected = [{ id: 'srv-1' }];
        component.onCreated({ id: 'srv-2' });
        expect(component.showCreateModal).toBe(false);
        expect(component.selected.map(spec => spec.id)).toEqual(['srv-1', 'srv-2']);
    });
});
