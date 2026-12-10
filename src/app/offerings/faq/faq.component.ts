import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DomeBlogEntry, DomeBlogServiceService } from 'src/app/services/dome-blog-service.service';
import { extractBlogEntries, matchesBlogContentType } from 'src/app/pages/dome-blog/blog-entry.util';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MarkdownComponent } from 'ngx-markdown';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronDown, faCircleQuestion } from '@fortawesome/pro-solid-svg-icons';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { ContentCardComponent } from 'src/app/shared/content-card/content-card.component';
import { EmptyStateComponent } from 'src/app/shared/empty-state/empty-state.component';

@Component({
    selector: 'app-faq',
    imports: [TranslatePipe, MarkdownComponent, FaIconComponent, ButtonComponent, ConfirmModalComponent,
        ContentCardComponent, EmptyStateComponent],
    templateUrl: './faq.component.html'
})
export class FaqComponent implements OnInit {
  private router = inject(Router);
  private domeBlogService = inject(DomeBlogServiceService);
  private localStorage = inject(LocalStorageService);
  private translate = inject(TranslateService);
  private cdr = inject(ChangeDetectorRef);

  protected readonly faChevronDown = faChevronDown;
  protected readonly faCircleQuestion = faCircleQuestion;
  faqs: DomeBlogEntry[] = [];
  openFaqId = '';
  checkAdmin = false;
  deletingEntryId: string | null = null;
  showDeleteConfirm = false;
  pendingDeleteEntry: DomeBlogEntry | null = null;
  deleteConfirmTitle = 'FAQ._delete_faq';
  deleteConfirmMessage = '';
  deleteConfirmButtonText = 'BLOG_ENTRY._delete';

  async ngOnInit(): Promise<void> {
    this.initPartyInfo();
    await this.loadFaqs();
  }

  async loadFaqs() {
    try {
      const response = await this.domeBlogService.getBlogEntries({ contentType: 'faq' });
      this.faqs = extractBlogEntries(response).filter((entry) => matchesBlogContentType(entry, 'faq'));
    } catch {
      this.faqs = [];
    } finally {
      this.cdr.markForCheck();
    }
  }

  toggleFaq(id: string) {
    this.openFaqId = this.openFaqId === id ? '' : id;
  }

  isOpen(id: string): boolean {
    return this.openFaqId === id;
  }

  getEntryId(entry: DomeBlogEntry): string {
    return entry?._id || (entry?.['id'] as string) || entry?.slug || entry?.title;
  }

  goToCreate() {
    this.router.navigate(['/blog-entry'], { queryParams: { type: 'faq' } });
  }

  goToUpdate(entry: DomeBlogEntry) {
    const id = (entry?._id || entry?.['id']) as string | undefined;
    if (!id) {
      return;
    }

    this.router.navigate(['/blog-entry/', id], { queryParams: { type: 'faq' } });
  }

  canManageEntry(): boolean {
    return this.checkAdmin;
  }

  isDeletingEntry(entry: DomeBlogEntry): boolean {
    return this.deletingEntryId === (entry?._id || entry?.['id']);
  }

  openDeleteDialog(entry: DomeBlogEntry) {
    const id = (entry?._id || entry?.['id']) as string | undefined;
    if (!id || this.isDeletingEntry(entry)) {
      return;
    }

    this.pendingDeleteEntry = entry;
    this.deleteConfirmMessage = this.translate.instant('BLOG_ENTRY._confirm_delete', { title: entry.title });
    this.showDeleteConfirm = true;
  }

  closeDeleteDialog() {
    this.showDeleteConfirm = false;
    this.pendingDeleteEntry = null;
  }

  async confirmDeleteEntry() {
    const id = (this.pendingDeleteEntry?._id || this.pendingDeleteEntry?.['id']) as string | undefined;
    if (!id) {
      this.closeDeleteDialog();
      return;
    }

    this.deletingEntryId = id;
    this.closeDeleteDialog();
    try {
      await this.domeBlogService.deleteBlogEntry(id);
      await this.loadFaqs();
    } catch (error) {
      console.error('There was an error while deleting the FAQ entry!', error);
    } finally {
      this.deletingEntryId = null;
      this.cdr.markForCheck();
    }
  }

  private initPartyInfo(){
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      this.checkAdmin=aux.roles.some(role =>
        role.name === 'admin'
      );
    }
  }

}
