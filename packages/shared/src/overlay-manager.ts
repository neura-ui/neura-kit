import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { isFront, titleId, titleText } from '../../laravel/resources/js/shared/dialogs';
import { holdInert, holdStyle, type Hold } from '../../laravel/resources/js/shared/page-hold';
import { MODAL_WIDTHS } from './classes';
import { alpineTick, xTrap } from './trap';
import { cx, own } from './utils';

/**
 * The modals and sideovers opened from code (<neura::modal-manager>, <neura::sideover-manager>),
 * for the component packages: what their Livewire components hold on the server
 * (packages/laravel/src/Components/Atoms/{ModalManager,SideoverManager}.php) and what their scripts do on the
 * page (packages/laravel/resources/js/features/overlays/{modal,sideover}.ts), in one: the entries, the stack, its
 * direction, the focus, the trap, the scroll, the page pushed aside. The framework draws
 * `entries` and says when it has (`drawn`), when an entry's component is on the page (`ready`)
 * and when a closed one has left (`gone`).
 *
 * The Blade page keeps the stack twice, in the script and on the server, which answers later;
 * here it is held once, and does the same.
 */
export type OverlayKind = 'modal' | 'sideover';

/** How one opening behaves: Blade's modalAttributes and sideoverAttributes, with their defaults. */
export interface OverlayAttributes {
    /** A press outside closes it (true). */
    closeOnClickAway?: boolean;
    /** Escape closes it (true). */
    closeOnEscape?: boolean;
    /** Escape destroys it even with `destroyOnClose: false` (true). */
    closeOnEscapeIsForceful?: boolean;
    /** Closed over another one, its component goes (true); false keeps it, state and all, until the last one closes. */
    destroyOnClose?: boolean;
    /** It has closed. */
    onClose?: () => void;
}

export interface ModalAttributes extends OverlayAttributes {
    /** xs to 7xl or full (xl by default), or any CSS length ("42rem"). */
    maxWidth?: string;
    /** Its own width class; wins over `maxWidth`. */
    maxWidthClass?: string;
}

export interface SideoverAttributes extends OverlayAttributes {
    /** The edge it slides in from: right by default. */
    side?: 'left' | 'right';
    /** xs, sm, md (the default), lg, xl, 2xl or full, or any CSS length ("30rem"). */
    width?: string;
    /** What it does to the page: `push` (the default) slides it aside by as much as it is wide, `over` leaves it where it is, under it. */
    mode?: 'push' | 'over';
    /** Its own width classes; win over `width`. */
    widthClass?: string;
}

export interface CloseOptions {
    /** Destroys it even with `destroyOnClose: false`. */
    force?: boolean;
    /** Closes as many of those below it, too. */
    skipPrevious?: number;
    /** Blade's own option, without effect there either: what is skipped is always destroyed. */
    destroySkipped?: boolean;
}

export interface OverlayEntry<C, A extends OverlayAttributes = OverlayAttributes> {
    /** One opening: what the framework keys its panel by. */
    key: string;
    /** The component and its props: the same ones, the same id. */
    id: string;
    component: C;
    props: Record<string, unknown>;
    attributes: A;
    /** Its component is on the page. */
    ready: boolean;
    /** Closed and leaving the page, through its leave transition. */
    leaving: boolean;
}

/** What the manager's hook gives. */
export interface OverlayApi<C, A extends OverlayAttributes> {
    /** Opens a component, or the name it is registered under, over what is open; returns its id. The same one with the same props comes back to the front. */
    open(component: C | string, props?: Record<string, unknown>, attributes?: A): string;
    /** Closes the one in front and goes back to the one before it. */
    close(options?: CloseOptions): void;
    /** Closes the one in front whatever its `destroyOnClose`. */
    goBack(): void;
}

export interface OpenOverlays {
    /** What is open, from the first to the one in front. */
    ids: string[];
    /** The one in front. */
    active: string | null;
}

/** A panel on the page: its element, and Alpine's $nextTick as its transition holds it (usePresence's `held`). */
export interface OverlayPanel {
    el: HTMLElement;
    held(fn: () => void): boolean;
}

