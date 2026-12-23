import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { alpineTransitionStyle, type Stage } from './presence';
import { cx } from './utils';

/**
 * <neura::command> (packages/laravel/resources/views/neura/command/index.blade.php and its script,
 * packages/laravel/resources/js/features/overlays/command.ts): the command palette, step for step, outside
 * Alpine. A key with Ctrl or Cmd opens it over the page; its field filters the commands by name,
 * description and synonyms, in the order they are given; the arrows walk them, Enter or a click
 * runs one, once the palette is shut; a command's own shortcut runs it while the palette is open.
 * One palette is open at a time; `toggle-command` and `command-close-all`, sent on the window,
 * toggle it and shut it.
 *
 * What is drawn is the palette's own view. `command.items`, `command.item` and `command.list`
 * are not: the palette prints no slot for them, and what they read (`showItems`, `visibleCount`,
 * `search`) is in no script; alone in a page Alpine stops on them.
 *
 * Departures from Blade, each a fault of the view or its script (pinned in
 * tests/js/parity/command-states.test.ts and tests/Feature/CommandViewTest.php):
 * - `href`, `synonyms` and what a command runs reach it (the view keeps only its id, name,
 *   description, icon, shortcut and action);
 * - the highlight is brought into view as the arrows walk the list, and as it opens again (the
 *   script looks for a `data-visible-index` no view writes);
 * - a command's shortcut runs it even when the search finds nothing, and leaves the palette shut
 *   when it holds the palette's own key (Ctrl+Shift+S, with "s": Blade opens it again);
 * - Escape shuts the palette only, not the modal under it;
 * - the field takes the focus as the palette opens, and gives it back as it shuts (Blade's never
 *   does: <neura::input> has an x-data of its own, whose $refs the script does not see);
 * - the listeners go with the palette, and are set once (Alpine calls init(), and x-init again);
 * - `window.__nkCmdHandled`, by which the spotlight leaves the key to the palette, lasts the
 *   press (Blade never takes it off: the spotlight's own keys are dead from then on);
 * - an action is a function, never a string of code.
 *
 * Kept as Blade: "No results found" is in English in every language; the filter keeps the order
 * given; no command, no palette.
 */

export const COMMAND_ROOT_CLASS = 'fixed inset-0 z-9999 flex items-start justify-center px-4 pt-20 sm:pt-28';
export const COMMAND_BACKDROP_CLASS = 'absolute inset-0 bg-surface-overlay backdrop-blur-sm';
export const COMMAND_PANEL_CLASS = 'nk-menu-motion relative w-full max-w-[640px] overflow-hidden bg-surface-raised backdrop-blur-xl border border-edge';
export const COMMAND_FIELD_CLASS = 'px-4 py-3 border-b border-separator';
export const COMMAND_INPUT_CLASS = 'border-0! shadow-none! bg-transparent! px-0 py-0 h-auto! focus:ring-0!';
export const COMMAND_LIST_CLASS = 'max-h-96 overflow-y-auto py-2 px-1';
export const COMMAND_ROW_CLASS = 'w-full flex items-center gap-3 px-4 py-2.5 mb-1 text-left text-sm transition';
export const COMMAND_ROW_ON = 'bg-active';
export const COMMAND_ROW_OFF = 'hover:bg-hover';
export const COMMAND_ICON_BOX_CLASS = 'text-fg-muted';
export const COMMAND_ICON_CLASS = 'size-4 shrink-0';
export const COMMAND_TEXT_CLASS = 'flex-1 min-w-0';
export const COMMAND_NAME_CLASS = 'font-medium truncate';
export const COMMAND_DESCRIPTION_CLASS = 'truncate';
export const COMMAND_KEYS_CLASS = 'flex gap-1 ml-auto';
export const COMMAND_EMPTY_CLASS = 'px-4 py-12 text-center';
export const COMMAND_EMPTY_TEXT_CLASS = 'text-sm text-fg-muted';
/** The view's own words, which no file of the kit translates. */
export const COMMAND_EMPTY = 'No results found';

/** The panel's class and a row's, from the config's radius and shadow. */
export function commandPanelClass(config: NeuraKitStyleConfig = {}): string {
    return cx(COMMAND_PANEL_CLASS, roundedClass(componentDefault('command', 'rounded', config) as string | null, config), shadowClass(componentDefault('command', 'shadow', config) as string | null, config));
}
export function commandRowClass(config: NeuraKitStyleConfig = {}): string {
    return cx(COMMAND_ROW_CLASS, roundedClass(componentDefault('command', 'rounded', config) as string | null, config));
}

/** The keys of a shortcut, as the row shows them ("Ctrl+Shift+S"). */
export const commandKeys = (shortcut: string): string[] => shortcut.split('+').map((key) => key.trim());

/** x-transition.opacity: Alpine's inline styles, with no scale. */
export function commandFade(stage: Stage): Record<string, string | number> | undefined {
    const style = alpineTransitionStyle(stage);
    return style && 'transform' in style ? { ...style, transform: 'scale(1)' } : style;
}

