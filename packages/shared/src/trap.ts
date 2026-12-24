import { createFocusTrap, type Options } from 'focus-trap';

/**
 * Alpine's x-trap (@alpinejs/focus), for the component packages, with the focus-trap library
 * it is built on: once its value turns on, `.noscroll` locks the page's scroll at once, the
 * focus moves in 15 ms later (to an [autofocus] element inside, else the first tabbable one)
 * and stays inside, and `.inert` hides the rest of the page from screen readers (aria-hidden
 * on every sibling up to the body) a $nextTick after that; once it turns off, all of it is
 * undone and the focus goes back where it was. Escape and a click outside do not release it.
 */
export interface XTrapModifiers {
    inert?: boolean;
    noscroll?: boolean;
    noreturn?: boolean;
    noautofocus?: boolean;
}

/** Alpine's $nextTick, outside a component: a microtask, then a task. */
export const alpineTick = (fn: () => void) => queueMicrotask(() => void setTimeout(fn));

/** setInert(): aria-hidden on every sibling of the element and of each parent up to the body. */
function setInert(el: HTMLElement): () => void {
    const undos: Array<() => void> = [];
    crawlSiblingsUp(el, (sibling) => {
        const cache = sibling.hasAttribute('aria-hidden');
        sibling.setAttribute('aria-hidden', 'true');
        undos.push(() => cache || sibling.removeAttribute('aria-hidden'));
    });

    return () => {
        while (undos.length) undos.pop()!();
    };
}

function crawlSiblingsUp(el: Element, callback: (sibling: Element) => void) {
    if (el.isSameNode(el.ownerDocument.body) || !el.parentNode) return;
    Array.from((el.parentNode as Element).children).forEach((sibling) => {
        if (sibling.isSameNode(el)) crawlSiblingsUp(el.parentNode as Element, callback);
        else callback(sibling);
    });
}

/** disableScrolling(): the page's overflow hidden, its scrollbar's width given back as padding. */
function disableScrolling(): () => void {
    const root = document.documentElement;
    const overflow = root.style.overflow;
    const paddingRight = root.style.paddingRight;
    const scrollbarWidth = window.innerWidth - root.clientWidth;
    const scrollbarGutter = window.getComputedStyle(root).scrollbarGutter;
    root.style.overflow = 'hidden';
    if (scrollbarGutter && scrollbarGutter !== 'auto') {
        return () => {
            root.style.overflow = overflow;
        };
    }
    root.style.paddingRight = `${scrollbarWidth}px`;

    return () => {
        root.style.overflow = overflow;
        root.style.paddingRight = paddingRight;
    };
}

/**
 * The directive on `el`: set() as its expression's value changes, destroy() as the element goes.
 * `tick`: Alpine's $nextTick as the component has it (Alpine holds them while a transition
 * starts: the viewer's, so the page is hidden once its "to" classes are on).
 */
export function xTrap(el: HTMLElement, modifiers: XTrapModifiers = {}, tick: (fn: () => void) => void = alpineTick) {
    let oldValue = false;
    const options: Options = { escapeDeactivates: false, allowOutsideClick: true, fallbackFocus: () => el };
    let undoInert = () => {};
    if (modifiers.noautofocus) options.initialFocus = false;
    else {
        const autofocusEl = el.querySelector<HTMLElement>('[autofocus]');
        if (autofocusEl) options.initialFocus = autofocusEl;
    }
    let gone = false;
    if (modifiers.inert) {
        options.onPostActivate = () => {
            tick(() => {
                if (gone || !oldValue) return;
                // Shut and opened again before the first tick came: two of them, one page to give back.
                undoInert();
                undoInert = setInert(el);
            });
        };
    }
    const trap = createFocusTrap(el, options);
    let undoDisableScrolling = () => {};
    let activation: ReturnType<typeof setTimeout> | null = null;
    const releaseFocus = () => {
        undoInert();
        undoInert = () => {};
        undoDisableScrolling();
        undoDisableScrolling = () => {};
        trap.deactivate({ returnFocus: !modifiers.noreturn });
    };

    return {
        set(value: unknown) {
            if (oldValue === value) return;
            if (value && !oldValue) {
                if (modifiers.noscroll) undoDisableScrolling = disableScrolling();
                activation = setTimeout(() => {
                    activation = null;
                    if (!gone) trap.activate();
                }, 15);
            }
            if (!value && oldValue) {
                // Shut within its 15 ms: Alpine's trap still comes on later, over a page it no
                // longer covers (the focus pulled into it, the page hidden); this one does not.
                if (activation) clearTimeout(activation);
                activation = null;
                releaseFocus();
            }
            oldValue = !!value;
        },
        destroy() {
            gone = true;
            if (activation) clearTimeout(activation);
            releaseFocus();
        },
    };
}
