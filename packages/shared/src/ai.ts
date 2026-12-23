import { filledValue, own, phpInt } from './utils';

/**
 * The AI widgets, for the component packages: what their Blade views
 * (packages/laravel/resources/views/neura/{thinking-state,web-search,todo-list}) work out in PHP, and their
 * Alpine scripts (packages/laravel/resources/js/features/ai/*), step for step, outside Alpine.
 *
 * Each machine is made with what the view hands its script, runs at once what the script's
 * init() decides from that alone (the first drawing is the one Blade's page shows), and
 * `start()` does the rest once the component is in the page: whether motion is reduced, the
 * timers, the measures, the events. `sync(next)` is the script's own, for new data: the
 * components pass it the props that changed. `stop()` is its destroy().
 *
 * With a new list the components pass sync() the props that place it too (`done`, `revealed`,
 * `current`); what the user changes (`open`, `collapsed`) only when the app changes it. A new
 * render of the view does the same (packages/laravel/resources/js/features/ai/live.ts).
 */

type Dict = Record<string, unknown>;

/** data_get($item, $key) on an array or an object. */
const field = (item: unknown, key: string): unknown => (item !== null && typeof item === 'object' ? (item as Dict)[key] : undefined);

/** collect($value): a list as it is, nothing for null, anything else a list of one. */
const listOf = (value: unknown): unknown[] => {
    if (value === null || value === undefined) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'object') return Object.values(value as Dict);
    return [value];
};

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, Math.round(value)));

/* ----------------------------------------------------------------------------------------------
 * <neura::thinking-state>
 * ------------------------------------------------------------------------------------------- */

export const THINKING_SIZES: Record<string, string> = { xs: 'text-xs', sm: 'text-sm', md: 'text-sm', lg: 'text-base', xl: 'text-lg' };
export const THINKING_CHEVRON_PATH = 'm4.5 15.75 7.5-7.5 7.5 7.5';

/** The size's text class; text-sm for any other. */
export const thinkingSize = (size: unknown): string => own(THINKING_SIZES, typeof size === 'string' ? size : null, 'text-sm');

/** The steps the server keeps (filled()): with any, the view draws the reasoning. */
export const thinkingSteps = (reasoning: unknown): unknown[] => listOf(reasoning).filter(filledValue);

export interface ThinkingConfig {
    /** thinkingSteps(reasoning). */
    steps: unknown[];
    delays?: unknown;
    duration?: unknown;
    autoPlay?: boolean;
    done?: boolean;
    open?: boolean;
    maxHeight?: number;
    /** The template, `{seconds}` in it. */
    thoughtFor?: string;
    revealed?: unknown;
}

export interface ThinkingNext {
    steps?: unknown;
    revealed?: unknown;
    done?: unknown;
    open?: unknown;
    duration?: unknown;
}

