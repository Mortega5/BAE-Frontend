import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { Category } from 'src/app/models/interfaces';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { NotificationService } from 'src/app/services/notification.service';

import { CreateCategoryComponent } from './create-category.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CreateCategoryComponent', () => {
    let component: CreateCategoryComponent;
    let fixture: ComponentFixture<CreateCategoryComponent>;
    let api: ApiServiceService;
    let notifications: NotificationService;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [CreateCategoryComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(CreateCategoryComponent);
        component = fixture.componentInstance;
        api = TestBed.inject(ApiServiceService);
        notifications = TestBed.inject(NotificationService);
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should offer a publish-or-draft choice when submitting', () => {
        component.createCategory();

        expect(component.showPublishDraftModal).toBe(true);
    });

    it('should create the category as a draft when saving without publishing', () => {
        component.categoryToCreate = { name: 'Category', lifecycleStatus: 'Active' } as any;
        vi.spyOn(api, 'postCategory').mockReturnValue(of({} as Category));
        vi.spyOn(notifications, 'showSuccess').mockReturnValue(undefined);
        vi.spyOn(component, 'goBack').mockReturnValue(undefined);

        component.saveDraft();

        expect(api.postCategory).toHaveBeenCalledWith(expect.objectContaining({ lifecycleStatus: 'Active' }));
    });

    it('should create the category as launched when publishing', () => {
        component.categoryToCreate = { name: 'Category', lifecycleStatus: 'Active' } as any;
        vi.spyOn(api, 'postCategory').mockReturnValue(of({} as Category));
        vi.spyOn(notifications, 'showSuccess').mockReturnValue(undefined);
        vi.spyOn(component, 'goBack').mockReturnValue(undefined);

        component.publish();

        expect(api.postCategory).toHaveBeenCalledWith(expect.objectContaining({ lifecycleStatus: 'Launched' }));
    });
});