// The scripts' own times. Above --nk-duration-standard (240ms), the leave transitions'.
const TEARDOWN_MS = 260;
const LOADING_MS = 150;
const PUSH_MS = 350;

const FOCUSABLE = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])';

/** By identity, for what is not plain data: spl_object_hash() in generateComponentId(). */
const identities = new WeakMap<object, number>();
let identified = 0;
export const identity = (value: object) => {
    if (!identities.has(value)) identities.set(value, ++identified);
    return `#${identities.get(value)}`;
};

/** The props as text, for the id: plain data by what it holds, in the order given, anything else by identity. */
export function described(value: unknown, above: object[] = []): string {
    if (typeof value === 'function') return identity(value);
    if (typeof value === 'symbol' || typeof value === 'bigint') return `${typeof value} ${String(value)}`;
    if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? 'undefined';
    if (value instanceof Date) return `Date ${value.getTime()}`;
    const plain = Array.isArray(value) || [Object.prototype, null].includes(Object.getPrototypeOf(value));
    // An element (React's $$typeof, Vue's __v_isVNode) is not data either.
    if (!plain || '$$typeof' in value || '__v_isVNode' in value || above.includes(value)) return identity(value);
    const inside = [...above, value];
    if (Array.isArray(value)) return `[${value.map((item) => described(item, inside)).join()}]`;

    return `{${Object.entries(value).map(([name, item]) => `${JSON.stringify(name)}:${described(item, inside)}`).join()}}`;
}

export interface OverlayManagerOptions<C> {
    kind: OverlayKind;
    /** The component a name is registered under. */
    find(name: string): C | undefined;
    /** What the kit's config says of an attribute the caller leaves out. */
    defaults?(): Partial<OverlayAttributes>;
    /** Something changed: draw again. */
    notify(): void;
}

