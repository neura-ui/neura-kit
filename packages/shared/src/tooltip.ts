import { componentDefault, radiusValue, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpInt, phpOn } from './utils';

/**
 * <neura::tooltip> for the component packages: the props as the view reads them, and what
 * its Alpine factory (packages/laravel/resources/js/features/overlays/hover.ts) does on the page.
 */

export interface TooltipOptions {
    kbd?: string | string[] | null;
    position?: string | null;
    offset?: number | string | null;
    variant?: string | null;
    arrow?: boolean | string | number | null;
    delay?: number | string | null;
    rounded?: string | null;
    overflow?: unknown;
    disabled?: unknown;
}

export function tooltipModel(props: TooltipOptions, config: NeuraKitStyleConfig = {}) {
    const read = (name: string) => componentDefault('tooltip', name, config) as unknown;
    const chosen = props.variant ?? (read('variant') as string | null);
    const variant = chosen === 'dark' || chosen === 'light' ? chosen : 'dark';
    let position = String(props.position ?? ((read('position') as string) || 'top'));
    if (!/^(top|bottom|left|right)(-(start|end))?$/.test(position)) position = 'top';
    const [side, align = 'center'] = position.split('-', 2);
    const arrow = props.arrow ?? read('arrow');
    const keys = Array.isArray(props.kbd)
        ? props.kbd.map(String).filter((key) => key.length > 0)
        : typeof props.kbd === 'string' && props.kbd.trim() !== '' ? props.kbd.trim().split(/\s+/) : [];

    return {
        variant,
        position,
        side,
        align,
        offset: phpInt(props.offset ?? 8),
        arrow: arrow === true || arrow === 'true' || arrow === 1 || arrow === '1',
        delay: Math.max(0, phpInt(props.delay ?? read('delay') ?? 250)),
        radius: radiusValue((props.rounded ?? read('rounded')) as string | null, config),
        keys,
        overflow: phpOn(props.overflow),
        disabled: phpOn(props.disabled),
    };
}

/** The kit's skip window (packages/laravel/resources/js/features/system/tooltip.ts), shared with Blade's tooltips on the same page. */
export interface Warmth {
    warm: boolean;
    count: number;
    timer: number;
    opened(): void;
    closed(): void;
}

const SKIP_WINDOW = 300;

export function tooltipWarmth(): Warmth | undefined {
    if (typeof window === 'undefined') return undefined;
    const page = window as unknown as { NeuraKitTooltipWarm?: Warmth };
    page.NeuraKitTooltipWarm ??= {
        warm: false,
        count: 0,
        timer: 0,
        opened() {
            this.count += 1;
            window.clearTimeout(this.timer);
            this.warm = true;
        },
        closed() {
            this.count = Math.max(0, this.count - 1);
            if (this.count) return;
            window.clearTimeout(this.timer);
            this.timer = window.setTimeout(() => {
                this.warm = false;
            }, SKIP_WINDOW);
        },
    };

    return page.NeuraKitTooltipWarm;
}

/** The side a panel landed on, from where it sits next to its trigger. */
export function landedSide(panel: HTMLElement, trigger: HTMLElement): string | null {
    const p = panel.getBoundingClientRect();
    const t = trigger.getBoundingClientRect();
    if (!p.width || !t.width) return null;
    if (p.bottom <= t.top + 1) return 'top';
    if (p.top >= t.bottom - 1) return 'bottom';
    if (p.right <= t.left + 1) return 'left';
    if (p.left >= t.right - 1) return 'right';
    return null;
}

/**
 * Keeps `side` true to where the anchor put the panel, as the view's factory does. It weighs
 * each landing against the side it last asked for, not the DOM's: a framework writes
 * data-side on its next render, so a move back before then would be lost. `from` is the
 * side the framework is about to draw (the new `position`'s), when it is not drawn yet.
 */
export function followSide(panel: HTMLElement, trigger: () => HTMLElement | null, set: (side: string) => void, from: string | undefined = panel.dataset.side): MutationObserver {
    let asked = from;
    const observer = new MutationObserver(() => {
        const anchor = trigger();
        if (!anchor || panel.style.display === 'none') return;
        const side = landedSide(panel, anchor);
        if (!side || side === asked) return;
        asked = side;
        set(side);
    });
    observer.observe(panel, { attributes: true, attributeFilter: ['style'] });
    return observer;
}

/** Whether some text in the trigger is cut short by its box. */
export function isCut(trigger: HTMLElement): boolean {
    return [trigger, ...Array.from(trigger.querySelectorAll<HTMLElement>('*'))].some((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1);
}

export function focusVisible(event: { target: EventTarget | null }): boolean {
    const target = event.target as Element | null;
    try {
        return !!target?.matches(':focus-visible');
    } catch {
        return true;
    }
}

/**
 * The tooltip's timing: a hover opens it after the delay (at once within the skip window), a
 * visible focus at once; leaving, a press or Escape closes it. `set` draws the state.
 */
export function tooltipController(
    model: { delay: number; disabled: boolean; overflow: boolean },
    host: { root: () => HTMLElement | null; hasTip: () => boolean; set: (open: boolean, instant?: boolean) => void },
) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => clearTimeout(timer);
    const wanted = () => {
        const root = host.root();
        if (model.disabled || !host.hasTip() || !root) return false;
        return !model.overflow || isCut(root);
    };

    return {
        enter(event?: { pointerType?: string }) {
            if (event?.pointerType === 'touch' || !wanted()) return;
            clear();
            const warm = !!tooltipWarmth()?.warm;
            timer = setTimeout(() => host.set(true, !!tooltipWarmth()?.warm), warm ? 0 : model.delay);
        },
        focus(event: { target: EventTarget | null }) {
            if (!focusVisible(event) || !wanted()) return;
            clear();
            host.set(true, !!tooltipWarmth()?.warm);
        },
        leave() {
            clear();
            host.set(false);
        },
        destroy: clear,
    };
}
