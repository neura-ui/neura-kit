import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { formatAiResponseSafe, iconMap } from '../../laravel/resources/js/features/overlays/spotlight-content';
import { themeStore } from './theme';
import { alpineTick, xTrap } from './trap';
import { cx } from './utils';

/**
 * The spotlight (<neura::spotlight-manager>) for the component packages: what its Livewire
 * component holds and answers on the server (packages/laravel/src/Components/Atoms/SpotlightManager.php, with
 * packages/laravel/src/Support/Spotlight's registry) and what its script does on the page
 * (packages/laravel/resources/js/features/overlays/spotlight.ts), in one: the modes, the query, the results, the
 * one chosen, the AI's answer, what a result does. The icons and the answer's formatting are the
 * script's own module (spotlight-content.ts), not a copy.
 */
export type SpotlightMode = 'search' | 'command' | 'ai';
export type SpotlightActionType = 'url' | 'command' | 'dispatch' | 'wire' | 'js' | 'copy' | 'modal';
export type SpotlightParams = Record<string, unknown> | unknown[];

/** What a result does when chosen: `url`, else `action`, else `actionType` with its `actionValue`; nothing else closes the spotlight. */
export interface SpotlightAction {
    /** A page of the site, followed; another site's (http, https), opened in a new window. Any other scheme (`javascript:`, `mailto:`) is refused: the spotlight only closes. */
    url?: string | null;
    /** `command:id`, `dispatch:event`, `wire:method`, `copy:text`, `modal:name`; without a prefix, a url. */
    action?: string | null;
    actionType?: SpotlightActionType | null;
    /** What `actionType` applies to (the result's id by default); for `js`, a function: text is never run. */
    actionValue?: string | (() => void) | null;
    params?: SpotlightParams | null;
}

/** One result; `I`: an icon of the framework's own, besides the names the kit draws. */
export interface SpotlightResult<I = never> extends SpotlightAction {
    id: string;
    title: string;
    description?: string | null;
    /** One of the kit's icons by name (an arrow for one it does not know), or your own. */
    icon?: string | I | null;
    group?: string | null;
    /** The highest first. */
    priority?: number | null;
    shortcut?: string | null;
    badge?: string | null;
    disabled?: boolean | null;
}

/** What Blade registers in SpotlightRegistry: listed in command mode, `search`ed in search mode. */
export interface SpotlightCommand<I = never> {
    id: string;
    name: string;
    description?: string | null;
    icon?: string | I | null;
    shortcut?: string | null;
    group?: string | null;
    /** The highest first. */
    priority?: number | null;
    /** Other words it is found by. */
    keywords?: string[];
    /** What it does; what it returns is done next, as a result's (`{ url: '/settings' }`). */
    run?(params: SpotlightParams): void | SpotlightAction | null | Promise<void | SpotlightAction | null>;
    /** Results of its own in search mode. */
    search?(query: string, context: { signal: AbortSignal }): SpotlightResult<I>[] | Promise<SpotlightResult<I>[]>;
}

export interface SpotlightMessage {
    role: 'user' | 'assistant';
    content: string;
}

/** What Blade's SpotlightAiContext gives a provider: the question, and what was said before it. */
export interface SpotlightAskContext {
    query: string;
    /** The questions and answers since the spotlight opened in AI mode. */
    history: SpotlightMessage[];
}

export type SpotlightAnswer = AsyncIterable<string> | Promise<string | AsyncIterable<string>>;

/** What Blade sends to Livewire and the page: an event (`dispatch`), a method (`wire`), a modal to open, a text copied. */
export interface SpotlightActionEvent<I = never> {
    type: 'dispatch' | 'wire' | 'modal' | 'copy';
    /** The event, the method, the modal or the text. */
    value: string;
    params: SpotlightParams;
    /** What was chosen. */
    result: SpotlightResult<I>;
}

export interface SpotlightOpenOptions {
    mode?: SpotlightMode;
    /** Searched at once. */
    query?: string;
    /** The field's placeholder until it closes. */
    placeholder?: string;
}