export function createOverlayManager<C, A extends OverlayAttributes>({ kind, find, defaults = () => ({}), notify }: OverlayManagerOptions<C>) {
    type Entry = OverlayEntry<C, A>;
    type Focus = { focus?: () => void } | null;

    const ids = new Map<string, string>();
    const panels = new Map<string, OverlayPanel>();
    const listeners = new Set<() => void>();
    /** The page's traps: the modal manager's one, on its dialog; the sideover's, one a panel. */
    const traps = new Map<string, { el: HTMLElement; trap: ReturnType<typeof xTrap> }>();
    let entries: Entry[] = [];
    let opened = 0;
    let shown = false;
    let content = false;
    let loading = false;
    let direction: 'forward' | 'back' | null = null;
    let active: Entry | null = null;
    /** Those under the active one, and where the focus was in each when it was covered. */
    let stack: Array<{ entry: Entry; focus: Focus }> = [];
    /** Opened, their component not yet on the page. */
    let waiting: Entry[] = [];
    /** The whole manager is closing: what it still draws goes with it. */
    let closing = false;
    let root: HTMLElement | null = null;
    let dialog: HTMLElement | null = null;
    let alive = false;
    let previousFocus: Focus = null;
    /** The same, on its way back: given a frame after the last one closes. */
    let returning: Focus = null;
    /** What waits for the framework to have drawn a given state. */
    let afterDraw: Array<{ version: number; run: () => void }> = [];
    let version = 0;
    let drawing = 0;
    let undoPage = () => {};
    let teardown: ReturnType<typeof setTimeout> | null = null;
    let loadingTimer: ReturnType<typeof setTimeout> | null = null;
    let open: OpenOverlays = { ids: [], active: null };

    const stop = (timer: ReturnType<typeof setTimeout> | null) => {
        if (timer) clearTimeout(timer);
    };
    const changed = () => {
        const now = line().map((entry) => entry.id);
        const front = now.at(-1) ?? null;
        if (now.join() !== open.ids.join() || front !== open.active) {
            open = { ids: now, active: front };
            for (const listener of [...listeners]) listener();
        }
        version += 1;
        notify();
    };
    /** What is open, bottom first (one asked for again is on its way to the front). */
    const line = (): Entry[] => {
        const drawn = [...stack.map((under) => under.entry), ...(active && !closing ? [active] : [])];

        return [...drawn.filter((entry) => !waiting.includes(entry)), ...waiting];
    };

    /** Alpine's $nextTick, once the framework has drawn. */
    const tick = (fn: () => void) => {
        const run = () => {
            if (alive) fn();
        };
        if (!(active && panels.get(active.key)?.held(run))) alpineTick(run);
    };
    /** Once the change being made is on the page. */
    const later = (fn: () => void) => {
        afterDraw.push({ version: version + 1, run: () => tick(fn) });
    };
    const frame = (fn: () => void) => {
        requestAnimationFrame(() => {
            if (alive) fn();
        });
    };

    /* The page under the modals: its scroll and its content held (the script's `show` watcher). */
    const holdPage = () => {
        if (kind !== 'modal') return;
        const main = document.querySelector<HTMLElement>('[data-slot="main"], main, [data-slot="layout"]');
        const holds = [holdStyle(document.body, 'overflow', 'hidden')];
        // A manager drawn inside it stays usable.
        if (main && !main.contains(root)) holds.push(holdInert(main));
        undoPage = () => {
            undoPage = () => {};
            holds.forEach((one) => one.release());
        };
    };

    /* The page pushed aside by the sideover: a margin as wide on its side. */
    const pushed = new Map<'marginLeft' | 'marginRight', Hold>();
    let pushedEl: HTMLElement | null = null;
    let unpushing: ReturnType<typeof setTimeout> | null = null;
    const restoreLayout = () => {
        stop(unpushing);
        unpushing = null;
        pushed.forEach((one) => one.release());
        pushed.clear();
        pushedEl = null;
    };
    const pushLayout = (width: string, side: 'left' | 'right') => {
        const layout = document.querySelector<HTMLElement>('[data-slot="layout"]') ?? document.querySelector<HTMLElement>('[data-slot="main"]') ?? document.querySelector<HTMLElement>('main');
        if (pushedEl && pushedEl !== layout) restoreLayout();
        if (!layout) return;
        stop(unpushing);
        unpushing = null;
        pushedEl = layout;
        pushed.forEach((one) => one.set('0px'));
        const name = side === 'left' ? 'marginLeft' : 'marginRight';
        if (pushed.has(name)) pushed.get(name)!.set(width);
        else pushed.set(name, holdStyle(layout, name, width));
    };
    const unpushLayout = () => {
        if (!pushedEl) return;
        pushed.forEach((one, name) => {
            // Another manager's sideover pushes that side: it stays as wide as that one.
            if (one.others()) {
                one.release();
                pushed.delete(name);
            } else one.set('0px');
        });
        stop(unpushing);
        unpushing = setTimeout(restoreLayout, PUSH_MS);
    };
    const pushFor = (entry: Entry) => {
        if (kind !== 'sideover' || !shown) return;
        later(() => {
            if (!shown || active !== entry) return;
            // One that opens over the page leaves it as the one under it has it.
            for (const one of [entry, ...stack.map((under) => under.entry).reverse()]) {
                const el = panels.get(one.key)?.el;
                if (el?.dataset.sideoverMode === 'over') continue;
                pushLayout(el?.dataset.sideoverPushWidth ?? '24rem', el?.dataset.sideoverSide === 'left' ? 'left' : 'right');
                return;
            }
            unpushLayout();
        });
    };

    // Asked a frame or more ahead: it may have closed by then.
    const focusActive = () => {
        if (active && shown) panels.get(active.key)?.el.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    };

    /** The manager shows (the script's uiOpen). */
    const show = () => {
        stop(teardown);
        stop(loadingTimer);
        if (!shown) {
            shown = true;
            // Opened again before the focus was back: where it was going is where it was.
            previousFocus = returning ?? (document.activeElement as HTMLElement | null);
            returning = null;
            undoPage();
            holdPage();
        }
        loadingTimer = setTimeout(() => {
            if (shown && !content) {
                loading = true;
                changed();
            }
        }, LOADING_MS);
    };

    /** The last one closes, and the manager with it (the script's setShow(false)). */
    const hide = () => {
        stop(loadingTimer);
        shown = false;
        content = false;
        loading = false;
        closing = true;
        stack = [];
        waiting = [];
        // The last sideover slides back out to its edge, whatever the stack did before.
        if (kind === 'sideover') direction = null;
        undoPage();
        unpushLayout();
        const back = previousFocus;
        returning = back;
        previousFocus = null;
        frame(() => {
            if (returning !== back) return;
            returning = null;
            back?.focus?.();
        });
        stop(teardown);
        teardown = setTimeout(() => {
            closing = false;
            active = null;
            direction = null;
            entries = [];
            changed();
        }, TEARDOWN_MS);
    };

    /** An entry comes to the front (the script's activate). */
    const activate = (entry: Entry) => {
        stop(teardown);
        stop(loadingTimer);
        loading = false;
        const over = !closing && active && active !== entry ? active : null;
        if (closing) {
            // Opened while the last ones were still leaving: this one is the first again.
            entries = entries.filter((one) => one === entry || waiting.includes(one));
            closing = false;
            active = null;
        }
        if (over) {
            stack = [...stack.filter((under) => under.entry !== entry), { entry: over, focus: document.activeElement as HTMLElement | null }];
            direction = 'forward';
        } else if (active !== entry) direction = null;
        const moved = active !== entry;
        active = entry;
        if (moved) pushFor(entry);
        // The first sideover shows a frame later than the manager.
        if (kind === 'sideover' && !over) {
            frame(() => {
                content = shown;
                later(() => frame(focusActive));
                changed();
            });
        } else {
            content = true;
            later(() => frame(focusActive));
        }
    };

    /** In the order they were opened, as each one's component is on the page. */
    const settle = () => {
        while (waiting[0]?.ready) {
            const entry = waiting.shift()!;
            activate(entry);
            show();
        }
        changed();
    };

    const api: OverlayApi<C, A> = {
        open(component, props = {}, attributes) {
            const found = typeof component === 'string' ? find(component) : component;
            if (!found) throw new Error(`No ${kind} is registered as "${String(component)}".`);
            const what = `${typeof found === 'object' || typeof found === 'function' ? identity(found as object) : String(found)}${described(props)}`;
            if (!ids.has(what)) ids.set(what, `${kind}-${ids.size + 1}`);
            const id = ids.get(what)!;
            show();
            // As it was first opened, when it still is: its props, its attributes, its state.
            let entry = entries.find((one) => one.id === id && !one.leaving && (!closing || waiting.includes(one)));
            if (!entry) {
                const given = Object.entries(attributes ?? {}).filter(([, value]) => value !== undefined);
                entry = { key: `${id}/${++opened}`, id, component: found, props, attributes: { ...defaults(), ...Object.fromEntries(given) } as A, ready: false, leaving: false };
                entries = [...entries, entry];
            }
            if (!waiting.includes(entry)) waiting = [...waiting, entry];
            settle();

            return id;
        },

        close({ force = false, skipPrevious = 0 } = {}) {
            const all = line();
            if (!all.length) return;
            const going = all.splice(-(1 + Math.max(0, Math.trunc(skipPrevious) || 0)));
            const front = all.at(-1);
            if (!front) {
                hide();
            } else {
                const gone = going.filter((entry) => skipPrevious > 0 || force || entry.attributes.destroyOnClose !== false);
                const was = active;
                waiting = waiting.filter((entry) => !going.includes(entry));
                if (was && going.includes(was)) {
                    const under = stack.find(({ entry }) => entry === front);
                    stack = stack.filter(({ entry }) => entry !== front && all.includes(entry));
                    direction = 'back';
                    active = front;
                    pushFor(front);
                    later(() => {
                        if (under?.focus) frame(() => shown && active === front && under.focus?.focus?.());
                        else focusActive();
                    });
                }
                // The one in front leaves through its transition; those never seen go at once.
                entries = entries.filter((entry) => entry === was || !gone.includes(entry)).map((entry) => (entry === was && gone.includes(entry) ? { ...entry, leaving: true } : entry));
                if (!waiting.length) {
                    stop(loadingTimer);
                    loading = false;
                }
            }
            changed();
            for (const entry of going.reverse()) entry.attributes.onClose?.();
        },

        goBack() {
            api.close({ force: true });
        },
    };

    const syncTraps = () => {
        const on = (key: string) => shown && content && (kind === 'modal' || active?.key === key);
        const want = kind === 'modal' ? (dialog ? [['dialog', dialog] as const] : []) : [...panels].map(([key, panel]) => [key, panel.el] as const);
        for (const [key, held] of traps) {
            if (want.some(([name, el]) => name === key && el === held.el)) continue;
            held.trap.destroy();
            traps.delete(key);
        }
        for (const [key, el] of want) {
            // The manager gives the focus back itself: a trap's own return comes on a timer, to
            // the panel that leaves when it took the focus first, and would race it.
            if (!traps.has(key)) traps.set(key, { el, trap: xTrap(el, { inert: kind === 'modal', noscroll: true, noreturn: true }, tick) });
        }
        // What lets go does so first: the scroll it held is given back before the next one takes it.
        for (const [key, { trap }] of traps) if (!on(key)) trap.set(false);
        for (const [key, { trap }] of traps) if (on(key)) trap.set(true);
    };

    /** A screen reader's name for the one in front, its title's: on the modals' dialog, on the sideover's own panel. */
    const syncNames = () => {
        const front = shown && content && active ? (panels.get(active.key)?.el ?? null) : null;
        const named = kind === 'modal' ? [dialog] : [...panels.values()].map(({ el }) => el);
        for (const el of named) {
            const from = kind === 'modal' || el === front ? front : null;
            for (const [name, value] of [['aria-labelledby', titleId(from)], ['aria-label', titleText(from)]] as const) {
                if (value === (el?.getAttribute(name) ?? null)) continue;
                if (value) el?.setAttribute(name, value);
                else el?.removeAttribute(name);
            }
        }
    };

    const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || !shown || !active || closing) return;
        // A dialog opened over it takes Escape for itself.
        if (!isFront(kind === 'modal' ? dialog : panels.get(active.key)?.el)) return;
        const { closeOnEscape = true, closeOnEscapeIsForceful = true } = active.attributes;
        if (closeOnEscape) api.close({ force: closeOnEscapeIsForceful });
    };
    // Asked from anywhere on the page, as Blade's script takes it.
    const onAsked = (event: Event) => {
        const detail = (event as CustomEvent).detail ?? {};
        api.close({ force: Boolean(detail.force), skipPrevious: Number(detail[kind === 'modal' ? 'skipPreviousModals' : 'skipPreviousSideovers'] ?? 0) });
    };

    return {
        api,
        /** What is open: the same object until it changes. */
        opened: () => open,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        /** What to draw. */
        view() {
            drawing = version;

            return { show: shown, content: shown && content && !loading, backdrop: shown && content, loading, direction, entries };
        },
        isActive: (entry: Entry) => active?.key === entry.key,

        attach(el: HTMLElement | null) {
            alive = true;
            root = el;
            window.addEventListener('keydown', onKey);
            window.addEventListener(`${kind}-close`, onAsked);
            // Opened before the manager was on the page (a child's own mount).
            if (entries.length) notify();
        },
        destroy() {
            alive = false;
            window.removeEventListener('keydown', onKey);
            window.removeEventListener(`${kind}-close`, onAsked);
            stop(teardown);
            stop(loadingTimer);
            afterDraw = [];
            for (const { trap } of traps.values()) trap.destroy();
            traps.clear();
            undoPage();
            restoreLayout();
            (shown ? previousFocus : returning)?.focus?.();
            previousFocus = null;
            returning = null;
            entries = [];
            stack = [];
            waiting = [];
            active = null;
            shown = false;
            content = false;
            loading = false;
            closing = false;
            direction = null;
        },
        /** The modal manager's dialog: what its trap holds. */
        dialog(el: HTMLElement | null) {
            dialog = el;
        },
        /** A panel on the page, or off it (null). */
        panel(key: string, panel: OverlayPanel | null) {
            if (panel) panels.set(key, panel);
            else panels.delete(key);
        },
        /** The framework has drawn. */
        drawn() {
            if (!alive) return;
            syncTraps();
            syncNames();
            const due = afterDraw.filter((wait) => wait.version <= drawing);
            afterDraw = afterDraw.filter((wait) => wait.version > drawing);
            for (const { run } of due) run();
        },
        /** An entry's component is on the page: it may show. */
        ready(key: string) {
            const entry = entries.find((one) => one.key === key);
            if (!entry || entry.ready) return;
            entry.ready = true;
            settle();
        },
        /** An entry's component could not be loaded: it closes, unseen. */
        failed(key: string) {
            const entry = waiting.find((one) => one.key === key);
            if (!entry) return;
            waiting = waiting.filter((one) => one !== entry);
            entries = entries.filter((one) => one !== entry);
            if (!line().length) hide();
            changed();
        },
        /** A closed entry has left. */
        gone(key: string) {
            if (!entries.some((entry) => entry.key === key && entry.leaving)) return;
            entries = entries.filter((entry) => entry.key !== key);
            changed();
        },
        /** A press on what is around the panel. */
        clickAway() {
            if (shown && active && active.attributes.closeOnClickAway !== false) api.close();
        },
        /** What a header's close button does in the panel it is in: nothing once that one is not in front. */
        closeFrom(key: string) {
            if (shown && active?.key === key) api.close();
        },
    };
}