/** Alpine's names for a key (x-on:keydown.slash), beside its own in kebab case. */
const KEYS: Record<string, string> = {
    ctrl: 'control', slash: '/', space: ' ', spacebar: ' ', cmd: 'meta', esc: 'escape', up: 'arrow-up', down: 'arrow-down',
    left: 'arrow-left', right: 'arrow-right', period: '.', comma: ',', equal: '=', minus: '-', underscore: '_',
};
const kebab = (text: string) => text.replace(/([a-z])([A-Z])/g, '$1-$2').replace(/[_\s]/, '-').toLowerCase();

/** Whether an event is this key with Ctrl or Cmd, as `@keydown.cmd.k` and `@keydown.ctrl.k` hear it. */
function opens(event: KeyboardEvent, key: string): boolean {
    if (!event.key || !(event.metaKey || event.ctrlKey)) return false;
    const pressed = event.key === ' ' ? ' ' : kebab(event.key);
    const wanted = key.toLowerCase();
    return pressed === wanted || pressed === KEYS[wanted];
}

/** Whether an event is a command's shortcut ("Ctrl+Shift+S"), the script's rules. */
export function commandShortcut(event: KeyboardEvent, shortcut: string | null | undefined): boolean {
    if (!shortcut || !event.key || ['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return false;
    const parts = shortcut.toUpperCase().split('+').map((part) => part.trim());
    const cmd = parts.includes('CMD') || parts.includes('META');
    const key = parts.find((part) => !['CTRL', 'CMD', 'META', 'ALT', 'SHIFT'].includes(part));
    if (!key) return false;
    if (parts.includes('CTRL') !== event.ctrlKey || parts.includes('ALT') !== event.altKey || parts.includes('SHIFT') !== event.shiftKey) return false;
    if (cmd ? !event.metaKey : event.metaKey && !parts.includes('CTRL')) return false;
    if ((key === 'SPACE' && event.code === 'Space') || (key === 'ESC' && event.code === 'Escape')) return true;
    return event.key.toUpperCase() === key;
}

/** A command, as its item gives it. */
export interface CommandRow {
    name: string;
    description: string;
    synonyms: string[];
    shortcut: string | null;
    /** What it does, once the palette is shut. */
    run(): void;
    /** Its row, or what holds its place while it has none. */
    place(): Node | null;
}

export interface CommandHost {
    root(): HTMLElement | null;
    list(): HTMLElement | null;
    input(): HTMLInputElement | null;
    render(): void;
    /** Alpine's $nextTick: once drawn, and once what appears has started to. */
    afterDraw(fn: () => void): void;
    /** The palette opens or shuts: the app is told. */
    changed(open: boolean): void;
}

export interface CommandOptions {
    shortcuts(): string[];
    showResultsWithoutInput(): boolean;
    /** The app holds `open`: it is asked, and answers with setOpen(). */
    controlled(): boolean;
}

export type CommandEngine = ReturnType<typeof createCommand>;

/** The palette open, the only one of the page; `opening` for the 50 ms after, when no other opens. */
const shown: { palette: { shut(): void; before(): Element | null } | null; opening: ReturnType<typeof setTimeout> | null } = { palette: null, opening: null };

const settled = () => {
    if (shown.opening) clearTimeout(shown.opening);
    shown.opening = null;
};

export function createCommand(host: CommandHost, options: CommandOptions, open = false) {
    const rows = new Set<CommandRow>();
    let order: CommandRow[] = [];
    let found: CommandRow[] | null = null;
    // A command came, went, or says something else: arrange() reads them again.
    let stale = false;
    let before: Element | null = null;
    const state = { open, input: '', activeIndex: (open ? 0 : null) as number | null };

    const filtered = (): CommandRow[] => {
        if (found) return found;
        const term = state.input.toLowerCase().trim();
        if (!state.input) found = options.showResultsWithoutInput() ? order : [];
        else if (!term) found = [];
        else found = order.filter((row) => `${row.name} ${row.description} ${row.synonyms.join(' ')}`.toLowerCase().includes(term));
        return found;
    };

    /** The highlight in view: smooth as the arrows walk, at once as the list is drawn anew. */
    const show = (behavior?: ScrollBehavior) =>
        host.afterDraw(() => {
            const row = state.activeIndex === null ? undefined : filtered()[state.activeIndex];
            const el = row?.place();
            if (el && el.nodeType === 1) (el as Element).scrollIntoView(behavior ? { block: 'nearest', behavior } : { block: 'nearest' });
        });

    const refresh = () => {
        stale = true;
        host.render();
    };

    const palette = { shut: () => ask(false), before: () => before };

    const enter = () => {
        const active = document.activeElement;
        before = shown.palette && shown.palette !== palette ? shown.palette.before() : active;
        const other = shown.palette;
        shown.palette = palette;
        if (other && other !== palette) other.shut();
        settled();
        shown.opening = setTimeout(settled, 50);
        host.afterDraw(() => state.open && host.input()?.focus());
        show();
    };

    /** The focus back where it was (out of the field if it was nowhere), unless it went elsewhere since. */
    const giveBack = () => {
        const active = document.activeElement;
        const held = !active || active === document.body || !!host.root()?.contains(active);
        const to = before as HTMLElement | null;
        before = null;
        if (!held) return;
        if (to && to.isConnected && to !== document.body) to.focus?.({ preventScroll: true });
        else (active as HTMLElement | null)?.blur?.();
    };

    const setOpen = (next: boolean) => {
        if (next === state.open) return;
        state.open = next;
        found = null;
        // The field emptied: the script watches it, and highlights the first.
        const typed = state.input !== '';
        state.input = '';
        state.activeIndex = next || typed ? 0 : null;
        if (next) enter();
        else {
            if (shown.palette === palette) {
                shown.palette = null;
                settled();
            }
            giveBack();
        }
        host.render();
    };

    /** Opened or shut from here: by the palette itself, or by the app that holds `open`. */
    function ask(next: boolean) {
        if (next === state.open) return;
        if (!options.controlled()) setOpen(next);
        host.changed(next);
    }

    const toggle = () => {
        if (state.open) ask(false);
        else if (order.length && !shown.opening) ask(true);
    };

    const go = (row: CommandRow | undefined) => {
        if (!row) return;
        ask(false);
        host.afterDraw(() => row.run());
    };

    const step = (by: 1 | -1) => {
        const count = filtered().length;
        if (!state.open || !count) return;
        const at = state.activeIndex;
        if (by > 0) state.activeIndex = at === null || at >= count - 1 ? 0 : at + 1;
        else state.activeIndex = at === null || at <= 0 ? count - 1 : at - 1;
        host.render();
        show('smooth');
    };

    return {
        state,
        filtered,
        /** The place of a row among those shown, -1 for one that is not. */
        index: (row: CommandRow) => filtered().indexOf(row),

        attach() {
            const keydown = (event: KeyboardEvent) => {
                const row = state.open ? order.find((one) => commandShortcut(event, one.shortcut)) : undefined;
                if (row) {
                    event.preventDefault();
                    event.stopPropagation();
                    go(row);
                } else if (options.shortcuts().some((key) => opens(event, key))) {
                    event.preventDefault();
                    const page = window as { __nkCmdHandled?: boolean };
                    page.__nkCmdHandled = true;
                    setTimeout(() => (page.__nkCmdHandled = false));
                    toggle();
                }
            };
            // Heard first, and kept: what is under the palette (a modal) does not shut with it.
            const escape = (event: KeyboardEvent) => {
                if (event.key !== 'Escape' || !state.open || order.some((row) => commandShortcut(event, row.shortcut))) return;
                event.stopPropagation();
                ask(false);
            };
            const shut = () => ask(false);
            window.addEventListener('keydown', escape, true);
            window.addEventListener('keydown', keydown);
            window.addEventListener('toggle-command', toggle);
            window.addEventListener('command-close-all', shut);
            if (state.open) enter();

            return () => {
                window.removeEventListener('keydown', escape, true);
                window.removeEventListener('keydown', keydown);
                window.removeEventListener('toggle-command', toggle);
                window.removeEventListener('command-close-all', shut);
                if (shown.palette === palette) {
                    shown.palette = null;
                    settled();
                }
            };
        },

        /** A command comes, and goes. */
        add(row: CommandRow) {
            rows.add(row);
            refresh();
            return () => {
                rows.delete(row);
                refresh();
            };
        },
        refresh,
        /** Once drawn: the commands in the order of the page, and what they say now. */
        arrange() {
            const next = [...rows].sort((a, b) => {
                const [from, to] = [a.place(), b.place()];
                if (!from || !to || from === to) return 0;
                return from.compareDocumentPosition(to) & 4 ? -1 : 1;
            });
            if (!stale && next.length === order.length && next.every((row, index) => row === order[index])) return;
            stale = false;
            order = next;
            found = null;
            const count = filtered().length;
            if (state.activeIndex !== null && state.activeIndex >= count) state.activeIndex = Math.max(0, count - 1);
            host.render();
        },

        setOpen,
        toggle,
        shut: () => ask(false),
        search(text: string) {
            if (text === state.input) return;
            state.input = text;
            state.activeIndex = 0;
            found = null;
            host.render();
            show();
        },
        /** The field's keys: true for one it takes. */
        key(event: { key: string; preventDefault(): void; stopPropagation(): void }) {
            if (event.key === 'Enter') {
                event.preventDefault();
                event.stopPropagation();
                go(state.activeIndex === null ? undefined : filtered()[state.activeIndex]);
            } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault();
                step(event.key === 'ArrowDown' ? 1 : -1);
            }
        },
        over(row: CommandRow) {
            const index = filtered().indexOf(row);
            if (index === state.activeIndex) return;
            state.activeIndex = index;
            host.render();
        },
        go,
    };
}
