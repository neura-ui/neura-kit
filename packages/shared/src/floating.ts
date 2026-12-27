import { componentDefault, hoverCardSize, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { focusVisible, tooltipWarmth } from './tooltip';
import { POPUP_SIZES } from './classes';
import { cx, own, phpInt, phpOn, phpTruthy } from './utils';

/**
 * The floating panels for the component packages: <neura::hover-card>, <neura::popup> and
 * <neura::popover>, their props as the views read them, and what their Alpine code does
 * (packages/laravel/resources/js/features/overlays/hover.ts, the popover's x-data).
 */

export interface HoverCardOptions {
    position?: string | null;
    offset?: number | string | null;
    delay?: number | string | null;
    closeDelay?: number | string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
    disabled?: unknown;
}

export function hoverCardModel(props: HoverCardOptions, config: NeuraKitStyleConfig = {}) {
    const read = (name: string) => componentDefault('hover-card', name, config) as unknown;
    // `$position ?? config ?: 'bottom-start'`: ?? binds first in PHP.
    const given = props.position ?? read('position');
    let position = String(phpTruthy(given) ? given : 'bottom-start');
    if (!/^(top|bottom|left|right)(-(start|end))?$/.test(position)) position = 'bottom-start';
    const [side, align = 'center'] = position.split('-', 2);
    const sizes = hoverCardSize((props.size ?? read('size')) as string | null, config);

    return {
        position,
        side,
        align,
        offset: phpInt(props.offset ?? 8),
        delay: Math.max(0, phpInt(props.delay ?? read('delay') ?? 300)),
        closeDelay: Math.max(0, phpInt(props.closeDelay ?? read('closeDelay') ?? 150)),
        disabled: phpOn(props.disabled),
        cardClass: cx(
            'nk-menu-motion nk-hover-card absolute z-[9999] flex flex-col',
            sizes.width,
            sizes.padding,
            sizes.gap,
            roundedClass((props.rounded ?? read('rounded')) as string | null, config),
            shadowClass((props.shadow ?? read('shadow')) as string | null, config),
        ),
    };
}

/**
 * neuraHoverCard's timing: it waits `delay` before opening, on a hover or a keyboard focus,
 * and stays open while the pointer is on the trigger or the card, with `closeDelay` to cross
 * the gap between them. A touch does nothing; Escape on the card closes it and gives the focus
 * back to the trigger's link or button. That focus does not open it again (Blade's does: its
 * card cannot be closed with Escape when the trigger is a link).
 */
export function hoverCardController(
    model: { delay: number; closeDelay: number; disabled: boolean },
    host: { isOpen: () => boolean; set: (open: boolean) => void; root: () => HTMLElement | null; card: () => HTMLElement | null; trigger: () => HTMLElement | null },
) {
    let openTimer: ReturnType<typeof setTimeout> | undefined;
    let closeTimer: ReturnType<typeof setTimeout> | undefined;
    let returning = false;
    const clear = () => {
        clearTimeout(openTimer);
        clearTimeout(closeTimer);
    };
    const within = (node: Node | null) => !!node && (!!host.root()?.contains(node) || !!host.card()?.contains(node));

    return {
        enter(event?: { pointerType?: string }) {
            if (model.disabled || event?.pointerType === 'touch') return;
            clearTimeout(closeTimer);
            if (host.isOpen()) return;
            clearTimeout(openTimer);
            openTimer = setTimeout(() => host.set(true), model.delay);
        },
        leave(event?: { pointerType?: string }) {
            if (event?.pointerType === 'touch') return;
            clearTimeout(openTimer);
            closeTimer = setTimeout(() => {
                if (host.card()?.contains(document.activeElement)) return;
                host.set(false);
            }, model.closeDelay);
        },
        focus(event: { target: EventTarget | null }) {
            if (returning || model.disabled || !focusVisible(event)) return;
            clear();
            openTimer = setTimeout(() => host.set(true), model.delay);
        },
        keep: clear,
        blur(event: { relatedTarget: EventTarget | null }) {
            if (within(event.relatedTarget as Node | null)) return;
            clear();
            host.set(false);
        },
        hide(refocus = false) {
            clear();
            host.set(false);
            const back = refocus ? host.trigger()?.querySelector<HTMLElement>('a, button, [tabindex]') : null;
            if (!back) return;
            returning = true;
            try {
                back.focus();
            } finally {
                returning = false;
            }
        },
        destroy: clear,
    };
}

export interface PopupOptions {
    variant?: string | null;
    size?: string | null;
    align?: string | null;
    side?: string | null;
}

/** <neura::popup>: the panel's classes, its side and its alignment. Every variant looks the same; a tooltip is also nk-tooltip. */
export function popupModel(props: PopupOptions, config: NeuraKitStyleConfig = {}) {
    const read = (name: string) => componentDefault('popup', name, config) as string | null;
    const variant = props.variant ?? 'default';
    const align = props.align ?? 'left';
    const side = props.side ?? 'bottom';
    const sizes = own(POPUP_SIZES, props.size ?? 'md', POPUP_SIZES.md);
    const tooltip = variant === 'tooltip';

    return {
        tooltip,
        side: ['top', 'bottom', 'left', 'right'].includes(side) ? side : 'bottom',
        align: align === 'right' || align === 'end' ? 'end' : align === 'center' ? 'center' : 'start',
        className: cx(
            'nk-menu-motion absolute z-50',
            tooltip && 'nk-tooltip',
            align === 'right' ? 'right-0' : 'left-0',
            sizes.padding,
            sizes.minWidth,
            sizes.maxHeight,
            'overflow-y-auto overscroll-contain',
            'bg-surface-raised backdrop-blur-xl',
            roundedClass(read('rounded'), config),
            'border border-edge',
            shadowClass(read('shadow'), config),
            sizes.text,
            'text-neutral-950 dark:text-neutral-50',
            'ring-1 ring-black/[0.03] dark:ring-white/[0.04]',
            'scrollbar-thin scrollbar-thumb-neutral-200 dark:scrollbar-thumb-neutral-700',
            'scrollbar-track-transparent',
        ),
    };
}

/** <neura::popover.overlay>: where its popup goes; a tooltip sits on top, 8px away, anything else below, 3px away. */
export function overlayModel(props: { position?: string | null; offset?: number | string | null; variant?: string | null }) {
    const tooltip = props.variant === 'tooltip';
    const position = String(props.position ?? (tooltip ? 'top' : 'bottom'));
    const [side, align = 'center'] = [position.split('-')[0], position.includes('-') ? position.slice(position.indexOf('-') + 1) : undefined];

    return { position, side, align, offset: Number(props.offset ?? (tooltip ? 8 : 3)) };
}

/**
 * The popover's x-data: a click toggles it; with `onHover`, the pointer opens it after 75ms and
 * leaving closes it after 150ms; as a tooltip it waits the tooltip delay (at once within the
 * skip window), opens on focus and closes on leaving. `set(open, instant)` draws the state.
 */
export function popoverController(tooltip: boolean, host: { isOpen: () => boolean; set: (open: boolean, instant?: boolean) => void }) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => clearTimeout(timer);
    const warm = () => !!tooltipWarmth()?.warm;

    return {
        toggle: () => host.set(!host.isOpen()),
        show() {
            clear();
            host.set(true);
        },
        hide() {
            clear();
            host.set(false);
        },
        hoverShow() {
            clear();
            if (!tooltip) {
                timer = setTimeout(() => host.set(true), 75);
                return;
            }
            timer = setTimeout(() => host.set(true, warm()), warm() ? 0 : 250);
        },
        hoverHide() {
            clear();
            if (tooltip) {
                host.set(false);
                return;
            }
            timer = setTimeout(() => host.set(false), 150);
        },
        focusShow() {
            if (!tooltip) return;
            clear();
            host.set(true, warm());
        },
        destroy: clear,
    };
}

