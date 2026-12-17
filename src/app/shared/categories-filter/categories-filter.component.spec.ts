import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { LocalStorageService } from 'src/app/services/local-storage.service';
import { CategoriesFilterComponent } from './categories-filter.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CategoriesFilterComponent', () => {
    let component: CategoriesFilterComponent;
    let fixture: ComponentFixture<CategoriesFilterComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [CategoriesFilterComponent],
            providers: [provideTranslateService(), provideRouter([]), { provide: LocalStorageService, useValue: { getObject: vi.fn().mockName('getObject').mockReturnValue([]), setObject: vi.fn().mockName('setObject') } }, provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(CategoriesFilterComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('starts with nothing selected when the storage has no saved categories, as it then returns {}', () => {
        vi.mocked(TestBed.inject(LocalStorageService).getObject).mockReturnValue({});

        // The assignment and the loop over it run before the first await of ngOnInit
        void component.ngOnInit();

        expect(component.selected).toEqual([]);
    });

    it('keeps several accordion sections open at once and toggles each one', () => {
        expect(component.isExpanded(0)).toBe(false);

        component.toggleExpanded(0);
        component.toggleExpanded(2);
        expect(component.isExpanded(0)).toBe(true);
        expect(component.isExpanded(2)).toBe(true);

        component.toggleExpanded(0);
        expect(component.isExpanded(0)).toBe(false);
        expect(component.isExpanded(2)).toBe(true);
    });
});