export type OverlayManager<C, A extends OverlayAttributes> = ReturnType<typeof createOverlayManager<C, A>>;

/** The attributes the kit's config sets (`components.modal`, `components.sideover`). */
export const overlayDefaults = (kind: OverlayKind, config: NeuraKitStyleConfig): Partial<OverlayAttributes> => ({
    closeOnClickAway: Boolean(componentDefault(kind, 'close-on-click-away', config)),
    closeOnEscape: Boolean(componentDefault(kind, 'close-on-escape', config)),
});

// packages/laravel/resources/views/neura/modal-manager
export const MODAL_MANAGER_CLASS = 'fixed inset-0 z-[9999] overflow-y-auto';
export const MODAL_MANAGER_BACKDROP_CLASS = 'fixed inset-0 bg-surface-overlay';
export const MODAL_MANAGER_CENTRE_CLASS = 'flex min-h-full items-center justify-center p-4';
export const MODAL_MANAGER_LOADING_CLASS = 'relative flex w-fit justify-center';
export const MODAL_MANAGER_DIALOG_CLASS = 'relative flex w-full justify-center';

/** Its motion (packages/theme, modal.css): the whole, the dialog, and one panel over another. */
export const MODAL_MANAGER_FADE = { enter: 'nk-modal-fade-enter', enterFrom: 'nk-modal-fade-out', enterTo: 'nk-modal-fade-in', leave: 'nk-modal-fade-leave', leaveFrom: 'nk-modal-fade-in', leaveTo: 'nk-modal-fade-out' };
export const MODAL_MANAGER_ZOOM = { enter: 'nk-modal-zoom-enter', enterFrom: 'nk-modal-zoom-out', enterTo: 'nk-modal-zoom-in', leave: 'nk-modal-zoom-leave', leaveFrom: 'nk-modal-zoom-in', leaveTo: 'nk-modal-zoom-out' };
export const MODAL_MANAGER_STEP = { enter: 'nk-modal-step-enter', enterFrom: 'nk-modal-step-enter-from', enterTo: 'nk-modal-step-enter-to', leave: 'nk-modal-step-leave', leaveFrom: 'nk-modal-step-leave-from', leaveTo: 'nk-modal-step-leave-to' };

