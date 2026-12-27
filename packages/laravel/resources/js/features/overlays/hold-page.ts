import { onAlpineInit } from '../../runtime/alpine';
import { holdScroll, holdStyle } from '../../shared/page-hold';

/**
 * `x-hold-page="open"`: the page does not scroll while it is true. In place of `x-trap.noscroll`,
 * which gives back what it found: closed in another order than they were opened, two of them left
 * the page still for good. `.body` holds the body's scroll, as a dialog does.
 */
onAlpineInit(() => {
    window.Alpine.directive('hold-page', (el: HTMLElement, { expression, modifiers }: any, { evaluateLater, effect, cleanup }: any) => {
        const read = evaluateLater(expression);
        let release: (() => void) | null = null;
        const hold = (on: boolean) => {
            if (on === !!release) return;
            if (on) release = modifiers.includes('body') ? holdStyle(document.body, 'overflow', 'hidden', el).release : holdScroll(el);
            else {
                release!();
                release = null;
            }
        };

        effect(() => read((value: unknown) => hold(!!value)));
        cleanup(() => hold(false));
    });
});