/** neuraThinkingState. `notify` asks for a drawing; `measure(stream)` runs after each one. */
export function thinkingMachine(config: ThinkingConfig, notify: () => void) {
    let steps: unknown[] = config.steps.filter(Boolean);
    const delays: unknown[] = Array.isArray(config.delays) && config.delays.length ? config.delays : steps.map(() => 800);
    const gap = 4;
    const maxHeight = config.maxHeight ?? 180;
    const fadePx = 12;
    const collapseBeat = 360;
    const thinkMs = delays.slice(0, steps.length).reduce<number>((a, b) => a + Number(b || 0), 0);
    const duration = config.duration as any;
    let elapsed = duration != null && duration > 0 ? Math.round(duration) : Math.max(1, Math.round(thinkMs / 1000));
    const thoughtFor = typeof config.thoughtFor === 'string' && config.thoughtFor.length ? config.thoughtFor : 'Thought for {seconds}s';
    let phase: 'thinking' | 'done' = config.done ? 'done' : 'thinking';
    let revealed = config.done ? steps.length : typeof config.revealed === 'number' ? clamp(config.revealed, steps.length) : config.autoPlay ? 0 : steps.length;
    let open = Boolean(config.open);
    let measuredH = 0;
    let fade = { top: false, bottom: true };
    let timers: ReturnType<typeof setTimeout>[] = [];
    // $nextTick(() => this.syncHeight()) asked for: measured after the next drawing.
    let wanted = false;

    // What init() decides from the view's data alone.
    let mode: 'none' | 'measure' | 'play';
    if (!steps.length) {
        phase = 'done';
        revealed = 0;
        mode = 'none';
    } else if (config.done) {
        revealed = steps.length;
        phase = 'done';
        mode = 'measure';
    } else if (!config.autoPlay) {
        if (typeof config.revealed === 'number') {
            revealed = clamp(config.revealed, steps.length);
        } else {
            revealed = steps.length;
            phase = 'done';
        }
        mode = 'measure';
    } else {
        mode = 'play';
    }

    const later = () => {
        wanted = true;
        notify();
    };
    const done = () => phase === 'done';
    const expanded = () => (done() ? open : true);
    const capped = () => measuredH > maxHeight;
    const scrollable = () => done() && open && capped();
    const viewH = () => (!expanded() ? 0 : capped() ? maxHeight : measuredH);
    const showTop = () => (scrollable() ? fade.top : capped() && expanded());
    const showBottom = () => (scrollable() ? fade.bottom : capped() && expanded());

    return {
        start(reduced: boolean) {
            if (mode === 'none') return;
            if (mode === 'play' && reduced) {
                revealed = steps.length;
                phase = 'done';
            } else if (mode === 'play') {
                let t = 0;
                delays.slice(0, steps.length).forEach((d, i) => {
                    t += Number(d) || 0;
                    timers.push(
                        setTimeout(() => {
                            revealed = i + 1;
                            later();
                        }, t),
                    );
                });
                timers.push(
                    setTimeout(() => {
                        phase = 'done';
                        later();
                    }, thinkMs + collapseBeat),
                );
            }
            later();
        },
        stop() {
            timers.forEach(clearTimeout);
            timers = [];
        },
        sync(next: ThinkingNext = {}) {
            if (Array.isArray(next.steps)) steps = next.steps.filter(Boolean);
            if (typeof next.open === 'boolean') open = next.open;
            if (typeof next.duration === 'number' && next.duration > 0) elapsed = Math.round(next.duration);
            if (next.done) {
                phase = 'done';
                revealed = steps.length;
            } else if (typeof next.revealed === 'number') {
                phase = 'thinking';
                revealed = clamp(next.revealed, steps.length);
            }
            later();
        },
        /** After a drawing: the stream's height, if the script asked for it. */
        measure(stream: HTMLElement | null) {
            if (!wanted) return;
            wanted = false;
            const height = stream ? stream.scrollHeight : 0;
            if (height === measuredH) return;
            measuredH = height;
            notify();
        },
        onScroll(viewport: HTMLElement) {
            fade = { top: viewport.scrollTop > 1, bottom: viewport.scrollTop + viewport.clientHeight < viewport.scrollHeight - 1 };
            notify();
        },
        toggle(viewport: HTMLElement | null) {
            if (!done()) return;
            const next = !open;
            if (next) {
                fade = { top: false, bottom: true };
                if (viewport) viewport.scrollTop = 0;
            }
            open = next;
            later();
        },
        get steps() {
            return steps;
        },
        get gap() {
            return gap;
        },
        get done() {
            return done();
        },
        get open() {
            return open;
        },
        get expanded() {
            return expanded();
        },
        get summaryLabel() {
            return thoughtFor.replace('{seconds}', String(elapsed));
        },
        get count() {
            return done() ? steps.length : revealed;
        },
        get viewH() {
            return viewH();
        },
        get scrollable() {
            return scrollable();
        },
        get translate() {
            if (!expanded() || scrollable()) return 0;
            return capped() ? maxHeight - fadePx - measuredH : 0;
        },
        get mask() {
            if (!capped() || !expanded()) return 'none';
            const top = showTop() ? fadePx : 0;
            const bottom = showBottom() ? fadePx : 0;
            return `linear-gradient(to bottom, transparent 0, #000 ${top}px, #000 calc(100% - ${bottom}px), transparent 100%)`;
        },
    };
}