const modalRound = (config: NeuraKitStyleConfig) => roundedClass(componentDefault('modal', 'rounded', config), config);
const modalShadow = (config: NeuraKitStyleConfig) => shadowClass(componentDefault('modal', 'shadow', config), config);

export const modalManagerLoaderClass = (config: NeuraKitStyleConfig) => cx('bg-surface-raised text-fg-secondary backdrop-blur-xl p-8', modalRound(config), modalShadow(config));

/** A panel's classes and inline width: its own class, else a size name or a CSS length. */
export function modalManagerPanel(config: NeuraKitStyleConfig, { maxWidth, maxWidthClass }: ModalAttributes) {
    const width = maxWidth || String(componentDefault('modal', 'max-width', config));
    const named = own(MODAL_WIDTHS, width);

    return {
        class: cx('w-full', maxWidthClass || named, 'bg-surface-raised backdrop-blur-xl', modalRound(config), modalShadow(config), 'border border-edge'),
        style: maxWidthClass || named ? undefined : { maxWidth: width },
    };
}

// packages/laravel/resources/views/neura/sideover-manager
export const SIDEOVER_MANAGER_CLASS = 'fixed inset-0 z-[9998] pointer-events-none';
export const SIDEOVER_MANAGER_BACKDROP_CLASS = 'pointer-events-auto absolute inset-0 bg-black/40 sm:bg-black/20 backdrop-blur-[2px] sm:backdrop-blur-none';