/** SpotlightConfig's options, with its defaults, and what the app answers with. */
export interface SpotlightOptions<I = never> {
    /** With them, the search and command modes. */
    commands?: SpotlightCommand<I>[];
    /** Finds results in search mode. The answer to an older query is dropped, its `signal` aborted. */
    search?(query: string, context: { mode: SpotlightMode; signal: AbortSignal }): SpotlightResult<I>[] | Promise<SpotlightResult<I>[]>;
    /** Answers in AI mode, whole or in parts. */
    ask?(query: string, context: { context: SpotlightAskContext; signal: AbortSignal }): SpotlightAnswer;
    /** The mode open() takes without one: the first there is. */
    defaultMode?: SpotlightMode;
    /** How long after the last key `search` is asked (150). */
    debounceMs?: number;
    /** 20. */
    maxResults?: number;
    closeOnEscape?: boolean;
    closeOnClickOutside?: boolean;
    /** Follows a page of the site: window.location by default. */
    navigate?(url: string): void;
}

export interface SpotlightEvents<I = never> {
    action(event: SpotlightActionEvent<I>): void;
    openChange(open: boolean): void;
}

export interface SpotlightState<I = never> {
    open: boolean;
    mode: SpotlightMode;
    query: string;
    results: SpotlightResult<I>[];
    selected: number;
    /** Results or an answer are on their way. */
    loading: boolean;
    /** The AI's answer, as far as it has come. */
    response: string;
    /** open()'s. */
    placeholder: string | null;
}

/** What the hook gives, with `isOpen` and `mode`. */
export interface SpotlightApi {
    /** Opens in a mode (the first there is, when it has none of that name); nothing without one. */
    open(options?: SpotlightOpenOptions): void;
    close(): void;
    /** Closes it in the mode it is in; opens it, or takes it to another. */
    toggle(options?: SpotlightOpenOptions): void;
    setMode(mode: SpotlightMode): void;
}

/** SpotlightMode's icon, shortcut and words (the shortcuts are English in PHP too). */
export const SPOTLIGHT_MODES: Record<SpotlightMode, { icon: string; shortcut: string; label: string; placeholder: string }> = {
    search: { icon: 'magnifying-glass', shortcut: 'Cmd+K', label: 'search', placeholder: 'searchPlaceholder' },
    command: { icon: 'command-line', shortcut: 'Cmd+P', label: 'commands', placeholder: 'commandPlaceholder' },
    ai: { icon: 'sparkles', shortcut: 'Cmd+I', label: 'ai', placeholder: 'aiPlaceholder' },
};

const KEYS: Record<string, SpotlightMode> = { k: 'search', p: 'command', i: 'ai' };

/** SpotlightRegistry::getAvailableModes(). */
export function spotlightModes<I>({ commands, search, ask }: Pick<SpotlightOptions<I>, 'commands' | 'search' | 'ask'>): SpotlightMode[] {
    const some = Boolean(commands?.length);

    return [...(search || some ? (['search'] as const) : []), ...(some ? (['command'] as const) : []), ...(ask ? (['ai'] as const) : [])];
}

const byPriority = <T extends { priority?: number | null }>(list: T[]): T[] => [...list].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

const commandResult = <I>(command: SpotlightCommand<I>): SpotlightResult<I> => ({
    id: command.id,
    title: command.name,
    description: command.description,
    icon: command.icon ?? 'command-line',
    actionType: 'command',
    actionValue: command.id,
    group: command.group ?? 'commands',
    shortcut: command.shortcut,
    priority: command.priority ?? 0,
});

/** SpotlightCommand::matches(). */
const matches = <I>(command: SpotlightCommand<I>, query: string) => [command.name, command.description ?? '', ...(command.keywords ?? [])].join(' ').toLowerCase().includes(query.toLowerCase());

const PREFIXES = ['command', 'dispatch', 'wire', 'js', 'copy', 'modal', 'callback'];