export type ThinkingMachine = ReturnType<typeof thinkingMachine>;

/* ----------------------------------------------------------------------------------------------
 * <neura::web-search>
 * ------------------------------------------------------------------------------------------- */

export type SiteState = 'pending' | 'loading' | 'done';

export interface WebSearchSource {
    title: string;
    url?: string;
    /** Where the source stands, from the app. */
    state?: SiteState;
    /** With autoPlay: when it shows as loading, and as done (ms). */
    discover?: number;
    finish?: number;
}

export const WS_SEARCH_PATH = 'm21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z';
export const WS_CHEVRON_PATH = 'm4.5 15.75 7.5-7.5 7.5 7.5';
export const WS_CHECK_PATH = 'M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z';
export const WS_ARROW_PATH = 'M4.5 10.5 12 3m0 0 7.5 7.5M12 3v18';
export const WS_GLOBE_PATH = 'M6.057 11.565 C2.081 11.565 0.371 8.159 0.371 5.964 C0.371 3.642 2.152 0.329 6.05 0.329';
export const WS_GLOBE_VALUES = `${WS_GLOBE_PATH};M6.012 11.55 C4.575 10.496 3.333 8.116 3.321 5.964 C3.307 3.399 4.974 0.977 6.012 0.329;M6.012 11.55 C7.211 10.781 8.715 8.287 8.715 5.964 C8.715 3.399 7.24 1.233 6.012 0.329;M6.012 11.55 C9.677 11.55 11.65 8.487 11.65 5.964 C11.65 3.499 9.748 0.329 6.012 0.329;${WS_GLOBE_PATH}`;
export const WS_GLOBE_SPLINES = '0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1';

const SITE_STATES: SiteState[] = ['pending', 'loading', 'done'];
const siteState = (value: unknown, fallback: SiteState = 'pending'): SiteState => (SITE_STATES.includes(value as SiteState) ? (value as SiteState) : fallback);

/** The sources as the view hands them to its script: titled ones, an address ('' for none), a state it knows. */
export function webSources(sources: unknown): Array<{ title: string; url: string; state: SiteState; discover: unknown; finish: unknown }> {
    return listOf(sources)
        .filter((source) => filledValue(field(source, 'title')))
        .map((source) => ({
            title: String(field(source, 'title')),
            url: String(field(source, 'url') ?? ''),
            state: siteState(field(source, 'state') ?? 'pending'),
            discover: field(source, 'discover') ?? null,
            finish: field(source, 'finish') ?? null,
        }));
}

/** Whether the view starts done: told so, or every source done. */
export const webSearchDone = (done: unknown, sites: Array<{ state: SiteState }>) => Boolean(done) || (sites.length > 0 && sites.every((site) => site.state === 'done'));

const statesFrom = (sources: Dict[], done: boolean): SiteState[] => (done ? sources.map(() => 'done') : sources.map((site) => siteState(site.state)));

export interface WebSearchConfig {
    /** webSources(sources). */
    sources: Dict[];
    autoPlay?: boolean;
    loop?: boolean;
    open?: boolean;
    /** webSearchDone(done, sources). */
    done?: boolean;
}

export interface WebSearchNext {
    sources?: unknown;
    done?: unknown;
    open?: unknown;
}

export interface WebSearchHost {
    /** web-search-done, with its detail. */
    emit(detail: { query: string | null; sources: Dict[] }): void;
    /** The query the widget shows. */
    query(): string | null;
}

