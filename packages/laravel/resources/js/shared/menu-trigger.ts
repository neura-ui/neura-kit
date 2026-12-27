import { TRAP_DELAY, afterShown, inModal } from './dialogs';

/**
 * What opens a menu, with the keyboard. A dropdown is given a button, a link, or a plain word or
 * drawing, in an element of its own. The control given is what Tab stops at and what a screen
 * reader hears of the menu from; the element around it only when it holds none. With both, Tab
 * stopped twice for one menu.
 */

const CONTROLS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]';
const FIELDS = 'input, select, textarea, [contenteditable]:not([contenteditable="false"])';

export interface MenuState {
    open: boolean;
    disabled: boolean;
    /** The panel's id. */
    panel?: string | null;
}

/** Those of `elements` that are shown: a button can be written twice, for a phone and for a desktop. */
const shown = (elements: HTMLElement[]) => elements.filter((el) => el.getClientRects().length > 0);

/** Read from the attribute: an element Tab stops at, even greyed. */
const stops = (el: Element) => Number(el.getAttribute('tabindex') ?? 0) >= 0;

/** The controls in `around` that Tab stops at. */
export function menuControls(around: Element): HTMLElement[] {
    return [...around.querySelectorAll<HTMLElement>(CONTROLS)].filter(stops);
}

/** What takes the focus once the menu is shut: the control in `around`, else itself. */
export function menuTrigger(around: HTMLElement): HTMLElement {
    const controls = menuControls(around);

    return shown(controls)[0] ?? controls[0] ?? around;
}

/** What was written on each element here: anything else on it is the page's own, and stays. */
const given = new WeakMap<Element, Record<string, string>>();

function write(el: Element, attributes: Record<string, string>): void {
    const before = given.get(el) ?? {};
    const after: Record<string, string> = {};
    for (const name of new Set([...Object.keys(before), ...Object.keys(attributes)])) {
        const now = el.getAttribute(name);
        const next = attributes[name];
        // The kit's button says aria-disabled="false" of itself: its menu may well be.
        const kept = now !== null && now !== before[name] && !(name === 'aria-disabled' && now === 'false');
        if (kept) continue;
        if (next === undefined) el.removeAttribute(name);
        else {
            if (now !== next) el.setAttribute(name, next);
            after[name] = next;
        }
    }
    given.set(el, after);
}

/** Says on what opens the menu that it does, and whether it is open. */
function mark(around: HTMLElement, state: MenuState | null, marked: Set<Element>): void {
    const controls = state ? menuControls(around) : [];
    const triggers = !state ? [] : controls.length ? controls : [around];
    for (const el of marked) if (!triggers.includes(el as HTMLElement)) write(el, {});
    marked.clear();
    for (const el of triggers) {
        marked.add(el);
        write(el, {
            ...(el === around ? { role: 'button', tabindex: state!.disabled ? '-1' : '0' } : {}),
            'aria-haspopup': 'menu',
            'aria-expanded': String(state!.open),
            ...(state!.panel ? { 'aria-controls': state!.panel } : {}),
            ...(state!.disabled ? { 'aria-disabled': 'true' } : {}),
        });
    }
}

/**
 * Keeps what opens the menu marked: `update` as the menu opens, shuts or is disabled, and by
 * itself as what is in `around` changes (drawn later, or written anew by Livewire's answer, which
 * holds none of this). `stop` takes it all off.
 */
export function followTrigger(around: HTMLElement, state: () => MenuState): { update(): void; stop(): void } {
    const marked = new Set<Element>();
    const update = () => mark(around, state(), marked);
    const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(update);
    observer?.observe(around, { childList: true, subtree: true, attributes: true, attributeFilter: ['role', 'tabindex', 'href', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'aria-disabled'] });
    update();

    return {
        update,
        stop() {
            observer?.disconnect();
            mark(around, null, marked);
        },
    };
}

/** A key event: the DOM's, or React's. */
export interface Key {
    key: string;
    target: EventTarget | null;
    preventDefault(): void;
    stopPropagation(): void;
}

/**
 * An arrow on what opens the menu: `open` it, then its first item (down) or its last (up) takes
 * the focus. In a field the arrows are the field's. Returns whether the key was one of these.
 */
export function enterMenu(event: Key, around: HTMLElement, panel: () => HTMLElement | null | undefined, open: () => void): boolean {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return false;
    if (event.target instanceof Element && event.target.matches(FIELDS)) return false;
    event.preventDefault();
    event.stopPropagation();
    open();
    const enter = () => {
        const el = panel();
        const items = el ? [...el.querySelectorAll<HTMLElement>(CONTROLS)].filter((item) => stops(item) && !(item as HTMLButtonElement).disabled) : [];
        const seen = shown(items);
        (seen.length ? seen : items).at(event.key === 'ArrowDown' ? 0 : -1)?.focus();
    };
    // A menu drawn in the body holds the focus itself when what opened it is in a modal: once it does.
    afterShown(() => (inModal(around) && !around.parentElement?.contains(panel() ?? null) ? setTimeout(enter, TRAP_DELAY) : enter()));

    return true;
}

/**
 * Enter and Space on an item: a click, as a button's. A button has its own, and a link has its
 * own with Enter. An item that holds a control, a box to tick, passes it on.
 */
export function pressItem(event: Key): void {
    const item = event.target;
    if ((event.key !== 'Enter' && event.key !== ' ') || !(item instanceof HTMLElement)) return;
    if (item.dataset.slot !== 'dropdown-item' || item.hasAttribute('disabled')) return;
    if (item.matches('button') || (item.matches('a') && event.key === 'Enter')) return;
    event.preventDefault();
    (item.querySelector<HTMLElement>('input, button, a[href]') ?? item).click();
}
