/**
 * What Alpine gives an x-data object, for the kit's scripts the packages run as they are (the
 * editor's): `live()` makes the object reactive, `this.$refs`, `$el`, `$nextTick`, `$watch` and
 * `$dispatch` answer as Alpine's do, and `bindNode()` runs on an element what its x-show,
 * x-transition, x-on, x-model, x-ref and x-bind:style do. React and Vue draw the elements; a
 * part of the page (a panel) is drawn again when something it read has changed, as an Alpine
 * effect runs again.
 *
 * The object is reactive by its own keys, not in depth: the script writes a new object or list
 * each time, never into one.
 */
export interface AlpineMagics {
    readonly $el: HTMLElement;
    readonly $refs: Record<string, HTMLElement | undefined>;
    $nextTick(callback?: () => void): Promise<void>;
    $watch(key: string, callback: (value: unknown) => void): void;
    $dispatch(name: string, detail?: unknown): void;
}

/** A part of the page: what it read as it was drawn, and how it is drawn again. */
export interface HostPanel {
    subscribe(redraw: () => void): () => void;
    /** Goes up each time the panel has to be drawn again. */
    version(): number;
    draw<T>(draw: () => T): T;
}

export interface AlpineHost {
    live<T extends object>(data: T, el: () => HTMLElement | null): T & AlpineMagics;
    panel(): HostPanel;
    refs: Record<string, HTMLElement | undefined>;
    nextTick(callback?: () => void): Promise<void>;
    /** While a panel is being shown, what waits for $nextTick waits for it. Returns the end of the wait. */
    hold(): () => void;
    /** Mounted again (a strict React, an <Activity>): what waited before is gone. */
    start(): void;
    stop(): void;
}

export function createAlpineHost(dispatch: (name: string, detail: unknown) => void): AlpineHost {
    const refs: Record<string, HTMLElement | undefined> = {};
    const panels = new Set<{ read: Set<string>; redraw: () => void }>();
    let watchers: Array<{ key: string; read: () => unknown; was: unknown; run: (value: unknown) => void }> = [];
    let changed = new Set<string>();
    let reading: Set<string> | null = null;
    let queued = false;
    let running = false;
    // What a stopped host left behind (a timer, a promise) finds another life's number here.
    let life = 0;
    let ticks: Array<() => void> = [];
    let holds = 0;
    let objects = 0;

    const flush = () => {
        queued = false;
        const keys = changed;
        changed = new Set();
        for (const watcher of watchers) {
            if (!keys.has(watcher.key)) continue;
            const value = watcher.read();
            if (Object.is(value, watcher.was)) continue;
            watcher.was = value;
            queueMicrotask(() => running && watcher.run(value));
        }
        for (const panel of [...panels]) {
            for (const key of keys) {
                if (!panel.read.has(key)) continue;
                panel.redraw();
                break;
            }
        }
    };
    const touch = (key: string) => {
        changed.add(key);
        if (queued) return;
        queued = true;
        queueMicrotask(flush);
    };

    const release = () => {
        while (running && ticks.length) ticks.shift()!();
    };
    const nextTick = (callback?: () => void) =>
        new Promise<void>((done) => {
            const born = life;
            // Never called once the host stops: what follows an `await this.$nextTick()` stays there.
            ticks.push(() => {
                callback?.();
                done();
            });
            queueMicrotask(() => setTimeout(() => born === life && !holds && release()));
        });

    return {
        refs,
        nextTick,
        live<T extends object>(data: T, el: () => HTMLElement | null) {
            const id = `${objects++}.`;
            const magics: Record<string, unknown> = {
                $refs: refs,
                $nextTick: nextTick,
                $dispatch: (name: string, detail?: unknown) => running && dispatch(name, detail),
                $watch: (key: string, run: (value: unknown) => void) => {
                    const read = () => (data as Record<string, unknown>)[key];
                    watchers.push({ key: id + key, read, was: read(), run });
                },
            };
            const proxy = new Proxy(data, {
                get(target, key) {
                    if (typeof key !== 'string') return Reflect.get(target, key, proxy);
                    if (key === '$el') return el();
                    if (key in magics) return magics[key];
                    reading?.add(id + key);
                    return Reflect.get(target, key, proxy);
                },
                set(target, key, value) {
                    const was = (target as Record<string | symbol, unknown>)[key];
                    (target as Record<string | symbol, unknown>)[key] = value;
                    if (typeof key === 'string' && !Object.is(was, value)) touch(id + key);
                    return true;
                },
            }) as T & AlpineMagics;

            return proxy;
        },
        panel() {
            let version = 0;
            const listeners = new Set<() => void>();
            const panel = {
                read: new Set<string>(),
                redraw: () => {
                    version += 1;
                    for (const redraw of [...listeners]) redraw();
                },
            };

            return {
                subscribe(redraw) {
                    listeners.add(redraw);
                    panels.add(panel);

                    return () => {
                        listeners.delete(redraw);
                        if (!listeners.size) panels.delete(panel);
                    };
                },
                version: () => version,
                draw(draw) {
                    // Counted from its first drawing: React listens only later, once painted.
                    panels.add(panel);
                    const outer = reading;
                    reading = panel.read = new Set();
                    try {
                        return draw();
                    } finally {
                        reading = outer;
                    }
                },
            };
        },
        hold() {
            const born = life;
            let held = true;
            holds += 1;

            return () => {
                if (!held || born !== life) return;
                held = false;
                holds -= 1;
                if (!holds) release();
            };
        },
        start() {
            running = true;
        },
        stop() {
            running = false;
            life += 1;
            holds = 0;
            ticks = [];
            watchers = [];
        },
    };
}

