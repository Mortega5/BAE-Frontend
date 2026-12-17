import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { OrderDetailsComponent } from './order-details.component';
import type { EnrichedOrderItem } from 'src/app/services/pagination.service';

describe('OrderDetailsComponent', () => {
    let component: OrderDetailsComponent;
    let fixture: ComponentFixture<OrderDetailsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [OrderDetailsComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        }).compileComponents();

        fixture = TestBed.createComponent(OrderDetailsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('opens and closes the confirmation modal as an overlay', () => {
        expect(document.querySelector('[data-cy="confirmActionBtn"]')).toBeNull();

        component.openModal('cancelled', { id: 'item-1' } as EnrichedOrderItem);
        fixture.detectChanges();
        expect(component.actionType).toBe('cancelled');
        expect(document.querySelector('[data-cy="confirmActionBtn"]')).not.toBeNull();

        component.closeModal();
        fixture.detectChanges();
        expect(document.querySelector('[data-cy="confirmActionBtn"]')).toBeNull();
    });

    it('closing the notes drawer clears the note being written', () => {
        component.isDrawerOpen = true;
        component.newNoteText = 'draft';

        component.closeDrawer();

        expect(component.isDrawerOpen).toBe(false);
        expect(component.newNoteText).toBe('');
    });
});