/** SpotlightActionType::parse(). */
function parse(action: string): { type: string; value: string } {
    const type = PREFIXES.find((prefix) => action.startsWith(`${prefix}:`));

    return type ? { type, value: action.slice(type.length + 1) } : { type: 'url', value: action };
}

/** Where a result's url leads: another site, a page of this one, or nowhere (another scheme, `javascript:` first). */
export function spotlightUrl(url: string): 'away' | 'here' | null {
    const text = url.trim();
    if (/^https?:\/\//i.test(text)) return 'away';
    try {
        const { protocol, origin } = new URL(text, window.location.href);

        return text && /^https?:$/.test(protocol) && origin === window.location.origin ? 'here' : null;
    } catch {
        return null;
    }
}

/** A mode's, a result's icon by its name (the script's getIconSvg): the kit's own svg. */
export const spotlightIcon = (name: string): string => (Object.prototype.hasOwnProperty.call(iconMap, name) ? iconMap[name]! : iconMap['arrow-right']!);

/** The AI's markdown as HTML: every character of it escaped, then the marks it knows drawn. */
export const spotlightAnswer = (text: string): string => formatAiResponseSafe(text);

export interface SpotlightElements {
    root: HTMLElement;
    panel: HTMLElement;
    input: HTMLElement;
    list: HTMLElement;
    /** Alpine's $nextTick, as the panel's transition holds it (usePresence's `held`). */
    held(fn: () => void): boolean;
}

export interface SpotlightEngineOptions<I> {
    /** The options as they are now. */
    options(): SpotlightOptions<I>;
    events: SpotlightEvents<I>;
}

const AT_REST = { query: '', selected: 0, loading: false, response: '' };

export function createSpotlight<I = never>({ options, events }: SpotlightEngineOptions<I>) {
    const listeners = new Set<() => void>();
    let state: SpotlightState<I> = { open: false, mode: 'search', results: [], placeholder: null, ...AT_REST };
    let opened = { isOpen: false, mode: state.mode };
    let elements: SpotlightElements | null = null;
    let trap: ReturnType<typeof xTrap> | null = null;
    let previousFocus: { focus?: () => void } | null = null;
    /** What the next draw is followed by. */
    let focusing = false;
    let scrolling = false;
    /** The search or the answer on its way. */
    let pending: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let history: SpotlightMessage[] = [];

    const change = (next: Partial<SpotlightState<I>>) => {
        state = { ...state, ...next };
        if (state.open !== opened.isOpen || state.mode !== opened.mode) opened = { isOpen: state.open, mode: state.mode };
        for (const listener of [...listeners]) listener();
    };
    const modes = () => spotlightModes(options());
    const drop = () => {
        pending?.abort();
        pending = null;
        if (timer) clearTimeout(timer);
        timer = null;
    };
    const tick = (fn: () => void) => {
        const run = () => {
            if (elements) fn();
        };
        if (!elements?.held(run)) alpineTick(run);
    };

    /** getInitialResults(): every command in command mode. */
    const initial = (mode: SpotlightMode) => (mode === 'command' ? byPriority((options().commands ?? []).map(commandResult)) : []);
    const limit = () => options().maxResults ?? 20;

    /** Search mode: the app's results and the commands' own, one of each id, the highest priority first. */
    const look = (query: string, delay: number) => {
        const controller = new AbortController();
        const { signal } = controller;
        pending = controller;
        const go = async () => {
            const { search, commands = [] } = options();
            const ask = async (find: () => SpotlightResult<I>[] | Promise<SpotlightResult<I>[]>) => {
                try {
                    return (await find()) ?? [];
                } catch (error) {
                    // One that fails leaves the others' results.
                    if (!signal.aborted) console.error(error);
                    return [];
                }
            };
            const found = await Promise.all([
                ...(search ? [ask(() => search(query, { mode: 'search', signal }))] : []),
                ...commands.filter((command) => command.search).map((command) => ask(() => command.search!(query, { signal }))),
            ]);
            if (signal.aborted) return;
            pending = null;
            const seen = new Set<string>();
            const results = found.flat().filter(({ id }) => !seen.has(id) && Boolean(seen.add(id)));
            change({ results: byPriority(results).slice(0, limit()), selected: 0, loading: false });
        };
        if (delay > 0) timer = setTimeout(go, delay);
        else void go();
    };

    /** performSearch(): `delay` before asking the app. */
    const find = (mode: SpotlightMode, query: string, delay: number): Partial<SpotlightState<I>> => {
        const text = query.trim();
        if (!text || mode === 'ai') return { results: initial(mode), selected: 0, loading: false };
        if (mode === 'command') return { results: initial(mode).filter(({ id }) => matches((options().commands ?? []).find((command) => command.id === id)!, text)).slice(0, limit()), selected: 0, loading: false };
        look(text, delay);

        return { loading: true };
    };

    const api: SpotlightApi = {
        open({ mode, query = '', placeholder } = {}) {
            const available = modes();
            if (!available.length) return;
            const wanted = mode ?? options().defaultMode;
            const next = wanted && available.includes(wanted) ? wanted : available[0]!;
            if (state.open && state.mode === next) return;
            const was = state.open;
            drop();
            history = [];
            if (!was) {
                previousFocus = document.activeElement as HTMLElement | null;
                focusing = true;
            }
            change({ ...AT_REST, open: true, mode: next, query, placeholder: placeholder ?? null, results: [], ...find(next, query, 0) });
            if (!was) events.openChange(true);
        },
        close() {
            if (!state.open) return;
            drop();
            history = [];
            focusing = false;
            change({ ...AT_REST, open: false, placeholder: null, results: [] });
            // The page is let go and the focus given back at once: what comes next (a modal a result opens) finds it there.
            trap?.set(false);
            previousFocus?.focus?.();
            previousFocus = null;
            events.openChange(false);
        },
        toggle(given = {}) {
            if (!state.open) api.open(given);
            else if (!given.mode || given.mode === state.mode) api.close();
            else api.setMode(given.mode);
        },
        setMode(mode) {
            if (!modes().includes(mode)) return;
            drop();
            history = [];
            change({ ...AT_REST, mode, results: initial(mode) });
        },
    };

    const answer = async (query: string) => {
        const { ask } = options();
        if (!ask) return;
        drop();
        const controller = new AbortController();
        const { signal } = controller;
        pending = controller;
        change({ loading: true, response: '' });
        const before = history;
        let response = '';
        try {
            const given = await ask(query, { context: { query, history: before }, signal });
            if (typeof given === 'string') response = given;
            else {
                for await (const part of given) {
                    if (signal.aborted) return;
                    response += part;
                    change({ response });
                }
            }
        } catch (error) {
            if (signal.aborted) return;
            console.error(error);
            response = `**Error**: ${error instanceof Error ? error.message : String(error)}`;
        }
        if (signal.aborted) return;
        pending = null;
        history = [...before, { role: 'user', content: query }, { role: 'assistant', content: response }];
        change({ loading: false, response });
    };

    const go = (url: string) => {
        api.close();
        const where = spotlightUrl(url);
        if (where === 'away') window.open(url.trim(), '_blank', 'noopener');
        else if (where === 'here') (options().navigate ?? ((to: string) => window.location.assign(to)))(url.trim());
    };

    /** handleResult() and executeAction(): `chosen`, what was pressed; `step`, what it (or its command) does. */
    const run = async (chosen: SpotlightResult<I>, step: SpotlightAction = chosen): Promise<void> => {
        if (step.url) return go(step.url);
        const own = step.actionValue ?? (step === chosen ? chosen.id : null);
        const { type, value } = step.action ? parse(step.action) : { type: step.actionType ?? '', value: own };
        const params = step.params ?? [];
        // Text is never run as a script, whether a prefix or a type asks for it.
        if (type === 'js') {
            if (!step.action && typeof value === 'function') value();
            return;
        }
        if (typeof value !== 'string') return api.close();
        if (type === 'url') return go(value);
        if (type === 'command') {
            let next;
            try {
                next = await options().commands?.find((command) => command.id === value)?.run?.(params);
            } catch (error) {
                // The app's own: said, and the spotlight left open.
                console.error(error);
                return;
            }

            return next && typeof next === 'object' ? run(chosen, next) : api.close();
        }
        api.close();
        if (type === 'copy') {
            // No clipboard on a page without https, or refused: said, and the app hears of the text all the same, as in Blade.
            try {
                await navigator.clipboard.writeText(value);
            } catch (error) {
                console.error(error);
            }
        } else if (type === 'dispatch') {
            if (value === 'theme:toggle') themeStore().toggle();
        } else if (type !== 'wire' && type !== 'modal') return;
        events.action({ type, value, params, result: chosen });
    };

    const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            if (state.open && options().closeOnEscape !== false) api.close();
            return;
        }
        const mode = KEYS[event.key?.toLowerCase()];
        if (!mode || !(event.metaKey || event.ctrlKey)) return;
        event.preventDefault();
        // A <neura::command> on the page that took the key says so.
        const page = window as unknown as { __nkCmdHandled?: boolean };
        if (!page.__nkCmdHandled && modes().includes(mode)) {
            elements?.root.dispatchEvent(new CustomEvent('command-close-all', { bubbles: true, composed: true, cancelable: true }));
            api.toggle({ mode });
        }
        page.__nkCmdHandled = false;
    };

    return {
        api,
        /** The same object until it changes. */
        state: () => state,
        /** What the hook tells. */
        opened: () => opened,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        attach(given: SpotlightElements) {
            elements = given;
            trap = xTrap(given.panel, { inert: true, noscroll: true, noreturn: true }, tick);
            window.addEventListener('keydown', onKey);
        },
        destroy() {
            window.removeEventListener('keydown', onKey);
            drop();
            trap?.destroy();
            trap = null;
            elements = null;
            if (state.open) previousFocus?.focus?.();
            previousFocus = null;
            history = [];
            focusing = false;
            scrolling = false;
            state = { ...state, ...AT_REST, open: false, placeholder: null, results: [] };
            opened = { isOpen: false, mode: state.mode };
        },
        /** The framework has drawn the state. */
        drawn() {
            trap?.set(state.open);
            // Held while it comes in: it may have been shut by then.
            if (focusing && state.open) tick(() => state.open && elements?.input.focus());
            if (scrolling) tick(() => elements?.list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
            focusing = false;
            scrolling = false;
        },
        /** What the field says. */
        type(query: string) {
            if (state.mode === 'ai') change({ query, selected: 0 });
            else {
                drop();
                change({ query, ...find(state.mode, query, options().debounceMs ?? 150) });
            }
        },
        select(index: number) {
            if (index !== state.selected) change({ selected: index });
        },
        /** The field's keys: true when it took one. */
        key(key: string, composing = false): boolean {
            const { results, selected, mode, query } = state;
            if (key === 'ArrowDown' || key === 'ArrowUp') {
                if (results.length) {
                    scrolling = true;
                    change({ selected: (selected + (key === 'ArrowDown' ? 1 : results.length - 1)) % results.length });
                }
            } else if (key === 'Tab') {
                const available = modes();
                if (available.length > 1) api.setMode(available[(available.indexOf(mode) + 1) % available.length]!);
            } else if (key === 'Enter') {
                if (composing) return false;
                const chosen = results[selected];
                if (mode === 'ai') {
                    if (query.trim()) void answer(query);
                } else if (chosen && !chosen.disabled) void run(chosen);
            } else return false;

            return true;
        },
        /** A result pressed. */
        choose(result: SpotlightResult<I>) {
            if (!result.disabled) void run(result);
        },
        /** A press outside the panel. */
        clickOutside() {
            if (options().closeOnClickOutside !== false) api.close();
        },
    };
}