/* ------------------------------------------------------------------ x-transition */

/** Each part's look: classes (`x-transition:enter="…"`) or styles (`x-transition.opacity`). */
interface Steps<T> {
    during: T;
    start: T;
    end: T;
}
type Undo = () => void;

/** The popup motion the view's menus have (popup.css), which `menu-morph` follows. */
const MENU: Record<'enter' | 'leave', Steps<string>> = {
    enter: { during: 'nk-menu-motion', start: 'nk-menu-from', end: 'nk-menu-to' },
    leave: { during: 'nk-menu-leaving', start: 'nk-menu-to', end: 'nk-menu-out' },
};

const fade = (seconds: string) => ({ 'transform-origin': 'center', 'transition-delay': '0s', 'transition-property': 'opacity, transform', 'transition-duration': seconds, 'transition-timing-function': 'cubic-bezier(0.4, 0.0, 0.2, 1)' });
/** `x-transition.opacity`: 150 ms in, 75 ms out, Alpine's easing. */
const OPACITY: Record<'enter' | 'leave', Steps<Record<string, string>>> = {
    enter: { during: fade('0.15s'), start: { opacity: '0', transform: 'scale(1)' }, end: { opacity: '1', transform: 'scale(1)' } },
    leave: { during: fade('0.075s'), start: { opacity: '1', transform: 'scale(1)' }, end: { opacity: '0', transform: 'scale(1)' } },
};

function put(el: HTMLElement, look: string | Record<string, string>): Undo {
    if (typeof look === 'string') {
        const missing = look.split(' ').filter((name) => name && !el.classList.contains(name));
        el.classList.add(...missing);

        return () => el.classList.remove(...missing);
    }
    const was = Object.keys(look).map((key) => [key, el.style.getPropertyValue(key)] as const);
    for (const [key, value] of Object.entries(look)) el.style.setProperty(key, value);

    return () => {
        for (const [key, value] of was) value ? el.style.setProperty(key, value) : el.style.removeProperty(key);
        if (!el.style.length) el.removeAttribute('style');
    };
}

const milliseconds = (text: string) => Number(text.replace(/,.*/, '').replace('s', '')) * 1000 || 0;

/**
 * x-show, with its x-transition: the first classes at once, the element shown the next frame,
 * the second classes the frame after, hidden once the transition is over; without one, shown
 * and hidden on the next frame. What waits for $nextTick waits for the element to show, so it
 * can take the focus (Alpine holds it for a transition only).
 */
