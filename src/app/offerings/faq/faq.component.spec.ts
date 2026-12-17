import type { MockedObject } from "vitest";
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { DomeBlogServiceService } from 'src/app/services/dome-blog-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';

import { FaqComponent } from './faq.component';

describe('FaqComponent', () => {
    let component: FaqComponent;
    let fixture: ComponentFixture<FaqComponent>;
    let domeBlogService: MockedObject<DomeBlogServiceService>;

    beforeEach(async () => {
        domeBlogService = {
            getBlogEntries: vi.fn().mockName("DomeBlogServiceService.getBlogEntries"),
            deleteBlogEntry: vi.fn().mockName("DomeBlogServiceService.deleteBlogEntry")
        } as unknown as MockedObject<DomeBlogServiceService>;
        domeBlogService.getBlogEntries.mockResolvedValue([]);
        domeBlogService.deleteBlogEntry.mockResolvedValue({});

        await TestBed.configureTestingModule({
            imports: [FaqComponent],
            providers: [provideTranslateService(),
                provideRouter([]),
                { provide: DomeBlogServiceService, useValue: domeBlogService },
                { provide: LocalStorageService, useValue: { getObject: vi.fn().mockName('getObject').mockReturnValue({}), getValidLoginInfo: vi.fn().mockName('getValidLoginInfo').mockReturnValue(null) } }
            ]
        })
            .compileComponents();

        fixture = TestBed.createComponent(FaqComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should open one FAQ at a time', () => {
        component.toggleFaq('one');
        expect(component.isOpen('one')).toBe(true);

        component.toggleFaq('two');
        expect(component.isOpen('one')).toBe(false);
        expect(component.isOpen('two')).toBe(true);
    });
});
