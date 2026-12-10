import { Component, EventEmitter, Input, Output } from '@angular/core';

/** For the specs of the components that use app-modal: the real modal draws its content in an overlay of the document, outside the fixture,
 * and this one draws it in place. Swap it in with
 * `.overrideComponent(TheComponent, { remove: { imports: [ModalComponent] }, add: { imports: [ModalStubComponent] } })`. */
@Component({ selector: 'app-modal',
 template: '<ng-content />' })
export class ModalStubComponent {
  @Input() visible = false;
  @Input() width = '';
  @Input() closeOnEscape = true;
  @Output() closed = new EventEmitter<void>();
}