export function createShow(el: HTMLElement, host: Pick<AlpineHost, 'hold'>, motion: 'menu' | 'opacity' | undefined) {
    // As it was drawn, or left by a life before (<Activity>, a strict React).
    let shown = el.style.display !== 'none';
    let wanted = shown;
    let finish: Undo | null = null;
    let release: Undo | null = null;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const next = (run: () => void) => {
        if (document.visibilityState === 'visible') frame = requestAnimationFrame(run);
        else timer = setTimeout(run);
    };
    const clear = () => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
    };
    const free = () => {
        release?.();
        release = null;
    };
    const show = () => {
        shown = true;
        if (el.style.length === 1 && el.style.display === 'none') el.removeAttribute('style');
        else el.style.removeProperty('display');
    };
    const hide = () => {
        shown = false;
        el.style.setProperty('display', 'none');
    };

    const transition = (steps: Steps<string | Record<string, string>>, before: () => void, after: () => void) => {
        let reached: 'start' | 'before' | 'end' = 'start';
        const undoStart = put(el, steps.start);
        const undoDuring = put(el, steps.during);
        let undoEnd: Undo = () => {};
        const end = () => {
            undoStart();
            undoEnd = put(el, steps.end);
        };
        finish = () => {
            finish = null;
            clear();
            if (reached === 'start') before();
            if (reached !== 'end') end();
            after();
            undoDuring();
            undoEnd();
            free();
        };
        release ??= host.hold();
        next(() => {
            const style = getComputedStyle(el);
            const wait = (milliseconds(style.transitionDuration) || milliseconds(style.animationDuration)) + milliseconds(style.transitionDelay);
            before();
            reached = 'before';
            next(() => {
                end();
                reached = 'end';
                free();
                timer = setTimeout(() => finish?.(), wait);
            });
        });
    };

    return {
        /** On the page, as x-on:click.outside asks. */
        isShown: () => shown,
        set(value: boolean) {
            if (value === wanted) return;
            wanted = value;
            // Interrupted, a transition ends at once, but what it was to do does not follow.
            finish?.();
            clear();
            const looks = motion === 'menu' ? MENU : motion === 'opacity' ? OPACITY : null;
            if (looks) {
                if (value) transition(looks.enter, show, () => {});
                else transition(looks.leave, () => {}, () => !wanted && hide());
                return;
            }
            if (!value) {
                free();
                next(hide);
                return;
            }
            release ??= host.hold();
            next(() => {
                show();
                free();
            });
        },
        stop() {
            finish?.();
            clear();
            free();
        },
    };
}

/* ------------------------------------------------------------------ an element */

/** What the view's directives say of an element, read again at each drawing. */
export interface LiveNode {
    /** x-ref. */
    ref?: string;
    /** x-on, on the element itself: an event stopped here never reaches the script's own listeners above. */
    on?: Record<string, (event: any) => void>;
    /** x-on:click.outside. */
    outside?: () => void;
    /** x-show. */
    show?: boolean;
    /** Its x-transition: the menus' (`nk-menu-*`), or `.opacity`. */
    motion?: 'menu' | 'opacity';
    /** x-model; `number`: x-model.number. */
    model?: { value: unknown; set: (value: any) => void; number?: boolean };
    /** x-bind:value and x-bind:checked, as properties. */
    value?: unknown;
    checked?: boolean;
    /** x-bind:inert. */
    inert?: boolean;
    /** x-bind:style: each property on its own, the ones the script writes left alone. */
    style?: Record<string, string | null>;
    /** x-effect="open && $nextTick(() => $el.focus())". */
    focus?: boolean;
}

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isCheckbox = (el: Element): el is HTMLInputElement => el instanceof HTMLInputElement && el.type === 'checkbox';

function writeValue(el: Field, value: unknown) {
    if (isCheckbox(el)) {
        el.checked = Boolean(value);
        return;
    }
    const text = value === undefined || value === null ? '' : String(value);
    if (el instanceof HTMLSelectElement) {
        for (const option of Array.from(el.options)) option.selected = option.value === text;
    } else if (el.value !== text) el.value = text;
}

function readValue(el: Field, number: boolean | undefined): unknown {
    if (isCheckbox(el)) return el.checked;
    if (!number) return el.value;
    const parsed = el.value ? parseFloat(el.value) : null;

    return parsed !== null && Number.isNaN(parsed) ? el.value : parsed;
}

export interface BoundNode {
    update(live: LiveNode): void;
    stop(): void;
}