/** Its motion (packages/theme, sideover.css): the whole holds while its panel leaves, the backdrop fades, the panel slides. */
export const SIDEOVER_HOLD = { enter: '', enterFrom: '', enterTo: '', leave: 'nk-sideover-hold', leaveFrom: '', leaveTo: '' };
export const SIDEOVER_FADE = {
    enter: 'transition-opacity ease-enter duration-standard',
    enterFrom: 'opacity-0',
    enterTo: 'opacity-100',
    leave: 'transition-opacity ease-standard duration-fast',
    leaveFrom: 'opacity-100',
    leaveTo: 'opacity-0',
};
export const SIDEOVER_SLIDE = { enter: 'nk-sideover-enter', enterFrom: 'nk-sideover-enter-from', enterTo: 'nk-sideover-enter-to', leave: 'nk-sideover-leave', leaveFrom: 'nk-sideover-leave-from', leaveTo: 'nk-sideover-leave-to' };

/** SideoverComponent::WIDTH_CLASSES, and how far the view pushes the page for each. */
export const SIDEOVER_WIDTHS: Record<string, string> = {
    xs: 'w-72 max-w-full',
    sm: 'w-80 max-w-full',
    md: 'w-96 max-w-full',
    lg: 'w-[28rem] max-w-full',
    xl: 'w-[32rem] max-w-full',
    '2xl': 'w-[36rem] max-w-full',
    full: 'w-full max-w-full',
};
export const SIDEOVER_PUSH: Record<string, string> = { xs: '18rem', sm: '20rem', md: '24rem', lg: '28rem', xl: '32rem', '2xl': '36rem', full: '100vw' };