/** neuraWebSearch. */
export function webSearchMachine(config: WebSearchConfig, host: WebSearchHost, notify: () => void) {
    let sources: Dict[] = config.sources.filter((site) => site?.title);
    const loopGap = 2800;
    const doneGap = 800;
    let open = config.open !== false;
    let done = Boolean(config.done);
    let states = statesFrom(sources, done);
    let timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;
    let emitted = false;

    let mode: 'none' | 'emit' | 'play';
    if (!sources.length) {
        done = true;
        mode = 'none';
    } else if (done || states.every((state) => state === 'done')) {
        done = true;
        states = sources.map(() => 'done');
        mode = 'emit';
    } else if (!config.autoPlay) {
        mode = 'none';
    } else {
        // What run() draws first.
        states = sources.map(() => 'pending');
        done = false;
        mode = 'play';
    }

    const emitDoneOnce = () => {
        if (emitted) return;
        emitted = true;
        host.emit({ query: host.query(), sources: sources.map((site, i) => ({ ...site, state: states[i] ?? site.state ?? 'done' })) });
    };
    const clearTimers = () => {
        timers.forEach(clearTimeout);
        timers = [];
    };
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const setSourceState = (index: number, state: SiteState) => {
        if (index < 0 || index >= states.length) return;
        states = states.map((value, j) => (j === index ? state : value));
        if (sources[index]) sources[index] = { ...sources[index], state };
        if (states.every((value) => value === 'done')) {
            done = true;
            emitDoneOnce();
        }
        notify();
    };
    const run = () => {
        if (cancelled) return;
        clearTimers();
        emitted = false;
        states = sources.map(() => 'pending');
        done = false;
        let last = 0;
        sources.forEach((site, i) => {
            const discover = Number(site.discover ?? 600 + i * 1000);
            const finish = Number(site.finish ?? discover + 1800);
            last = Math.max(last, finish);
            at(discover, () => setSourceState(i, 'loading'));
            at(finish, () => setSourceState(i, 'done'));
        });
        at(last + doneGap, () => {
            done = true;
            emitDoneOnce();
            notify();
        });
        if (config.loop) at(last + doneGap + loopGap, () => !cancelled && run());
        notify();
    };

    return {
        start(reduced: boolean) {
            cancelled = false;
            if (mode === 'emit') emitDoneOnce();
            if (mode === 'play' && reduced) {
                states = sources.map(() => 'done');
                done = true;
                emitDoneOnce();
            } else if (mode === 'play') {
                run();
            }
            notify();
        },
        stop() {
            cancelled = true;
            clearTimers();
        },
        sync(next: WebSearchNext = {}) {
            if (Array.isArray(next.sources)) sources = next.sources.filter((site) => site?.title);
            if (typeof next.open === 'boolean') open = next.open;
            if (typeof next.done === 'boolean') done = next.done;
            states = statesFrom(sources, done);
            if (done || states.every((state) => state === 'done')) {
                done = true;
                emitDoneOnce();
            }
            notify();
        },
        toggle() {
            open = !open;
            notify();
        },
        /** A source's page: its address, https:// before one without a scheme; none without one. */
        sourceHref(url: unknown): string | null {
            if (!url) return null;
            const text = String(url);
            return text.startsWith('http') ? text : `https://${text}`;
        },
        /** A done source pressed: its page in a new tab. */
        openSource(url: unknown) {
            const href = this.sourceHref(url);
            if (href) window.open(href, '_blank', 'noopener,noreferrer');
        },
        get sources() {
            return sources;
        },
        get states() {
            return states;
        },
        get open() {
            return open;
        },
        get done() {
            return done;
        },
    };
}

export type WebSearchMachine = ReturnType<typeof webSearchMachine>;

/* ----------------------------------------------------------------------------------------------
 * <neura::todo-list>
 * ------------------------------------------------------------------------------------------- */

export type TodoStatus = 'pending' | 'active' | 'done';

export interface TodoItem {
    label: string;
    status?: TodoStatus;
}

export const TODO_CHECK_PATH =
    'M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z';
export const TODO_LIST_PATH =
    'M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z';
export const TODO_CHEVRON_PATH = 'm19.5 8.25-7.5 7.5-7.5-7.5';
export const TODO_ACTIVE_PATH = 'm12.75 15 3-3m0 0-3-3m3 3h-7.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z';
export const TODO_DONE_PATH = 'M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z';