/** The style an element is first drawn with, on the server too: hidden, and what it binds. */
export function firstStyle(live: LiveNode): Record<string, string> | undefined {
    const style: Record<string, string> = {};
    for (const [key, value] of Object.entries(live.style ?? {})) if (value !== null) style[key] = value;
    if (live.show === false) style.display = 'none';

    return Object.keys(style).length ? style : undefined;
}

/** `drawn`: what the element was first drawn with. The framework never writes its style again. */
export function bindNode(el: HTMLElement, host: AlpineHost, drawn: LiveNode): BoundNode {
    let live = drawn;
    let style = drawn.style ?? {};
    let written: { model?: unknown; value?: unknown; checked?: boolean } | null = null;
    const undo: Undo[] = [];
    const listen = (target: EventTarget, type: string, run: (event: any) => void) => {
        target.addEventListener(type, run);
        undo.push(() => target.removeEventListener(type, run));
    };
    const show = drawn.show === undefined ? null : createShow(el, host, drawn.motion);

    // x-model listens before x-on: a handler reads what was just typed.
    if (drawn.model) listen(el, isCheckbox(el) || el instanceof HTMLSelectElement ? 'change' : 'input', () => live.model?.set(readValue(el as Field, live.model.number)));
    for (const type of Object.keys(drawn.on ?? {})) listen(el, type, (event) => live.on?.[type]?.(event));
    if (drawn.outside) {
        listen(document, 'click', (event: MouseEvent) => {
            const target = event.target as Node | null;
            if (!target || el.contains(target) || !target.isConnected) return;
            if (el.offsetWidth < 1 && el.offsetHeight < 1) return;
            if (show && !show.isShown()) return;
            live.outside?.();
        });
    }
    if (drawn.ref) {
        const name = drawn.ref;
        host.refs[name] = el;
        undo.push(() => {
            if (host.refs[name] === el) delete host.refs[name];
        });
    }

    return {
        update(now) {
            const focus = now.focus && !live.focus;
            live = now;
            for (const [key, value] of Object.entries(now.style ?? {})) {
                if (style[key] === value) continue;
                if (value === null) el.style.removeProperty(key);
                else el.style.setProperty(key, value);
            }
            for (const key of Object.keys(style)) if (!(key in (now.style ?? {}))) el.style.removeProperty(key);
            style = now.style ?? {};
            if (now.model && (!written || !Object.is(written.model, now.model.value))) writeValue(el as Field, now.model.value);
            if ('value' in now && (!written || !Object.is(written.value, now.value))) writeValue(el as Field, now.value);
            if (now.checked !== undefined && (!written || written.checked !== now.checked)) {
                (el as HTMLInputElement).checked = now.checked;
                el.toggleAttribute('checked', now.checked);
            }
            written = { model: now.model?.value, value: now.value, checked: now.checked };
            if (now.inert !== undefined) el.toggleAttribute('inert', now.inert);
            if (show && now.show !== undefined) show.set(now.show);
            if (focus) void host.nextTick(() => el.focus());
        },
        stop() {
            show?.stop();
            for (const run of undo.splice(0)) run();
        },
    };
}

/**
 * What the script listens to and never lets go of: between `open()` and `close()`, each listener
 * added to `targets` is kept, for `stop()` to take off with the component.
 */
export function catchListeners() {
    const caught: Undo[] = [];
    let closing: Undo[] = [];
    const close = () => {
        for (const run of closing.splice(0)) run();
    };

    return {
        open(targets: EventTarget[]) {
            close();
            for (const target of new Set(targets)) {
                const own = Object.getOwnPropertyDescriptor(target, 'addEventListener');
                const add = target.addEventListener;
                const remove = target.removeEventListener;
                Object.defineProperty(target, 'addEventListener', {
                    configurable: true,
                    writable: true,
                    value(type: string, listener: EventListenerOrEventListenerObject, options?: AddEventListenerOptions | boolean) {
                        add.call(target, type, listener, options);
                        caught.push(() => remove.call(target, type, listener, options));
                    },
                });
                closing.push(() => {
                    if (own) Object.defineProperty(target, 'addEventListener', own);
                    else delete (target as Partial<EventTarget>).addEventListener;
                });
            }
        },
        close,
        stop() {
            close();
            for (const run of caught.splice(0)) run();
        },
    };
}
