import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DomeBlogEntry } from 'src/app/services/dome-blog-service.service';
import { EntryFormComponent } from './entry-form.component';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';
import { of } from 'rxjs';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { DomeBlogServiceService } from 'src/app/services/dome-blog-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';

describe('EntryFormComponent', () => {
    const buildComponent = (options?: {
        routeId?: string | null;
        entryById?: any;
        entries?: any[];
    }) => {
        const routeId = options?.routeId ?? null;
        const route = {
            snapshot: {
                paramMap: convertToParamMap(routeId ? { id: routeId } : {})
            }
        } as any;

        const router = {
            navigate: vi.fn().mockName('navigate')
        } as any;

        const localStorageService = {
            getObject: vi.fn().mockName('getObject').mockReturnValue({}),
            getValidLoginInfo: vi.fn().mockName('getValidLoginInfo').mockReturnValue({})
        } as any;

        const domeBlogService = {
            getBlogEntries: vi.fn().mockName('getBlogEntries').mockResolvedValue(options?.entries ?? []),
            getBlogEntryById: vi.fn().mockName('getBlogEntryById').mockResolvedValue(options?.entryById ?? {}),
            createBlogEntry: vi.fn().mockName('createBlogEntry').mockReturnValue(of({ ok: true })),
            updateBlogEntry: vi.fn().mockName('updateBlogEntry').mockResolvedValue({ ok: true }),
            deleteBlogEntry: vi.fn().mockName('deleteBlogEntry').mockResolvedValue({ ok: true })
        } as any;

        const notificationService = {
            showSuccess: vi.fn().mockName('showSuccess'),
            showError: vi.fn().mockName('showError'),
            showWarning: vi.fn().mockName('showWarning'),
            showInfo: vi.fn().mockName('showInfo')
        } as any;

        const translateService = {
            instant: vi.fn().mockName('instant').mockImplementation((key: string) => key)
        } as any;

        TestBed.configureTestingModule({
            providers: [
                { provide: AttachmentServiceService, useValue: {} },
                { provide: ActivatedRoute, useValue: route },
                { provide: Router, useValue: router },
                { provide: LocalStorageService, useValue: localStorageService },
                { provide: DomeBlogServiceService, useValue: domeBlogService },
                { provide: NotificationService, useValue: notificationService },
                { provide: TranslateService, useValue: translateService },
                { provide: ChangeDetectorRef, useValue: { markForCheck: () => { } } }
            ]
        });

        const component = TestBed.runInInjectionContext(() => new EntryFormComponent());

        return { component, route, router, domeBlogService, notificationService };
    };

    it('should create', () => {
        const { component } = buildComponent();
        expect(component).toBeTruthy();
    });

    it('should normalize slug values', () => {
        const { component } = buildComponent();
        expect(component.slugify('  Hello World!!!  ')).toBe('hello-world');
        expect(component.slugify('Test---Slug')).toBe('test-slug');
    });

    it('should parse tags as deduped normalized array', () => {
        const { component } = buildComponent();
        component.entryForm.controls['tags'].setValue(['AI', '  growth  marketing', 'ai', '', 'Product   Updates ']);

        expect(component.parseTagsFromForm()).toEqual(['AI', 'growth marketing', 'Product Updates']);
    });

    it('should populate edit form values including tags and featured image on init', async () => {
        const { component, domeBlogService } = buildComponent({
            routeId: 'entry-1',
            entries: [],
            entryById: {
                _id: 'entry-1',
                title: 'Post Title',
                slug: 'post-title',
                featuredImage: { url: 'https://cdn/cover.png' },
                metaDescription: 'Meta text',
                excerpt: 'Excerpt text',
                tags: ['one', 'two'],
                content: 'Body'
            }
        });

        await component.ngOnInit();

        expect(domeBlogService.getBlogEntryById).toHaveBeenCalledWith('entry-1');
        expect(component.entryForm.controls['slug'].value).toBe('post-title');
        expect(component.entryForm.controls['featuredImage'].value).toEqual({
            name: 'cover.png', url: 'https://cdn/cover.png', attachmentType: 'image/*'
        });
        expect(component.entryForm.controls['tags'].value).toEqual(['one', 'two']);
    });

    it('should include tags and seo fields in create payload and fallback author from session info', async () => {
        const { component, domeBlogService, router } = buildComponent();
        component.partyId = 'party-1';
        component.name = 'Author Name';
        component.entryForm.setValue({
            contentType: 'blog',
            title: 'My Entry',
            slug: 'my-entry',
            featuredImage: 'https://cdn/cover.png',
            metaDescription: 'Meta',
            excerpt: 'Excerpt',
            tags: ['AI', 'ai', 'Launches'],
            author: '',
            date: '',
            content: 'Body'
        });

        await component.create();

        expect(domeBlogService.createBlogEntry).toHaveBeenCalledWith({
            title: 'My Entry',
            slug: 'my-entry',
            contentType: 'blog',
            featuredImage: 'https://cdn/cover.png',
            metaDescription: 'Meta',
            excerpt: 'Excerpt',
            tags: ['AI', 'Launches'],
            partyId: 'party-1',
            author: 'Author Name',
            content: 'Body'
        });
        expect(router.navigate).toHaveBeenCalledWith(['/blog']);
    });

    it('should extract featured image url from object value', () => {
        const { component } = buildComponent();
        component.entryForm.controls['featuredImage'].setValue({ url: 'https://cdn/object.png' } as any);

        expect(component.getFeaturedImageUrl()).toBe('https://cdn/object.png');
    });

    it('should detect duplicate slug from existing entries except same id', () => {
        const { component } = buildComponent();
        component.blogId = 'entry-2';
        component.existingEntries = [
            { _id: 'entry-2', slug: 'same-slug' } as DomeBlogEntry,
            { _id: 'entry-3', slug: 'same-slug' } as DomeBlogEntry
        ];
        component.entryForm.controls['slug'].setValue('same-slug');

        expect(component.isSlugTaken()).toBe(true);
    });

    it('should block submit while loading', () => {
        const { component } = buildComponent();
        component.entryForm.setValue({
            contentType: 'blog',
            title: 'My Entry',
            slug: 'my-entry',
            featuredImage: null,
            metaDescription: '',
            excerpt: '',
            tags: [],
            author: '',
            date: '',
            content: 'Body'
        });
        component.loading = true;

        expect(component.canSubmit()).toBe(false);
    });

    it('should include optional author and date on update payload when provided', async () => {
        const { component, domeBlogService } = buildComponent({ routeId: 'entry-1' });
        component.blogId = 'entry-1';
        component.entryForm.setValue({
            contentType: 'blog',
            title: 'Updated entry',
            slug: 'updated-entry',
            featuredImage: null,
            metaDescription: '',
            excerpt: '',
            tags: ['one', 'two'],
            author: 'Manual Author',
            date: '2026-05-27T10:30',
            content: 'Updated body'
        });

        await component.update();

        expect(domeBlogService.updateBlogEntry).toHaveBeenCalledWith({
            title: 'Updated entry',
            slug: 'updated-entry',
            featuredImage: '',
            metaDescription: '',
            excerpt: '',
            tags: ['one', 'two'],
            contentType: 'blog',
            content: 'Updated body',
            author: 'Manual Author',
            date: '2026-05-27T10:30'
        }, 'entry-1');
    });

    it('should delete entry and navigate back when confirmed', async () => {
        const { component, domeBlogService, router } = buildComponent({ routeId: 'entry-9' });
        component.blogId = 'entry-9';

        await component.confirmDelete();

        expect(domeBlogService.deleteBlogEntry).toHaveBeenCalledWith('entry-9');
        expect(router.navigate).toHaveBeenCalledWith(['/blog']);
        expect(component.loading).toBe(false);
    });

    it('should only offer the question, answer and type fields for a FAQ', async () => {
        const { component } = buildComponent();
        await component.ngOnInit();
        expect(component.fields.map(f => f.name)).toContain('slug');

        component.entryForm.controls['contentType'].setValue('faq');

        expect(component.fields.map(f => f.name)).toEqual(['contentType', 'title', 'content']);
    });

    it('should flag a slug that is already used by the same content type', async () => {
        const { component } = buildComponent({ entries: [{ _id: 'other', slug: 'taken', contentType: 'blog' }] });
        await component.ngOnInit();
        component.entryForm.controls['slug'].setValue('taken');

        expect(component.entryForm.controls['slug'].hasError('slugTaken')).toBe(true);
    });

    it('should only ask before leaving when the form has unsaved changes', () => {
        const { component } = buildComponent();
        expect(component.confirmLeave()).toBe(true);

        component.entryForm.controls['title'].markAsDirty();
        expect(component.leaveNeedsConfirmation).toBe(true);
    });
});
