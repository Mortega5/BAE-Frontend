import { Component, HostListener, Input, OnInit, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { faMessagePen, faHandsHoldingHeart } from "@fortawesome/pro-solid-svg-icons";
import {EventMessageService} from "../../services/event-message.service";
import { FeedbackServiceService } from "src/app/services/feedback-service.service"
import {LocalStorageService} from "../../services/local-storage.service";
import { NotificationService } from "../../services/notification.service";
import { lastValueFrom } from 'rxjs';
import { FeedbackInfo } from 'src/app/models/interfaces';
import { environment } from 'src/environments/environment';
import { ButtonComponent } from '../button/button.component';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'feedback-modal',
    templateUrl: './feedback-modal.component.html',
    styleUrl: './feedback-modal.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ButtonComponent, FaIconComponent, NgClass, FormsModule, TranslatePipe]
})
export class FeedbackModalComponent implements OnInit {
  private eventMessage = inject(EventMessageService);
  private feedbackService = inject(FeedbackServiceService);
  private localStorage = inject(LocalStorageService);
  private notificationService = inject(NotificationService);

  @Input() rateMessage: string
  @Input() writeMessage: string
  @Input() type: string
  protected readonly faMessagePen = faMessagePen;
  protected readonly faHandsHoldingHeart = faHandsHoldingHeart;
  rating = 0; // Current rating
  addComment=false;
  /** A signal: it is set after the request answers, where OnPush would not notice a plain field. */
  protected readonly showThanksMessage = signal(false);
  checkCampaing=false;
  wantsFeedback = false;

  @HostListener('document:click')
  onClick() {
    this.eventMessage.emitCloseFeedback(true);
  }

  ngOnInit(): void {
    if(this.type=='campaign'){
      this.checkCampaing=true;      
    }else{
      this.checkCampaing=false;
    }
  }

  updateFeedback(){
    this.checkCampaing=false;
    if (!this.wantsFeedback) {
      this.eventMessage.emitCloseFeedback(true);
    }

    const feedbackInfo = this.localStorage.getObject('feedback') as FeedbackInfo;

    const wantsFeedback = {
      "approval": this.wantsFeedback,
      "expire": feedbackInfo?.expire,
    }
    this.localStorage.setObject('feedback',wantsFeedback)
  }

  setRating(star: number) {
    this.rating = star;
  }

  async next(){
    if(this.addComment==false){
      this.addComment=true;
    } else {
      const body: Record<string, unknown> = {
        "rating": this.rating,
        "type": this.type
      }
      if (document.getElementById("message") != null){
        body["description"] = (document.getElementById("message") as HTMLTextAreaElement)?.value
      }

      try {
        await lastValueFrom(this.feedbackService.sendFeedback(body))
        this.showThanksMessage.set(true);
      } catch (error: unknown) {
        console.error('There was an error while sending feedback!', error);
        const e = error as { error?: { error?: string; message?: string }; message?: string } | null | undefined;
        this.notificationService.showError('FEEDBACK._error', { details: e?.error?.error || e?.error?.message || e?.message });
      }
    }

  }

  hide(){
    const feedbackInfo = this.localStorage.getObject('feedback') as FeedbackInfo;
    const expiration = feedbackInfo?.expire ?? environment?.feedbackCampaignExpiration ?? 0;
    const wantsFeedback : FeedbackInfo = {
      "expire": expiration,
      "approval": false
    }
    this.localStorage.setObject('feedback',wantsFeedback)
    this.eventMessage.emitCloseFeedback(true);
  }

}