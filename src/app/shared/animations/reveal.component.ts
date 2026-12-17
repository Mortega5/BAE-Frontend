import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The wrapper of a block that opens and closes when the user changes something (a field that only applies to one choice). It is a grid with one
 * row that goes from 0fr to 1fr, the one way to animate a height that is not known in every browser. Put what appears inside and ask for the
 * animation on it: `<app-reveal animate.enter="anim-reveal-in" animate.leave="anim-reveal-out">`. The styles are in `animations.css`. */
@Component({
    selector: 'app-reveal',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'anim-reveal' },
    template: '<div class="anim-reveal-inner"><ng-content /></div>',
})
export class RevealComponent {}