const STATUSES: TodoStatus[] = ['pending', 'active', 'done'];
const status = (value: unknown): TodoStatus => (STATUSES.includes(value as TodoStatus) ? (value as TodoStatus) : 'pending');

/** The items as the view hands them to its script: a label for a text, a labelled item with a status it knows. */
export function todoItems(items: unknown): Array<{ label: string; status: TodoStatus }> {
    const list: Array<{ label: string; status: TodoStatus }> = [];
    for (const item of listOf(items)) {
        if (typeof item === 'string') {
            list.push({ label: item, status: 'pending' });
            continue;
        }
        const label = field(item, 'label');
        if (!filledValue(label)) continue;
        list.push({ label: String(label), status: status(field(item, 'status') ?? 'pending') });
    }
    return list;
}

/** The script's own reading of items: a text a pending item, one without a label dropped. */
function normalizeItems(raw: unknown): Array<{ label: string; status: TodoStatus }> {
    return (Array.isArray(raw) ? raw : [])
        .map((item) => {
            if (typeof item === 'string') return { label: item, status: 'pending' as TodoStatus };
            const label = field(item, 'label');
            if (!label) return null;
            return { label: label as string, status: status(field(item, 'status')) };
        })
        .filter((item): item is { label: string; status: TodoStatus } => item !== null);
}

function currentFromStatuses(items: Array<{ status: TodoStatus }>, done: boolean): number {
    if (done || (items.length > 0 && items.every((item) => item.status === 'done'))) return items.length;
    const active = items.findIndex((item) => item.status === 'active');
    if (active >= 0) return active;
    const firstPending = items.findIndex((item) => item.status !== 'done');
    if (firstPending === -1) return items.length;
    if (items.every((item) => item.status === 'pending')) return -1;
    return firstPending;
}

/** Whether any item came with a status: then the list is the app's, and does not play. */
export const todoHasStatus = (items: unknown) => listOf(items).some((item) => typeof item === 'object' && item !== null && 'status' in item);

export interface TodoConfig {
    /** todoItems(items). */
    items: Array<{ label: string; status: TodoStatus }>;
    /** todoHasStatus(items), on the items as given. */
    hasStatus: boolean;
    current?: unknown;
    autoPlay?: boolean;
    startDelay?: number;
    stepMs?: number;
    collapsed?: boolean;
    done?: boolean;
}

export interface TodoNext {
    items?: unknown;
    current?: unknown;
    done?: unknown;
    collapsed?: unknown;
}

