import { componentDefault, radiusValue, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { enterMenu, menuTrigger, type Key } from '../../laravel/resources/js/shared/menu-trigger';
import { cx } from './utils';

/**
 * The menus for the component packages: <neura::dropdown> (with its item, group, separator
 * and submenu) and <neura::context-menu> (with its item, group and separator), their classes
 * as the views write them.
 */

/** <neura::button.abstract>: the element an item renders as. */
export function abstractTag(as: string | null | undefined, href: string | null | undefined): 'form' | 'div' | 'a' | 'button' {
    if (as === 'form') return 'form';
    if (as === 'div' && !href) return 'div';
    if (as === 'a' || href) return 'a';

    return 'button';
}

const panelClasses = (z: string, config: NeuraKitStyleConfig, component = 'dropdown') => {
    const read = (name: string) => componentDefault(component, name, config) as string | null;

    return cx(
        'nk-menu-motion',
        'isolate',
        z,
        'grid',
        '[:where(&)]:max-w-96',
        '[:where(&)]:min-w-44',
        'text-start',
        'bg-surface-raised',
        'border border-black/[0.06] dark:border-white/[0.08]',
        'ring-1 ring-black/[0.02] dark:ring-white/[0.03]',
        shadowClass(read('shadow'), config),
        roundedClass(read('rounded'), config),
        'p-(--dropdown-padding)',
        '[--dropdown-padding:--spacing(1)]',
    );
};

const SIDES = ['top', 'bottom', 'left', 'right'];
const ALIGNS = ['start', 'end', 'center'];
/** The view's data-side and data-align: array_pad(explode('-', $position, 2), 2, 'center'), each checked. */
const sideOf = (position: string, side: string, align: string) => {
    const at = position.indexOf('-');
    const first = at < 0 ? position : position.slice(0, at);
    const second = at < 0 ? 'center' : position.slice(at + 1);

    return { side: SIDES.includes(first) ? first : side, align: ALIGNS.includes(second) ? second : align };
};

/** The dropdown's panel and where it goes. A disabled dropdown never opens. */
export function dropdownModel(props: { position?: string | null }, config: NeuraKitStyleConfig = {}) {
    const position = String(props.position ?? 'bottom-center');

    return {
        position,
        ...sideOf(position, 'bottom', 'center'),
        radius: radiusValue(componentDefault('dropdown', 'rounded', config) as string | null, config),
        panelClass: panelClasses('z-50', config),
    };
}

/** A submenu's panel, beside its trigger (right-start). */
export function submenuModel(props: { position?: string | null; disabled?: boolean }, config: NeuraKitStyleConfig = {}) {
    const position = String(props.position ?? 'right-start');

    return {
        position,
        ...sideOf(position, 'right', 'start'),
        radius: radiusValue(componentDefault('dropdown', 'rounded', config) as string | null, config),
        panelClass: panelClasses('z-[60]', config),
        triggerClass:
            'flex items-center justify-between gap-2 w-full px-2.5 py-1.5 text-ui leading-snug transition-colors duration-fast ease-standard text-start text-fg rounded-md cursor-pointer ' +
            (props.disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-hover focus:bg-hover'),
    };
}

/**
 * A dropdown item's classes; `danger` reddens it on hover and focus. Blade knows only soft and
 * danger, and fails on any other variant: here that is soft. In a form (`tag`), the button takes
 * the focus.
 */
export function dropdownItemModel(props: { variant?: string | null; disabled?: boolean }, tag?: string) {
    const danger = props.variant === 'danger';

    return {
        className: cx(
            'group flex items-center gap-2',
            'w-full px-2.5 py-1.5 text-ui leading-snug transition-colors duration-fast ease-standard text-start',
            'text-fg',
            'rounded-[max(0px,calc(var(--dropdown-radius,var(--radius-lg))_-_var(--dropdown-padding,0px)))]',
            props.disabled && 'opacity-40 cursor-not-allowed text-fg-disabled',
            !props.disabled &&
                (danger
                    ? 'hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 dark:hover:text-red-400 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-500/10 dark:focus:text-red-400'
                    : 'hover:bg-hover focus:bg-hover') + ' cursor-pointer',
            tag === 'form' &&
                !props.disabled &&
                (danger ? 'focus-within:text-red-600 focus-within:bg-red-50 dark:focus-within:bg-red-500/10 dark:focus-within:text-red-400' : 'focus-within:bg-hover'),
        ),
        iconClass: cx('inline-flex shrink-0 mr-2 text-fg-muted', danger && 'group-hover:text-red-500 dark:group-hover:text-red-400'),
    };
}

export const DROPDOWN_GROUP = 'pt-1 contents';
export const DROPDOWN_GROUP_LABEL = 'text-xs text-start col-span-full px-[calc(--spacing(1.5)_+_var(--dropdown-padding))] font-medium text-neutral-500 dark:text-neutral-400 tracking-wide';
export const DROPDOWN_SEPARATOR = 'my-1 -mx-(--dropdown-padding) h-px grid-cols-subgrid col-span-full bg-black/[0.05] dark:bg-white/[0.06]';

/** The context menu's panel: fixed where the pointer was, with the context menu's own corners and shadow. */
export function contextMenuClass(config: NeuraKitStyleConfig = {}): string {
    const read = (name: string) => componentDefault('context-menu', name, config) as string | null;

    return cx(
        'nk-menu-motion fixed z-[9999] min-w-[180px] bg-surface-raised backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.08] ring-1 ring-black/[0.02] dark:ring-white/[0.03] p-1 overflow-hidden',
        roundedClass(read('rounded'), config),
        shadowClass(read('shadow'), config),
    );
}

/** A context-menu item: default, danger or primary; a disabled one is greyed and does nothing. */
export function contextMenuItemClass(props: { variant?: string | null; disabled?: boolean }): string {
    const variant = props.disabled
        ? 'text-fg-disabled cursor-not-allowed opacity-40'
        : props.variant === 'danger'
          ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10'
          : props.variant === 'primary'
            ? 'text-primary hover:bg-primary/10'
            : 'text-fg hover:bg-hover';

    return `nk-menu-item w-full flex items-center gap-2 px-2.5 py-1.5 text-ui leading-snug text-left rounded-md cursor-pointer select-none ${variant}`;
}

export const CONTEXT_GROUP = 'px-3 py-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider';
export const CONTEXT_SEPARATOR = 'h-px bg-black/[0.05] dark:bg-white/[0.06] my-1 -mx-1';

/* ------------------------------------------------------------------ behaviour */

/**
 * What Alpine's $focus walks in a container: tabbable's focusable() with displayCheck "none",
 * the list @alpinejs/focus builds. A hidden submenu's items count, as there.
 */
const CANDIDATES = [
    'input',
    'select',
    'textarea',
    'a[href]',
    'button',
    '[tabindex]:not(slot)',
    'audio[controls]',
    'video[controls]',
    '[contenteditable]:not([contenteditable="false"])',
    'details>summary:first-of-type',
    'details',
].join(',');

function disabledByFieldset(el: Element): boolean {
    if (!/^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(el.tagName)) return false;
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        if (parent.tagName !== 'FIELDSET' || !(parent as HTMLFieldSetElement).disabled) continue;
        const legend = [...parent.children].find((child) => child.tagName === 'LEGEND');
        return legend ? parent.matches('fieldset[disabled] *') || !legend.contains(el) : true;
    }
    return false;
}

export function focusables(container: Element): HTMLElement[] {
    return [...container.querySelectorAll<HTMLElement>(CANDIDATES)].filter((el) => {
        if (el.closest('[inert]')) return false;
        if ((el as HTMLButtonElement).disabled) return false;
        if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden') return false;
        if (getComputedStyle(el).visibility === 'hidden') return false;
        const underDetails = el.matches('details>summary:first-of-type') ? el.parentElement! : el;
        if (underDetails.matches('details:not([open]) *')) return false;
        if (el.tagName === 'DETAILS' && [...el.children].some((child) => child.tagName === 'SUMMARY')) return false;
        return !disabledByFieldset(el);
    });
}

/** $focus.focus(): on the next turn, giving the element a tabindex when it has none. */
export function focusLater(el: HTMLElement | null | undefined): void {
    if (!el) return;
    setTimeout(() => {
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
        el.focus();
    });
}

const MOVES: Record<string, 'next' | 'prev' | 'first' | 'last'> = { ArrowDown: 'next', ArrowUp: 'prev', Home: 'first', End: 'last' };

/**
 * The menus' arrows, Home and End (x-on:keydown.down.prevent.stop="$focus.next()" and the
 * rest): the focus moves through `container`'s focusables, without wrapping. Returns whether
 * the key was one of them (the event is then stopped, as .prevent.stop does).
 */
/** A key event: the DOM's, or React's (whose stopPropagation stops React's bubbling). */
export interface KeyLike {
    key: string;
    preventDefault(): void;
    stopPropagation(): void;
}

export function menuKeys(event: KeyLike, container: Element | null): boolean {
    const move = MOVES[event.key];
    if (!move || !container) return false;
    event.preventDefault();
    event.stopPropagation();
    const list = focusables(container);
    if (move === 'first') return focusLater(list[0]), true;
    if (move === 'last') return focusLater(list[list.length - 1]), true;
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (at === -1) return true;
    focusLater(list[move === 'next' ? at + 1 : at - 1]);

    return true;
}

export interface DropdownHost {
    isOpen(): boolean;
    set(open: boolean): void;
    disabled(): boolean;
    button(): HTMLElement | null;
    panel(): HTMLElement | null;
}

/**
 * The dropdown's x-data: toggle on the button, close with Escape or a click outside (the focus
 * back on the button: the control it was given, else the element around it), the arrows into the
 * menu, and close when the focus goes to something else on the page, where it stays.
 */
export function dropdownController(host: DropdownHost) {
    const close = (focusAfter?: HTMLElement | null) => {
        if (!host.isOpen()) return;
        host.set(false);
        if (focusAfter) menuTrigger(focusAfter).focus();
    };

    return {
        toggle() {
            if (host.disabled()) return;
            host.set(!host.isOpen());
        },
        close,
        /** The arrows on the button: into the menu. */
        enter(event: Key) {
            const button = host.button();
            if (button && !host.disabled()) enterMenu(event, button, () => host.panel(), () => host.set(true));
        },
        /** x-on:focusin.window. */
        focusIn(event: FocusEvent) {
            if (host.disabled() || !host.isOpen()) return;
            const panel = host.panel();
            const button = host.button();
            if (!panel || !button) return;
            const target = event.target as Node | null;
            if (target && (panel.contains(target) || button.contains(target))) return;
            const last = document.activeElement;
            if (last && !button.contains(last) && !panel.contains(last)) close();
        },
    };
}

/** The window's focusin, for a dropdown: returns the cleanup. */
export function watchFocus(control: { focusIn(event: FocusEvent): void }): () => void {
    const listener = (event: FocusEvent) => control.focusIn(event);
    window.addEventListener('focusin', listener);

    return () => window.removeEventListener('focusin', listener);
}

/**
 * The submenu's x-data: open 50ms after the pointer comes in, close 100ms after it leaves,
 * kept open while it is on the panel. A disabled submenu never opens.
 */
export function submenuController(host: { set(open: boolean): void; disabled(): boolean }) {
    let opening: ReturnType<typeof setTimeout> | undefined;
    let closing: ReturnType<typeof setTimeout> | undefined;

    return {
        enter() {
            clearTimeout(closing);
            if (host.disabled()) return;
            opening = setTimeout(() => host.set(true), 50);
        },
        leave() {
            clearTimeout(opening);
            closing = setTimeout(() => host.set(false), 100);
        },
        keep() {
            clearTimeout(closing);
        },
        destroy() {
            clearTimeout(opening);
            clearTimeout(closing);
        },
    };
}

/** Runs `fn` once `el` is drawn (x-show done), as Alpine's held $nextTick does; gives up after ~20 frames. */
export function whenShown(el: () => HTMLElement | null, fn: () => void): () => void {
    let frames = 0;
    let handle = 0;
    const check = () => {
        const now = el();
        if (now && now.style.display !== 'none') return fn();
        if (++frames < 20) handle = requestAnimationFrame(check);
    };
    handle = requestAnimationFrame(check);

    return () => cancelAnimationFrame(handle);
}

/* ------------------------------------------------------------------ context menu */

export interface ContextMenuHost {
    isOpen(): boolean;
    close(): void;
    menu(): HTMLElement | null;
    trigger(): HTMLElement | null;
}

/**
 * packages/laravel/resources/js/features/overlays/context-menu.ts: one menu open on the page at a time. A
 * press anywhere but in an open menu or its trigger closes them all, and so does a right
 * click (the new menu then opens). The listeners go on with the first menu.
 */
const menus = new Set<ContextMenuHost>();
let listening = false;

function closeAll(except?: ContextMenuHost): void {
    for (const menu of menus) if (menu !== except && menu.isOpen()) menu.close();
}

function listen(): void {
    if (listening || typeof document === 'undefined') return;
    listening = true;
    document.addEventListener(
        'mousedown',
        (event) => {
            const target = event.target as Node | null;
            if (!target) return;
            for (const menu of menus) {
                if (!menu.isOpen()) continue;
                if (menu.menu()?.contains(target) || menu.trigger()?.contains(target)) return;
            }
            closeAll();
        },
        true,
    );
    document.addEventListener('contextmenu', () => closeAll(), true);
}

/**
 * One context menu: open where the pointer is, closed by a scroll, a resize or a Livewire
 * navigation. `release` takes it off the page with its listeners.
 */
export function contextMenuController(host: ContextMenuHost) {
    listen();
    menus.add(host);
    const closeIfOpen = () => {
        if (host.isOpen()) host.close();
    };
    window.addEventListener('scroll', closeIfOpen, true);
    window.addEventListener('resize', closeIfOpen);
    document.addEventListener('livewire:navigated', closeIfOpen);

    return {
        /** Before this menu opens: the others close. */
        claim() {
            closeAll(host);
        },
        release() {
            window.removeEventListener('scroll', closeIfOpen, true);
            window.removeEventListener('resize', closeIfOpen);
            document.removeEventListener('livewire:navigated', closeIfOpen);
            menus.delete(host);
        },
    };
}

/** The kit's own: where a menu opens for a pointer, out of which it grows, and the menu kept in the window. */
export { keepInWindow, openAtPointer } from '../../laravel/resources/js/features/overlays/pointer-menu';

/** The kit's own: what opens a menu says so and is one Tab stop, and Enter presses an item. */
export { followTrigger, pressItem } from '../../laravel/resources/js/shared/menu-trigger';
