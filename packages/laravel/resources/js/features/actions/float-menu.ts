/**
 * What a float button does besides being pressed: its menu, and the way back to the top.
 *
 * The menu opens in CSS on `data-open` (themes/float-button.css). Its keys are those of a menu
 * button: Enter, Space or an arrow opens it on an action, the arrows go round, Escape goes back.
 *
 * No framework in it: every version of the kit runs this file, and draws what it says.
 */

import { prefersReducedMotion } from '../../shared/motion-tokens';

const ACTIONS = '[role="menuitem"]:not([disabled], [aria-disabled="true"])';

/** The time a mouse has to cross the space between the button and its actions. */
const LINGER = 200;

export interface FloatMenuOptions {
    /** Opened by a mouse over it too. A finger and the keyboard press it all the same. */
    hover?: boolean;
    /** Its actions are above one another, not side by side. */
    upright?: boolean;
}

/** The action a key goes to from another (-1 when none has the focus); null when it is not a key of the menu. */
export function stepTo(key: string, from: number, count: number, upright: boolean): number | null {
    if (count === 0) return null;
    if (key === 'Home') return 0;
    if (key === 'End') return count - 1;
    if (key === (upright ? 'ArrowDown' : 'ArrowRight')) return (from + 1) % count;
    if (key === (upright ? 'ArrowUp' : 'ArrowLeft')) return from <= 0 ? count - 1 : from - 1;

    return null;
}

/** What scrolls around an element: the closest box that has something to scroll, else the page. */
export function scrollerOf(el: Element): Element {
    for (let box = el.parentElement; box && box !== document.body && box !== document.documentElement; box = box.parentElement) {
        if (box.scrollHeight > box.clientHeight + 1 && /^(auto|scroll|overlay)$/.test(getComputedStyle(box).overflowY)) return box;
    }

    return document.scrollingElement ?? document.documentElement;
}

export interface FloatMenuHost {
    root(): HTMLElement | null;
    trigger(): HTMLElement | null;
    list(): HTMLElement | null;
    /** Whether it is open, and what opens and closes it: the page draws it. */
    isOpen(): boolean;
    turn(open: boolean): void;
    /** Once it is drawn. */
    next(run: () => void): void;
}

export class FloatMenu {
    options: FloatMenuOptions;
    private readonly host: FloatMenuHost;
    /** What pressed last: a click made with a key says nothing. */
    private pointer = '';
    private timer = 0;

    constructor(host: FloatMenuHost, options: FloatMenuOptions = {}) {
        this.host = host;
        this.options = options;
    }

    start(): void {
        document.addEventListener('pointerdown', this.outside, true);
        document.addEventListener('focusin', this.outside, true);
    }

    stop(): void {
        window.clearTimeout(this.timer);
        document.removeEventListener('pointerdown', this.outside, true);
        document.removeEventListener('focusin', this.outside, true);
    }

    private outside = (event: Event): void => {
        if (this.host.isOpen() && !this.host.root()?.contains(event.target as Node)) this.close();
    };

    private actions(): HTMLElement[] {
        return [...(this.host.list()?.querySelectorAll<HTMLElement>(ACTIONS) ?? [])];
    }

    show(focus: 'first' | 'last' | null = null): void {
        window.clearTimeout(this.timer);
        if (!this.host.isOpen()) this.host.turn(true);
        if (!focus) return;
        this.host.next(() => {
            const actions = this.actions();
            actions[focus === 'first' ? 0 : actions.length - 1]?.focus();
        });
    }

    close(back = false): void {
        window.clearTimeout(this.timer);
        if (!this.host.isOpen()) return;
        this.host.turn(false);
        if (back) this.host.trigger()?.focus();
    }

    down(event: PointerEvent): void {
        this.pointer = event.pointerType;
    }

    press(event: MouseEvent): void {
        const byKey = event.detail === 0;
        const open = this.host.isOpen();
        // The mouse that came to press it has just opened it.
        if (open && this.options.hover && !byKey && this.pointer === 'mouse') return;
        if (open) this.close();
        else this.show(byKey ? 'first' : null);
    }

    enter(event: PointerEvent): void {
        if (this.options.hover && event.pointerType === 'mouse') this.show();
    }

    leave(event: PointerEvent): void {
        if (!this.options.hover || event.pointerType !== 'mouse') return;
        window.clearTimeout(this.timer);
        this.timer = window.setTimeout(() => this.close(), LINGER);
    }

    /** An action was chosen: what it opened keeps the focus, else the button has it back. */
    picked(event: MouseEvent): void {
        const action = (event.target as HTMLElement).closest<HTMLElement>('[role="menuitem"]');
        if (!action || !action.matches(ACTIONS)) return;
        this.close();
        this.host.next(() => {
            const has = document.activeElement;
            if (event.detail === 0 && (!has || has === document.body || has === action)) this.host.trigger()?.focus();
        });
    }

    key(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        const open = this.host.isOpen();

        if (event.key === 'Escape') {
            if (!open) return;
            // What the button is in (a modal, a window) stays.
            event.preventDefault();
            event.stopPropagation();
            this.close(true);
            return;
        }
        if (event.key === 'Tab') {
            this.close();
            return;
        }

        const actions = this.actions();
        const to = stepTo(event.key, actions.indexOf(document.activeElement as HTMLElement), actions.length, this.options.upright !== false);
        if (to === null || (!open && (event.key === 'Home' || event.key === 'End'))) return;
        event.preventDefault();
        if (open) actions[to].focus();
        else this.show(to === 0 ? 'first' : 'last');
    }
}

export interface BackToTopOptions {
    /** How far the page has gone, in pixels, before the button comes. */
    after?: number;
    /** What scrolls, by a CSS selector: by default what is around the button, or the page. */
    target?: string | null;
}

export interface BackToTopHost {
    root(): HTMLElement | null;
    /** Whether it is there, and how far down the page is, from 0 to 1. */
    turn(shown: boolean, progress: number): void;
}

export class BackToTop {
    options: BackToTopOptions;
    private readonly host: BackToTopHost;

    constructor(host: BackToTopHost, options: BackToTopOptions = {}) {
        this.host = host;
        this.options = options;
    }

    start(): void {
        // On the way down: what scrolls may be any box of the page, and may change.
        document.addEventListener('scroll', this.read, { capture: true, passive: true });
        this.read();
    }

    stop(): void {
        document.removeEventListener('scroll', this.read, { capture: true });
    }

    read = (): void => {
        const box = this.scroller();
        const room = box.scrollHeight - box.clientHeight;
        this.host.turn(box.scrollTop > (this.options.after ?? 400), room > 0 ? Math.min(1, Math.max(0, box.scrollTop / room)) : 0);
    };

    private scroller(): Element {
        const { target } = this.options;
        const root = this.host.root();

        return (target ? document.querySelector(target) : null) ?? (root ? scrollerOf(root) : (document.scrollingElement ?? document.documentElement));
    }

    top(event: MouseEvent): void {
        const box = this.scroller();
        box.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        if (event.detail !== 0) return;

        // By the keyboard: the button is about to go, and Tab must start again from the top.
        const start = (box === document.scrollingElement ? document.body : box) as HTMLElement;
        if (start.hasAttribute('tabindex')) {
            start.focus({ preventScroll: true });
            return;
        }
        start.setAttribute('tabindex', '-1');
        start.addEventListener('blur', () => start.removeAttribute('tabindex'), { once: true });
        start.focus({ preventScroll: true });
    }
}
