import { ChangeDetectorRef } from '@angular/core';
import { DomeBlogServiceService } from 'src/app/services/dome-blog-service.service';
import type { DomeBlogEntry } from 'src/app/services/dome-blog-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { BlogEntryDetailComponent } from './blog-entry-detail.component';
import { convertToParamMap } from '@angular/router';

describe('BlogEntryDetailComponent', () => {
    const buildComponent = (slugOrId = 'entry-slug', serviceOverrides?: Partial<any>) => {
        const route = {
            snapshot: {
                paramMap: convertToParamMap({ slugOrId })
            }
        } as any;
        const router = { navigate: vi.fn().mockName('navigate') } as any;
        const domeBlogService = {
            getBlogEntries: vi.fn().mockName('getBlogEntries').mockResolvedValue([
                { _id: 'entry-1', slug: 'entry-slug' }
            ]),
            getBlogEntryById: vi.fn().mockName('getBlogEntryById').mockResolvedValue({
                _id: 'entry-1',
                title: 'Entry title',
                metaDescription: 'Meta description',
                content: 'Body content'
            }),
            deleteBlogEntry: vi.fn().mockName('deleteBlogEntry').mockResolvedValue({ ok: true }),
            ...serviceOverrides
        } as any;

        const localStorageService = {
            getObject: vi.fn().mockName('getObject').mockReturnValue({}),
            getValidLoginInfo: vi.fn().mockName('getValidLoginInfo').mockReturnValue(null)
        } as any;
        const titleService = { setTitle: vi.fn().mockName('setTitle') } as any;
        const metaService = { updateTag: vi.fn().mockName('updateTag') } as any;
        const translateService = {
            instant: vi.fn().mockName('instant').mockImplementation((key: string, params?: Record<string, any>) => params ? `${key} ${Object.values(params).join(' ')}` : key)
        } as any;

        TestBed.configureTestingModule({
            providers: [
                { provide: ActivatedRoute, useValue: route },
                { provide: Router, useValue: router },
                { provide: DomeBlogServiceService, useValue: domeBlogService },
                { provide: LocalStorageService, useValue: localStorageService },
                { provide: Title, useValue: titleService },
                { provide: Meta, useValue: metaService },
                { provide: TranslateService, useValue: translateService },
                { provide: ChangeDetectorRef, useValue: { markForCheck: () => { } } }
            ]
        });
        const component = TestBed.runInInjectionContext(() => new BlogEntryDetailComponent());

        return { component, router, domeBlogService, titleService, metaService };
    };

    it('should create', () => {
        const { component } = buildComponent();
        expect(component).toBeTruthy();
    });

    it('should resolve slug to entry and apply seo metadata on init', async () => {
        const { component, domeBlogService, titleService, metaService } = buildComponent('entry-slug');

        await component.ngOnInit();

        expect(domeBlogService.getBlogEntries).toHaveBeenCalledWith({ contentType: 'blog' });
        expect(domeBlogService.getBlogEntryById).toHaveBeenCalledWith('entry-1');
        expect(titleService.setTitle).toHaveBeenCalledWith('Entry title');
        expect(metaService.updateTag).toHaveBeenCalledWith({ name: 'description', content: 'Meta description' });
    });

    it('should return featured image from string or object', () => {
        const { component } = buildComponent();
        component.entry = { featuredImage: ' https://cdn/test.png ' };
        expect(component.getFeaturedImage()).toBe('https://cdn/test.png');

        component.entry = { featuredImage: { url: ' https://cdn/obj.png ' } };
        expect(component.getFeaturedImage()).toBe('https://cdn/obj.png');
    });

    it('should normalize tags from array and csv', () => {
        const { component } = buildComponent();
        component.entry = { tags: [' ai ', '', 'news'] };
        expect(component.getEntryTags()).toEqual(['ai', 'news']);

        component.entry = { tags: 'one, two, , three' };
        expect(component.getEntryTags()).toEqual(['one', 'two', 'three']);
    });

    it('should open delete confirmation when entry id exists', () => {
        const { component } = buildComponent();
        component.entry = { _id: 'entry-2', title: 'Delete me' };

        component.openDeleteDialog();

        expect(component.showDeleteConfirm).toBe(true);
        expect(component.deleteConfirmMessage).toContain('Delete me');
    });

    it('should delete entry and navigate back', async () => {
        const { component, domeBlogService, router } = buildComponent();
        component.entry = { _id: 'entry-5', title: 'Post' };

        await component.confirmDeleteEntry();

        expect(domeBlogService.deleteBlogEntry).toHaveBeenCalledWith('entry-5');
        expect(router.navigate).toHaveBeenCalledWith(['/blog']);
        expect(component.deleting).toBe(false);
    });

    it('should fallback to id lookup for object ids', async () => {
        const objectId = '507f1f77bcf86cd799439011';
        const { component, domeBlogService } = buildComponent(objectId);
        domeBlogService.getBlogEntryById.mockResolvedValue({ _id: objectId, title: 'By id' });

        const result = await component.getEntryBySlugOrId(objectId);

        expect(domeBlogService.getBlogEntryById).toHaveBeenCalledWith(objectId);
        expect((result as DomeBlogEntry)._id).toBe(objectId);
    });
});