/** neuraTodoList. */
export function todoMachine(config: TodoConfig, emit: (detail: { items: string[]; current: number }) => void, notify: () => void) {
    const first = normalizeItems(config.items);
    const autoPlay = Boolean(config.autoPlay) && !config.hasStatus;
    const startDelay = config.startDelay ?? 700;
    const stepMs = config.stepMs ?? 2250;
    let items = first.map((item) => item.label);
    let statuses = first.map((item) => item.status);
    let n = first.length;
    let collapsed = Boolean(config.collapsed);
    let current = typeof config.current === 'number' ? config.current : config.hasStatus || config.done ? currentFromStatuses(first, Boolean(config.done)) : -1;
    let timers: ReturnType<typeof setTimeout>[] = [];
    let emitted = false;

    const started = () => current >= 0;
    const allDone = () => n > 0 && current >= n;
    const emitDoneOnce = () => {
        if (emitted) return;
        emitted = true;
        emit({ items, current });
    };

    let mode: 'none' | 'emit' | 'play';
    if (!n) mode = 'none';
    else if (!autoPlay) mode = allDone() ? 'emit' : 'none';
    else if (config.done) {
        current = n;
        mode = 'emit';
    } else mode = 'play';

    return {
        start(reduced: boolean) {
            if (mode === 'emit') emitDoneOnce();
            if (mode === 'play' && reduced) {
                current = n;
                emitDoneOnce();
            } else if (mode === 'play') {
                timers.push(
                    setTimeout(() => {
                        current = 0;
                        notify();
                    }, startDelay),
                );
                for (let i = 0; i < n; i++) {
                    timers.push(
                        setTimeout(() => {
                            current = i + 1;
                            if (i + 1 >= n) emitDoneOnce();
                            notify();
                        }, startDelay + (i + 1) * stepMs),
                    );
                }
            }
            notify();
        },
        stop() {
            timers.forEach(clearTimeout);
            timers = [];
        },
        sync(next: TodoNext = {}) {
            if (Array.isArray(next.items)) {
                const normalized = normalizeItems(next.items);
                items = normalized.map((item) => item.label);
                statuses = normalized.map((item) => item.status);
                n = normalized.length;
                current = typeof next.current === 'number' ? next.current : currentFromStatuses(normalized, Boolean(next.done));
            } else if (typeof next.current === 'number') {
                current = next.current;
            } else if (next.done) {
                current = n;
            }
            if (typeof next.collapsed === 'boolean') collapsed = next.collapsed;
            if (allDone()) emitDoneOnce();
            notify();
        },
        toggle() {
            collapsed = !collapsed;
            notify();
        },
        itemDone(i: number) {
            if (statuses[i] === 'done') return true;
            return started() && i < current;
        },
        itemActive(i: number) {
            if (statuses[i] === 'active') return true;
            if (statuses[i] === 'done') return false;
            return started() && i === current && !allDone();
        },
        get items() {
            return items;
        },
        get collapsed() {
            return collapsed;
        },
        get started() {
            return started();
        },
        get allDone() {
            return allDone();
        },
        get running() {
            return started() && !allDone();
        },
        get pct() {
            return n ? Math.round((Math.min(Math.max(current, 0), n) / n) * 100) : 0;
        },
        get countLabel() {
            return `${Math.min(Math.max(current, 0), n)}/${n}`;
        },
    };
}

export type TodoMachine = ReturnType<typeof todoMachine>;

/** The to-do list's start delay and step, as the view reads them: whole numbers. */
export const todoTiming = (startDelay: unknown, stepMs: unknown) => ({ startDelay: phpInt(startDelay ?? 700), stepMs: phpInt(stepMs ?? 2250) });

/**
 * The props that changed since they were last seen, by value (a list compared item for item):
 * what the components pass the script's sync(). `seen` keeps each prop as it was.
 */
export function changedProps(
    seen: Record<string, string>,
    now: Record<string, unknown>,
    place?: { list: string; with: (now: Record<string, unknown>) => Record<string, unknown> },
): Record<string, unknown> | null {
    let next: Record<string, unknown> | null = null;
    for (const [name, value] of Object.entries(now)) {
        const key = value === undefined ? 'undefined' : JSON.stringify(value);
        if (seen[name] === key) continue;
        seen[name] = key;
        (next ??= {})[name] = value;
    }
    if (next && place && place.list in next) Object.assign(next, place.with(now));
    return next;
}

/** A new reasoning comes with where it stands: done, or so many steps shown. */
export const thinkingPlace = {
    list: 'steps',
    with: (now: Record<string, unknown>): Record<string, unknown> =>
        now.done ? { done: true } : typeof now.revealed === 'number' ? { revealed: now.revealed } : {},
};

/** New sources come with done or not. */
export const searchPlace = { list: 'sources', with: (now: Record<string, unknown>): Record<string, unknown> => ({ done: Boolean(now.done) }) };

/** New items come with done and the current one. */
export const todoPlace = {
    list: 'items',
    with: (now: Record<string, unknown>): Record<string, unknown> => ({
        ...(now.done ? { done: true } : {}),
        ...(typeof now.current === 'number' ? { current: now.current } : {}),
    }),
};

/** What changedProps() starts from: the props as the widget was made with them. */
export function seenProps(now: Record<string, unknown>): Record<string, string> {
    const seen: Record<string, string> = {};
    changedProps(seen, now);
    return seen;
}

/** $dispatch(name, detail) from the widget's root. */
export function dispatchFrom(el: Element | null, name: string, detail: unknown) {
    el?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
}
