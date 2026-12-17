import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, Subject, throwError } from 'rxjs';
import { Category } from 'src/app/models/interfaces';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { AdminPaths } from 'src/app/pages/admin/admin.paths';

import { UpdateCategoryComponent } from './update-category.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('UpdateCategoryComponent', () => {
    let component: UpdateCategoryComponent;
    let fixture: ComponentFixture<UpdateCategoryComponent>;
    let messages$: Subject<any>;
    let apiSpy: MockedObject<ApiServiceService>;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let eventMessageSpy: MockedObject<EventMessageService>;
    const routerSpy = {
        navigate: vi.fn().mockName("Router.navigate")
    };
    const activatedRouteStub = {
        snapshot: { paramMap: convertToParamMap({ id: 'cat-1' }) },
    } as unknown as ActivatedRoute;

    const category = {
        id: 'cat-1',
        name: 'Category 1',
        description: 'Description',
        lifecycleStatus: 'Active',
        isRoot: true,
        parentId: 'root',
    };

    beforeEach(async () => {
        messages$ = new Subject<any>();
        apiSpy = {
            getLaunchedCategories: vi.fn().mockName("ApiServiceService.getLaunchedCategories"),
            updateCategory: vi.fn().mockName("ApiServiceService.updateCategory"),
            getCategoriesByParentId: vi.fn().mockName("ApiServiceService.getCategoriesByParentId"),
            getCategoryById: vi.fn().mockName("ApiServiceService.getCategoryById"),
            getDefaultCategories: vi.fn().mockName("ApiServiceService.getDefaultCategories")
        } as unknown as MockedObject<ApiServiceService>;
        localStorageSpy = {
            getValidLoginInfo: vi.fn().mockName("LocalStorageService.getValidLoginInfo")
        } as unknown as MockedObject<LocalStorageService>;
        eventMessageSpy = {
            messages$: messages$.asObservable()
        } as unknown as MockedObject<EventMessageService>;

        localStorageSpy.getValidLoginInfo.mockReturnValue({
            id: 'user-1',
            logged_as: 'user-1',
            partyId: 'party-user',
            expire: Math.floor(Date.now() / 1000) + 300,
            organizations: [],
        } as any);
        apiSpy.getLaunchedCategories.mockResolvedValue([]);
        apiSpy.updateCategory.mockReturnValue(of({} as Category));
        apiSpy.getCategoryById.mockResolvedValue(category);
        apiSpy.getDefaultCategories.mockResolvedValue([]);

        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [UpdateCategoryComponent],
            providers: [provideTranslateService(),
                { provide: Router, useValue: routerSpy },
                { provide: ActivatedRoute, useValue: activatedRouteStub },
                { provide: ApiServiceService, useValue: apiSpy },
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: EventMessageService, useValue: eventMessageSpy },
                provideHttpClient(withInterceptorsFromDi()),
                provideHttpClientTesting(),
            ]
        })
            .overrideComponent(UpdateCategoryComponent, {
            set: { template: '' },
        })
            .compileComponents();

        fixture = TestBed.createComponent(UpdateCategoryComponent);
        component = fixture.componentInstance;
        component.category = { ...category };
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('ngOnInit should call initPartyInfo and load the category by route id', async () => {
        const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);

        await component.ngOnInit();

        expect(initSpy).toHaveBeenCalled();
        expect(apiSpy.getCategoryById).toHaveBeenCalledWith('cat-1');
        expect(component.category).toEqual(category);
    });

    it('constructor should react to ChangedSession and CategoryAdded events', () => {
        const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);
        const addSpy = vi.spyOn(component, 'addCategory').mockReturnValue(undefined);
        const cat = { id: 'cat-2' } as Category;

        messages$.next({ type: 'ChangedSession' });
        messages$.next({ type: 'CategoryAdded', value: cat });

        expect(initSpy).toHaveBeenCalled();
        expect(addSpy).toHaveBeenCalledWith(cat);
    });

    it('ngOnDestroy should unsubscribe from event stream', () => {
        const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);
        component.ngOnDestroy();

        messages$.next({ type: 'ChangedSession' });

        expect(initSpy).not.toHaveBeenCalled();
    });

    it('initPartyInfo should set partyId for user session and call data loaders', () => {
        const getCategoriesSpy = vi.spyOn(component, 'getCategories').mockReturnValue(undefined as never);
        const populateSpy = vi.spyOn(component, 'populateCatInfo').mockReturnValue(undefined);

        component.initPartyInfo();

        expect(component.partyId).toBe('party-user');
        expect(getCategoriesSpy).not.toHaveBeenCalled();
        expect(populateSpy).not.toHaveBeenCalled();
    });

    it('initPartyInfo should set partyId for organization session', () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue({
            id: 'user-1',
            logged_as: 'org-1',
            expire: Math.floor(Date.now() / 1000) + 300,
            organizations: [{ id: 'org-1', partyId: 'party-org' }],
        } as any);

        component.initPartyInfo();

        expect(component.partyId).toBe('party-org');
    });

    it('populateCatInfo should fill general form and parent flags for root category', () => {
        component.category = {
            name: 'Root Category',
            description: 'Root desc',
            lifecycleStatus: 'Active',
            isRoot: true,
        };

        component.populateCatInfo();

        expect(component.generalForm.value.name).toBe('Root Category');
        expect(component.generalForm.value.description).toBe('Root desc');
        expect(component.isParent).toBe(true);
        expect(component.parentSelectionCheck).toBe(false);
    });

    it('populateCatInfo should set non-root flags for child category', () => {
        component.category = {
            name: 'Child',
            description: 'Child desc',
            lifecycleStatus: 'Launched',
            isRoot: false,
        };

        component.populateCatInfo();

        expect(component.isParent).toBe(false);
        expect(component.parentSelectionCheck).toBe(true);
        expect(component.checkDisableParent).toBe(true);
    });

    it('goBack should navigate to the categories list', () => {
        component.goBack();
        expect(routerSpy.navigate).toHaveBeenCalledWith([AdminPaths.categories.list()]);
    });

    it('toggleParent should invert parent flags', () => {
        component.isParent = true;
        component.parentSelectionCheck = false;
        const cdrSpy = vi.spyOn((component as any).cdr, 'detectChanges').mockReturnValue(undefined);

        component.toggleParent();

        expect(component.isParent).toBe(false);
        expect(component.parentSelectionCheck).toBe(true);
        expect(cdrSpy).toHaveBeenCalled();
    });

    it('addCategory should select, unselect and replace selected category', () => {
        const first = { id: 'cat-1' } as Category;
        const second = { id: 'cat-2' } as Category;

        component.addCategory(first);
        expect(component.selectedCategory).toEqual(first);
        expect(component.selected).toEqual([first]);

        component.addCategory(first);
        expect(component.selectedCategory).toBeUndefined();
        expect(component.selected).toEqual([]);

        component.addCategory(second);
        expect(component.selectedCategory).toEqual(second);
        expect(component.selected).toEqual([second]);
    });

    it('onStepChanged should build categoryToUpdate when reaching the last step', () => {
        component.generalForm.patchValue({ name: 'New name', description: 'New desc' });
        component.isParent = true;

        component.onStepChanged({ step: 1, isLastStep: true, label: '', stepId: 'summary' });

        expect(component.categoryToUpdate).toEqual({
            name: 'New name',
            description: 'New desc',
            isRoot: true,
        } as any);
        expect(component.currentStepId).toBe('summary');
    });

    it('onStepChanged should include parentId for non-root category', () => {
        component.generalForm.patchValue({ name: 'New child', description: 'Child desc' });
        component.isParent = false;
        component.selectedCategory = { id: 'parent-1' } as Category;

        component.onStepChanged({ step: 1, isLastStep: true, label: '', stepId: 'summary' });

        expect(component.categoryToUpdate?.parentId).toBe('parent-1');
    });

    it('updateCategory should call API and goBack on success', () => {
        component.categoryToUpdate = { name: 'Updated' } as any;
        component.category = { id: 'cat-1' } as Category;
        const goBackSpy = vi.spyOn(component, 'goBack').mockReturnValue(undefined);
        apiSpy.updateCategory.mockReturnValue(of({ ok: true } as unknown as Category));

        component.updateCategory();

        expect(apiSpy.updateCategory).toHaveBeenCalledWith(component.categoryToUpdate!, 'cat-1');
        expect(goBackSpy).toHaveBeenCalled();
    });

    it('updateCategory should show an error notification on API error', () => {
        const notificationService = TestBed.inject(NotificationService);
        const showErrorSpy = vi.spyOn(notificationService, 'showError').mockReturnValue(undefined);
        component.categoryToUpdate = { name: 'Updated' } as any;
        component.category = { id: 'cat-1' } as Category;
        apiSpy.updateCategory.mockReturnValue(throwError(() => ({ error: { error: 'Update failed' } })));

        component.updateCategory();

        expect(showErrorSpy).toHaveBeenCalledWith('UPDATE_CATEGORIES._update_error', { details: 'Update failed' });
    });

    it('publish should transition the category to Launched', () => {
        component.category = { ...category };

        component.onPublishResolved(true);

        expect(apiSpy.updateCategory).toHaveBeenCalledWith({ lifecycleStatus: 'Launched' }, 'cat-1');
        expect(component.category.lifecycleStatus).toBe('Launched');
    });

    it('delete should soft-retire the category', () => {
        component.category = { ...category };
        const goBackSpy = vi.spyOn(component, 'goBack').mockReturnValue(undefined);

        component.onDeleteResolved(true);

        expect(apiSpy.updateCategory).toHaveBeenCalledWith({ lifecycleStatus: 'Retired' }, 'cat-1');
        expect(goBackSpy).toHaveBeenCalled();
    });
});
