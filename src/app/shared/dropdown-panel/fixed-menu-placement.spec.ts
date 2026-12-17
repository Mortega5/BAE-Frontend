import { placeFixedMenu } from './fixed-menu-placement';

describe('placeFixedMenu', () => {
    const anchorAt = (rect: Partial<DOMRect>) => ({ getBoundingClientRect: () => rect as DOMRect } as HTMLElement);

    beforeEach(() => {
        vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000);
        vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(800);
    });

    it('opens under the button, aligned to its right edge', () => {
        expect(placeFixedMenu(anchorAt({ top: 100, bottom: 132, right: 900 }))).toEqual({ top: 140, bottom: null, right: 100 });
    });

    it('opens above the button when there is no room below', () => {
        expect(placeFixedMenu(anchorAt({ top: 700, bottom: 732, right: 900 }))).toEqual({ top: null, bottom: 108, right: 100 });
    });

    it('keeps a gap from the edge of the window', () => {
        expect(placeFixedMenu(anchorAt({ top: 100, bottom: 132, right: 999 })).right).toBe(8);
    });
});
