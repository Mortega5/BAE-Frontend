import { Component, ChangeDetectorRef, ElementRef, Input, Output, EventEmitter, OnInit, OnDestroy, OnChanges, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { faComments } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from '../button/button.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { EmptyStateComponent } from '../empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';
import { QuoteService } from 'src/app/features/quotes/services/quote.service';
import {LocalStorageService} from "src/app/services/local-storage.service";
import { NotificationService } from '../../services/notification.service';
import { Note } from '../../models/quote.model';
import { LoginInfo } from 'src/app/models/interfaces';
import { LocaleDatePipe } from 'src/app/shared/pipes/locale-date.pipe';

type QuoteNote = Note;

@Component({
    selector: 'app-chat-modal',
    imports: [NgClass, LocaleDatePipe, FormsModule, TranslatePipe, ButtonComponent, ModalComponent, EmptyStateComponent, LoadingSpinnerComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './chat-modal.component.html'
})
export class ChatModalComponent implements OnInit, OnDestroy, OnChanges {
  private quoteService = inject(QuoteService);
  private localStorage = inject(LocalStorageService);
  private notificationService = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  @Input() isOpen = false;
  @Input() quoteId: string | null = null;
  @Output() closed = new EventEmitter<void>();

  protected readonly faComments = faComments;

  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLElement>;

  messages: QuoteNote[] = [];
  newMessage = '';
  isLoading = false;
  error = false;
  isSending = false;
  currentUserId: string | null = null;
  
  private pollingInterval: ReturnType<typeof setInterval> | undefined;

  ngOnInit() {
    const aux = this.localStorage.getObject('login_items') as LoginInfo;

    if(aux.logged_as == aux.id){
      this.currentUserId = aux.partyId;
    } else {
      const loggedOrg = aux.organizations.find((element) => element.id == aux.logged_as)!
      this.currentUserId = loggedOrg.partyId
    }
    if (this.isOpen && this.quoteId) {
      this.loadMessages();
      this.startPolling();
    }
  }

  ngOnChanges() {
    if (this.isOpen && this.quoteId) {
      const aux = this.localStorage.getObject('login_items') as LoginInfo;

      if(aux.logged_as == aux.id){
        this.currentUserId = aux.partyId;
      } else {
        const loggedOrg = aux.organizations.find((element) => element.id == aux.logged_as)!
        this.currentUserId = loggedOrg.partyId
      }

      //this.currentUserId = this.loginService.getUserId();
      this.loadMessages();
      this.startPolling();
    } else if (!this.isOpen) {
      this.stopPolling();
      this.resetState();
    }
  }

  ngOnDestroy() {
    this.stopPolling();
  }

  async loadMessages() {
    if (!this.quoteId) return;

    this.isLoading = true;
    this.error = false;

    try {
      const quote = await this.quoteService.getQuoteById(this.quoteId).toPromise();
      if(quote)
      this.messages = Array.isArray(quote?.note) ? quote.note : [];
      this.scrollToBottom();
    } catch (err) {
      console.error('Error loading messages:', err);
      this.error = true;
    } finally {
      this.isLoading = false;
      // Set after an await (or by the polling timer): OnPush does not notice it by itself
      this.cdr.markForCheck();
    }
  }

  async sendMessage() {
    if (!this.newMessage.trim() || !this.quoteId || !this.currentUserId || this.isSending) {
      return;
    }

    this.isSending = true;

    try {
      await this.quoteService.addNoteToQuote(this.quoteId, this.newMessage.trim(), this.currentUserId).toPromise();
      this.newMessage = '';
      // Reload messages after sending
      await this.loadMessages();
    } catch (err: unknown) {
      console.error('Error sending message:', err);
      const e = err as { error?: { error?: string; message?: string }; message?: string } | null | undefined;
      this.notificationService.showError('CHAT_MODAL._send_error', { details: e?.error?.error || e?.error?.message || e?.message });
    } finally {
      this.isSending = false;
      this.cdr.markForCheck();
    }
  }

  onEnterKey(event: Event) {
    event.preventDefault();
    this.sendMessage();
  }

  isMyMessage(message: QuoteNote): boolean {
    return message.author === this.currentUserId;
  }

  getShortQuoteId(): string {
    if (!this.quoteId) return '';
    return this.quoteId.length > 8 ? this.quoteId.slice(-8) : this.quoteId;
  }

  closeModal() {
    this.closed.emit();
  }

  private startPolling() {
    this.stopPolling(); // Clear any existing polling
    this.pollingInterval = setInterval(() => {
      if (this.isOpen && this.quoteId) {
        this.loadMessages();
      }
    }, 300000); // Poll every 5 minutes (300,000 ms)
  }

  private stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = undefined;
    }
  }

  private resetState() {
    this.messages = [];
    this.newMessage = '';
    this.isLoading = false;
    this.error = false;
    this.isSending = false;
  }

  private scrollToBottom() {
    // After the new messages render
    setTimeout(() => {
      const container = this.messagesContainer?.nativeElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    });
  }
} 