export function sideoverManagerPanel(config: NeuraKitStyleConfig, attributes: SideoverAttributes) {
    const side = (attributes.side ?? componentDefault('sideover', 'side', config)) === 'right' ? 'right' : 'left';
    const width = attributes.width || String(componentDefault('sideover', 'width', config));
    const named = own(SIDEOVER_WIDTHS, width);

    return {
        side,
        mode: (attributes.mode ?? componentDefault('sideover', 'mode', config)) === 'over' ? 'over' : 'push',
        push: own(SIDEOVER_PUSH, width) ?? width,
        class: cx(
            'pointer-events-auto fixed inset-y-0 flex flex-col bg-surface backdrop-blur-xl border-separator',
            side === 'right' ? 'right-0 sm:border-l' : 'left-0 sm:border-r',
            attributes.widthClass || named || 'max-w-full',
            shadowClass(componentDefault('sideover', 'shadow', config), config),
        ),
        style: attributes.widthClass || named ? undefined : { width },
    };
}

// packages/laravel/resources/views/neura/sideover
export const SIDEOVER_HEADER_CLASS = 'shrink-0 flex items-center justify-between gap-4 px-5 h-16 border-b border-separator bg-surface backdrop-blur-xl';
export const sideoverBodyClass = (padding: boolean) => cx('flex-1 overflow-auto', padding && 'px-5 py-5');
export const SIDEOVER_ALIGN: Record<string, string> = { left: 'justify-start', center: 'justify-center', right: 'justify-end', between: 'justify-between' };
export const sideoverFooterClass = (align: string | undefined) =>
    cx('shrink-0 flex items-center gap-3', own(SIDEOVER_ALIGN, align, 'justify-end'), 'px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-separator bg-surface backdrop-blur-xl');
