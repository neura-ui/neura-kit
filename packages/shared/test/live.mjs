/**
 * The page as tests/fixtures/live-markup.json was drawn, for the test that writes it
 * (tests/js/parity/live-markup.test.ts, under Alpine) and the package tests that hold React
 * and Vue to it. No imports: the root tests run before the packages are built.
 */

/** Toast cards are 56px tall; layout reads it to stack them. happy-dom lays nothing out. */
export function stubLayout(window) {
    const descriptor = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetHeight');
    Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get() {
            return this.hasAttribute('data-toast') ? 56 : (descriptor?.get?.call(this) ?? 0);
        },
    });
}

/**
 * A copy of `el` with what changes from run to run set down the same way on every side: a
 * toast's id, how far its countdown has run, and an input's value (a property the copy's
 * HTML would lose).
 */
export function freeze(el) {
    const copy = el.cloneNode(true);
    const from = [el, ...el.querySelectorAll('*')];
    const to = [copy, ...copy.querySelectorAll('*')];
    to.forEach((node, index) => {
        if (node.hasAttribute('data-id')) node.setAttribute('data-id', 'ID');
        if (node.tagName === 'INPUT') node.setAttribute('value', from[index].value);
        if (node.tagName === 'SPAN' && node.parentElement?.classList.contains('nk-toast-timer')) {
            node.setAttribute('style', 'transform: scaleX(TIME);');
        }
    });

    return copy;
}

/** Every card drawn and placed: in the stack at its depth, its enter animation done. */
export function toastsAtRest(pile, count) {
    const cards = [...(pile?.querySelectorAll('[data-toast]') ?? [])].filter((card) => card.isConnected && !card.closest('template'));

    return cards.length === count && cards.every((card) => card.dataset.y !== undefined && card.style.opacity === '1' && card.style.transform.startsWith('translate3d(var(--tx'));
}

/** The frozen states: each with the input it was drawn from (`toasts`, or `options` and `loading`). */
export async function liveStates() {
    const { readFileSync } = await import('node:fs');

    return JSON.parse(readFileSync(new URL('../../../tests/fixtures/live-markup.json', import.meta.url), 'utf8'));
}

/** What the dialog manager's components add on purpose: a slot name on the root, a role on the panel. */
const dialog = 'root > div.fixed[0]';
export const MANAGED = {
    ownAt: {
        [dialog]: ['data-slot'],
        [`${dialog} > div.flex[1] > div.relative[0]`]: ['role', 'aria-modal'],
    },
};

/**
 * While a confirm runs, the Blade manager disables its buttons with x-bind:disabled, which
 * the Blade button never sees: it keeps the aria-disabled="false" it derived from having no
 * `disabled` attribute. The components follow the button's own rule and say true. A Blade bug.
 */
const actions = `${dialog} > div.flex[1] > div.relative[0] > div.p-6[0] > div.flex[1]`;
export const BUSY = {
    expect: {
        [`${actions} > button.relative[0]`]: { 'aria-disabled': 'true' },
        [`${actions} > button.relative[1]`]: { 'aria-disabled': 'true' },
    },
};
