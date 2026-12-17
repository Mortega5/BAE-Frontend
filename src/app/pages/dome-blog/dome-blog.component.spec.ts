import { ChangeDetectorRef } from '@angular/core';
import { DomeBlogServiceService } from 'src/app/services/dome-blog-service.service';
import type { DomeBlogEntry } from 'src/app/services/dome-blog-service.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { ActivatedRoute, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { DomeBlogComponent } from './dome-blog.component';
import { Subject } from 'rxjs';

describe('DomeBlogComponent', () => {
    const buildComponent = (entries: any[] = []) => {
        const messages$ = new Subject<any>();
        const router = {
            navigate: vi.fn().mockName('navigate')
        } as any;
        const eventMessage = { messages$ } as any;
        const localStorageService = {
            getObject: vi.fn().mockName('getObject').mockReturnValue({})
        } as any;
        const domeBlogService = {
            getBlogEntries: vi.fn().mockName('getBlogEntries').mockResolvedValue(entries),
            deleteBlogEntry: vi.fn().mockName('deleteBlogEntry').mockResolvedValue({ ok: true })
        } as any;
        const translateService = {
            instant: vi.fn().mockName('instant').mockImplementation((key: string, params?: Record<string, any>) => params ? `${key} ${Object.values(params).join(' ')}` : key)
        } as any;

        TestBed.configureTestingModule({
            providers: [
                { provide: Router, useValue: router },
                { provide: ActivatedRoute, useValue: { snapshot: { data: {} } } },
                { provide: EventMessageService, useValue: eventMessage },
                { provide: LocalStorageService, useValue: localStorageService },
                { provide: DomeBlogServiceService, useValue: domeBlogService },
                { provide: TranslateService, useValue: translateService },
                { provide: ChangeDetectorRef, useValue: { markForCheck: () => { } } }
            ]
        });
        const component = TestBed.runInInjectionContext(() => new DomeBlogComponent());
        return { component, router, domeBlogService, messages$ };
    };

    it('should create', () => {
        const { component } = buildComponent();
        expect(component).toBeTruthy();
    });

    it('should use slug for route id when available', () => {
        const { component } = buildComponent();
        expect(component.getEntryRouteId({ _id: '1', slug: 'my-post' } as DomeBlogEntry)).toBe('my-post');
        expect(component.getEntryRouteId({ _id: '1' } as DomeBlogEntry)).toBe('1');
    });

    it('should normalize tags from both array and csv string', () => {
        const { component } = buildComponent();
        expect(component.getEntryTags({ tags: [' ai ', '', 'news'] } as DomeBlogEntry)).toEqual(['ai', 'news']);
        expect(component.getEntryTags({ tags: 'alpha, beta , , gamma' } as DomeBlogEntry)).toEqual(['alpha', 'beta', 'gamma']);
    });

    it('should prioritize excerpt and metaDescription before markdown fallback', () => {
        const { component } = buildComponent();
        expect(component.getEntryExcerpt({ excerpt: ' Short excerpt ' } as DomeBlogEntry)).toBe('Short excerpt');
        expect(component.getEntryExcerpt({ excerpt: '  ', metaDescription: ' Meta text ' } as DomeBlogEntry)).toBe('Meta text');
        expect(component.getEntryExcerpt({ content: '# Title **bold** [link](https://x.com)' } as DomeBlogEntry)).toContain('Title');
    });

    it('should open delete modal with selected entry', () => {
        const { component } = buildComponent();
        component.openDeleteDialog({ _id: 'entry-1', title: 'Post A' } as DomeBlogEntry);

        expect(component.showDeleteConfirm).toBe(true);
        expect(component.pendingDeleteEntry?._id).toBe('entry-1');
        expect(component.deleteConfirmMessage).toContain('Post A');
    });

    it('should delete selected entry and refresh list', async () => {
        const { component, domeBlogService } = buildComponent();
        vi.spyOn(component, 'loadEntries').mockResolvedValue();
        component.pendingDeleteEntry = { _id: 'entry-2', title: 'Post B' } as DomeBlogEntry;

        await component.confirmDeleteEntry();

        expect(domeBlogService.deleteBlogEntry).toHaveBeenCalledWith('entry-2');
        expect(component.loadEntries).toHaveBeenCalled();
        expect(component.deletingEntryId).toBeNull();
    });

    it('should navigate to details with computed route id', () => {
        const { component, router } = buildComponent();
        component.goToDetails({ _id: 'entry-3', slug: 'custom-slug' } as DomeBlogEntry);
        expect(router.navigate).toHaveBeenCalledWith(['/blog/', 'custom-slug']);
    });
});