/**
 * The popover's two x-on:click.away, on the popover and on its panel, as Alpine runs them: a
 * click outside an element that has a size closes it. Alpine shows the panel a frame after
 * `open` turns true, so the click that opens it does not count as outside an open panel:
 * whether the panel was shown is read before the click reaches anything.
 */
export function clickAway(root: () => HTMLElement | null, panel: () => HTMLElement | null, hide: () => void): () => void {
    const seen = (el: HTMLElement | null) => !!el && el.style.display !== 'none' && !(el.offsetWidth < 1 && el.offsetHeight < 1);
    let shown = false;
    const before = () => {
        shown = seen(panel());
    };
    const after = (event: MouseEvent) => {
        const target = event.target as Node | null;
        if (!target || !target.isConnected) return;
        const box = root();
        const card = panel();
        const outRoot = !!box && !box.contains(target) && seen(box);
        const outPanel = !!card && shown && !card.contains(target);
        if (outRoot || outPanel) hide();
    };
    document.addEventListener('click', before, true);
    document.addEventListener('click', after);

    return () => {
        document.removeEventListener('click', before, true);
        document.removeEventListener('click', after);
    };
}

/**
 * neuraHoverCard's listeners, on the trigger and on the card in the body. They go on the
 * elements themselves, as Alpine's do: the card is not inside the trigger on the page, and
 * moving between them is a leave and an enter.
 */
export function hoverCardListeners(root: HTMLElement, card: HTMLElement, control: ReturnType<typeof hoverCardController>): () => void {
    const offs: Array<() => void> = [];
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (event: HTMLElementEventMap[K]) => void) => {
        el.addEventListener(type, fn);
        offs.push(() => el.removeEventListener(type, fn));
    };
    on(root, 'pointerenter', (event) => control.enter(event));
    on(root, 'pointerleave', (event) => control.leave(event));
    on(root, 'focusin', (event) => control.focus(event));
    on(root, 'focusout', (event) => control.blur(event));
    on(root, 'keydown', (event) => {
        if (event.key === 'Escape') control.hide();
    });
    on(card, 'pointerenter', (event) => control.enter(event));
    on(card, 'pointerleave', (event) => control.leave(event));
    on(card, 'focusin', () => control.keep());
    on(card, 'focusout', (event) => control.blur(event));
    on(card, 'keydown', (event) => {
        if (event.key === 'Escape') control.hide(true);
    });

    return () => offs.forEach((off) => off());
}

const TABBABLE = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])';

/**
 * x-trap, as the popup's `autofocus` uses it: the first tabbable element inside takes the
 * focus, Tab and Shift+Tab go round inside, and on release the focus goes back where it was.
 */
export function trapFocus(el: HTMLElement): () => void {
    const before = document.activeElement as HTMLElement | null;
    const tabbable = () => Array.from(el.querySelectorAll<HTMLElement>(TABBABLE)).filter((node) => !node.hasAttribute('disabled') && node.getAttribute('aria-hidden') !== 'true');
    (tabbable()[0] ?? el).focus();
    const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Tab') return;
        const list = tabbable();
        if (!list.length) return event.preventDefault();
        const at = list.indexOf(document.activeElement as HTMLElement);
        const next = event.shiftKey ? (at <= 0 ? list.length - 1 : at - 1) : at === list.length - 1 ? 0 : at + 1;
        event.preventDefault();
        list[next].focus();
    };
    el.addEventListener('keydown', onKey);

    return () => {
        el.removeEventListener('keydown', onKey);
        before?.focus?.();
    };
}