export type SpotlightEngine<I = never> = ReturnType<typeof createSpotlight<I>>;

// packages/laravel/resources/views/neura/spotlight-manager/index.blade.php
export const SPOTLIGHT_CLASS = 'spotlight-container antialiased';
export const SPOTLIGHT_BACKDROP_CLASS = 'fixed inset-0 z-[9998] bg-surface-overlay backdrop-blur-sm';
export const SPOTLIGHT_PANEL_CLASS = 'fixed inset-x-0 top-[10vh] sm:top-[15vh] z-[9999] flex justify-center px-4';
export const SPOTLIGHT_HEADER_CLASS = 'flex items-center gap-3 px-4 py-3 border-b border-separator';
export const SPOTLIGHT_ICONS_CLASS = 'relative shrink-0 size-5 text-fg-disabled';
export const SPOTLIGHT_ICON_CLASS = 'absolute inset-0 flex items-center justify-center';
export const SPOTLIGHT_INPUT_CLASS = 'flex-1 py-1 bg-transparent text-fg placeholder:text-fg-muted outline-none text-sm';
export const SPOTLIGHT_TOOLS_CLASS = 'max-sm:hidden inline-flex items-center shrink-0 gap-1.5 h-8';
export const SPOTLIGHT_TABS_CLASS = 'h-full inline-flex items-stretch gap-0.5 p-0.5 bg-surface-inset border border-edge rounded-md';
export const spotlightTabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 text-xs font-medium rounded-[5px] transition-colors duration-fast ease-standard ${active ? 'bg-active text-fg shadow-sm' : 'text-fg-muted hover:text-fg'}`;
export const SPOTLIGHT_ESC_CLASS =
    'inline-flex h-full items-center justify-center min-w-8 px-2.5 border border-edge bg-surface-inset rounded-md text-micro font-semibold tracking-wide text-fg-muted uppercase transition-colors hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25';
export const SPOTLIGHT_CLOSE_CLASS = 'sm:hidden shrink-0 p-1.5 text-fg-muted hover:text-fg hover:bg-hover rounded-lg transition-colors';
export const SPOTLIGHT_AREA_CLASS = 'col-start-1 row-start-1 max-h-[50vh] overflow-y-auto overscroll-contain';
export const SPOTLIGHT_BADGE_CLASS = 'shrink-0 px-1.5 py-0.5 text-micro font-medium rounded bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300';
export const SPOTLIGHT_SHORTCUT_CLASS = 'hidden sm:inline-flex px-1.5 py-0.5 text-micro font-medium text-fg-disabled bg-surface-inset rounded';
export const SPOTLIGHT_ENTER_CLASS = 'inline-flex px-1.5 py-0.5 text-micro font-medium text-primary-600 dark:text-primary-400 bg-primary-100 dark:bg-primary-900/30 rounded';
export const SPOTLIGHT_SPARK_CLASS = 'shrink-0 size-8 rounded-full bg-gradient-to-br from-primary-500 to-violet-500 flex items-center justify-center';
export const SPOTLIGHT_CARET_CLASS = 'inline-block w-2 h-4 bg-primary-500 dark:bg-primary-400 animate-pulse ml-0.5 rounded-sm';
/** `block`, which the view leaves out: its icons, in a span of no width, are not seen on a phone. */
export const SPOTLIGHT_PHONE_ICON_CLASS = 'block size-4 text-fg-muted';
const KBD = 'bg-surface-inset border border-edge rounded text-micro font-medium shadow-sm';
export const SPOTLIGHT_ARROW_KEY_CLASS = `inline-flex items-center justify-center size-5 ${KBD}`;
export const SPOTLIGHT_KEY_CLASS = `inline-flex items-center justify-center px-1.5 h-5 ${KBD}`;
export const SPOTLIGHT_PROSE_CLASS = [
    'prose prose-sm dark:prose-invert max-w-none',
    'text-neutral-800 dark:text-neutral-200',
    'prose-p:text-neutral-800 dark:prose-p:text-neutral-200 prose-p:leading-relaxed',
    'prose-headings:text-neutral-900 dark:prose-headings:text-neutral-100 prose-headings:font-semibold',
    'prose-strong:text-neutral-900 dark:prose-strong:text-neutral-100 prose-strong:font-semibold',
    'prose-code:text-primary-700 dark:prose-code:text-primary-300 prose-code:bg-primary-50 dark:prose-code:bg-primary-950/50 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:font-mono prose-code:text-xs',
    'prose-pre:bg-neutral-100 dark:prose-pre:bg-neutral-950 prose-pre:text-neutral-900 dark:prose-pre:text-neutral-100 prose-pre:border prose-pre:border-neutral-200 dark:prose-pre:border-white/10 prose-pre:shadow-sm',
    'prose-a:text-primary-600 dark:prose-a:text-primary-400 prose-a:no-underline hover:prose-a:underline',
    'prose-ul:text-neutral-800 dark:prose-ul:text-neutral-200',
    'prose-ol:text-neutral-800 dark:prose-ol:text-neutral-200',
    'prose-li:text-neutral-800 dark:prose-li:text-neutral-200 prose-li:marker:text-neutral-500 dark:prose-li:marker:text-neutral-400',
    'prose-blockquote:border-primary-300 dark:prose-blockquote:border-primary-700 prose-blockquote:text-neutral-700 dark:prose-blockquote:text-neutral-300',
].join(' ');

const rounded = (config: NeuraKitStyleConfig) => roundedClass(componentDefault('spotlight', 'rounded', config), config);

/** SpotlightConfig::getPanelSizeClass(). */
const SIZES = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-3xl', full: 'max-w-full mx-4' };
export type SpotlightSize = keyof typeof SIZES;

export const spotlightBoxClass = (config: NeuraKitStyleConfig, size: SpotlightSize = 'lg') =>
    cx('w-full', SIZES[size] ?? SIZES.lg, 'bg-surface-raised backdrop-blur-xl ring-1 ring-edge overflow-hidden', rounded(config), shadowClass(componentDefault('spotlight', 'shadow', config), config));

/** One result's classes, `on` when it is the one chosen. */
export function spotlightRow(config: NeuraKitStyleConfig, on: boolean) {
    return {
        row: cx('flex items-center gap-3 mx-2 px-3 py-2.5 cursor-pointer transition-colors group', rounded(config), on ? 'bg-primary-50 dark:bg-primary-500/10' : 'hover:bg-hover'),
        icon: cx(
            'shrink-0 size-9 flex items-center justify-center transition-colors',
            rounded(config),
            on ? 'bg-primary-100 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400' : 'bg-surface-inset text-fg-muted group-hover:bg-hover',
        ),
        title: `text-sm font-medium truncate ${on ? 'text-primary-700 dark:text-primary-300' : 'text-fg'}`,
    };
}

/** The view's transitions: the panel's, a mode's icon (in only), the results against the AI. */
export const SPOTLIGHT_RISE = {
    enter: 'ease-enter duration-standard',
    enterFrom: 'opacity-0 scale-95 -translate-y-8',
    enterTo: 'opacity-100 scale-100 translate-y-0',
    leave: 'ease-standard duration-fast',
    leaveFrom: 'opacity-100 scale-100 translate-y-0',
    leaveTo: 'opacity-0 scale-95 -translate-y-8',
};
export const SPOTLIGHT_POP = { enter: 'transition ease-enter duration-standard', enterFrom: 'opacity-0 scale-90', enterTo: 'opacity-100 scale-100', leave: '', leaveFrom: '', leaveTo: '' };
export const SPOTLIGHT_CROSS = {
    enter: 'transition ease-enter duration-standard',
    enterFrom: 'opacity-0',
    enterTo: 'opacity-100',
    leave: 'transition ease-standard duration-fast',
    leaveFrom: 'opacity-100',
    leaveTo: 'opacity-0',
};
