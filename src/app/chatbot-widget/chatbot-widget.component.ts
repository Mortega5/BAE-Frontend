import { ChangeDetectorRef, Component, ElementRef, ViewEncapsulation, ChangeDetectionStrategy, inject, OnInit } from '@angular/core';
import {NgClass} from "@angular/common";
import { LocalStorageService } from '../services/local-storage.service';
import { LoginInfo } from '../models/interfaces';
import { environment } from 'src/environments/environment';
import { TranslatePipe } from '@ngx-translate/core';

import { ActivateDirective } from 'src/app/shared/activate/activate.directive';
@Component({
    selector: 'app-chatbot-widget',
    imports: [ActivateDirective, NgClass, TranslatePipe],
    templateUrl: './chatbot-widget.component.html',
    styleUrl: './chatbot-widget.component.css',
    changeDetection: ChangeDetectionStrategy.Eager,
    encapsulation: ViewEncapsulation.None
})
export class ChatbotWidgetComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private localStorage = inject(LocalStorageService);


  state: boolean;
  messages: { name: string; message: string; role?: string }[];
  chatbox: HTMLElement;

  ngOnInit() {
    this.chatbox = this.el.nativeElement.querySelector<HTMLElement>('.chatbox__support')!

    this.state = false;
    this.messages = [];
  }

  onKeyUp(event: KeyboardEvent) {
    if (event.key === "Enter") {
      this.onSendButton()
    }
  }

  toggleState() {
    this.state = !this.state;
    this.cdr.detectChanges();
    this.chatbox = this.el.nativeElement.querySelector<HTMLElement>('.chatbox__support')!
    this.updateChatText();
    // show or hides the box
    /*if(this.state) {
      this.chatbox.classList.add('chatbox--active')
    } else {
      this.chatbox.classList.remove('chatbox--active')
    }*/
    
  }

  onSendButton() {
    const textField = this.chatbox.querySelector('input')!;
    const text1 = textField.value

    if (text1 === "") {
      return;
    }

    // Build the message depending on the user role
    let name = "guest"
    let role = environment.BUYER_ROLE; // FIXME: Default role must be guest when supported

    const userInfo = this.localStorage.getObject('login_items') as LoginInfo;

    // The user is logged in
    if (userInfo.id) {
      let roles: string[]
      role = environment.BUYER_ROLE;
      name = userInfo.username

      if (userInfo.logged_as !== userInfo.id) {
        const loggedOrg = userInfo.organizations.find(element => element.id == userInfo.logged_as)!
        roles = loggedOrg.roles.map(elem => {
          return elem.name
        })
      } else {
        roles = userInfo.roles.map(elem => {
          return elem.name
        })
      }

      if (roles.includes(environment.SELLER_ROLE)) {
        role = "Provider"
      }
    }

    const msg1 = { name: name, message: text1, role: role }
    this.messages.push(msg1);

    this.updateChatText()
    textField.value = ''

    fetch(environment.CHAT_API, {
      method: 'POST',
      body: JSON.stringify({ message: text1, role: role }),
      mode: 'cors',
      headers: {
        'Content-Type': 'application/json'
      },
    })
    .then(r => r.json())
    .then(r => {
      const msg2 = { name: "DomeGPT", message: r.answer };
      this.messages.push(msg2);
      this.updateChatText()
    }).catch((error) => {
      console.error('Error:', error);
      this.updateChatText()
    });
  }

  updateChatText() {
    let html = '';
    this.messages.slice().reverse().forEach(function(item) {
      if (item.name === "DomeGPT") {
        html += '<div class="messages__item messages__item--visitor">' + item.message + '</div>'
      } else {
        html += '<div class="messages__item messages__item--operator">' + item.message + '</div>'
      }
    });

    const chatmessage = this.chatbox.querySelector('.chatbox__messages')!;
    chatmessage.innerHTML = html;

    this.cdr.detectChanges();
  }
}
