import { createContext, forwardRef, useContext, useMemo, useReducer, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import {
    COMMAND_BACKDROP_CLASS,
    COMMAND_DESCRIPTION_CLASS,
    COMMAND_EMPTY,
    COMMAND_EMPTY_CLASS,
    COMMAND_EMPTY_TEXT_CLASS,
    COMMAND_FIELD_CLASS,
    COMMAND_ICON_BOX_CLASS,
    COMMAND_ICON_CLASS,
    COMMAND_INPUT_CLASS,
    COMMAND_KEYS_CLASS,
    COMMAND_LIST_CLASS,
    COMMAND_NAME_CLASS,
    COMMAND_ROOT_CLASS,
    COMMAND_ROW_OFF,
    COMMAND_ROW_ON,
    COMMAND_TEXT_CLASS,
    commandFade,
    commandKeys,
    commandPanelClass,
    commandRowClass,
    createCommand,
    type CommandEngine,
    type CommandRow,
} from '../../shared/src/command';
import { menuClass } from '../../shared/src/presence';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { Input, type InputProps } from './input';
import { useMenuPresence, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { slotText, useShown } from './select';
import { Description, Kbd, Text } from './typography';
import { cx, filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/** A command of the `commands` prop. */
export interface CommandEntry {
    /** Tells the commands apart; its place in the list without one. */
    id?: string | number;
    name: string;
    description?: string | null;
    /** An icon before its name. */
    icon?: ReactNode;
    /** Words that find it, beside its name and its description. */
    synonyms?: string[];
    /** Keys that run it while the palette is open ("Ctrl+Shift+S"), shown at the end of its row. */
    shortcut?: string | null;
    /** A page it goes to. */
    href?: string | null;
    /** Chosen: called once the palette is shut. */
    onSelect?(): void;
}

interface CommandContextValue {
    engine: CommandEngine;
    commands: CommandEntry[];
    placeholder: string;
    input: { current: HTMLInputElement | null };
    list: { current: HTMLDivElement | null };
    picked(command: CommandEntry): void;
    /** What is drawn follows the palette: a new context at each change. */
    version: number;
}

const CommandContext = createContext<CommandContextValue | null>(null);

function useCommand(part: string): CommandContextValue {
    const context = useContext(CommandContext);
    if (!context) throw new Error(`<${part}> belongs in a <Command>.`);
    return context;
}

export interface CommandProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect' | 'placeholder'> {
    /** The commands, in order; or `CommandItem`s in a `CommandItems`. */
    commands?: CommandEntry[];
    /** Whether it is open, held by the app. */
    open?: boolean;
    defaultOpen?: boolean;
    /** Opened by its keys, or shut: Escape, a click outside, a command chosen. */
    onOpenChange?(open: boolean): void;
    /** One of `commands` was chosen, after its own `onSelect`. */
    onSelect?(command: CommandEntry): void;
    /** What the field shows while empty. */
    placeholder?: string | null;
    /** The keys that toggle it with Ctrl or Cmd: ["k"]. */
    shortcuts?: string[];
    /** false: no command until something is typed. */
    showResultsWithoutInput?: boolean;
    /** What the palette holds; its field and its commands by default. */
    children?: ReactNode;
}

const KEYS = ['k'];
const NONE: CommandEntry[] = [];

/** <neura::command>: the command palette, over the page. */
export const Command = forwardRef<HTMLDivElement, CommandProps>(function Command(
    { commands = NONE, open, defaultOpen = false, onOpenChange, onSelect, placeholder, shortcuts = KEYS, showResultsWithoutInput = true, className, style, children, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const [version, redraw] = useReducer((n: number) => n + 1, 0);
    const now = useRef({ open, onOpenChange, onSelect, shortcuts, showResultsWithoutInput });
    now.current = { open, onOpenChange, onSelect, shortcuts, showResultsWithoutInput };
    const live = useRef(false);
    const queue = useRef<Array<() => void>>([]);
    const root = useRef<HTMLDivElement>(null);
    const backdrop = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const [engine] = useState<CommandEngine>(() =>
        createCommand(
            {
                root: () => root.current,
                list: () => list.current,
                input: () => input.current,
                render: () => live.current && redraw(),
                afterDraw: (fn) => {
                    queue.current.push(fn);
                    if (live.current) redraw();
                },
                changed: (next) => now.current.onOpenChange?.(next),
            },
            {
                shortcuts: () => now.current.shortcuts,
                showResultsWithoutInput: () => now.current.showResultsWithoutInput,
                controlled: () => now.current.open !== undefined,
            },
            open ?? defaultOpen,
        ),
    );

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        const off = engine.attach();

        return () => {
            live.current = false;
            off();
        };
    }, []);
    useIsomorphicLayoutEffect(() => {
        if (open !== undefined) engine.setOpen(open);
    }, [open]);
    useIsomorphicLayoutEffect(() => {
        engine.refresh();
    }, [showResultsWithoutInput]);

    const { state } = engine;
    const drawnOpen = state.open;
    const fade = usePresence(state.open, backdrop, false, true, true);
    const menu = useMenuPresence(state.open, panel);

    // Once drawn: the commands in the order of the page; then Alpine's $nextTick, once what
    // appears has started to.
    useIsomorphicLayoutEffect(() => {
        engine.arrange();
        // The app has just opened or shut it: what waits, waits for that to be drawn.
        if (engine.state.open !== drawnOpen) return;
        const run = (fn: () => void) => {
            if (!fade.held(() => run(fn)) && !menu.held(() => run(fn))) fn();
        };
        for (const fn of queue.current.splice(0)) run(fn);
    });

    const words = placeholder ?? t('search');
    const context = useMemo<CommandContextValue>(
        () => ({ engine, commands, placeholder: words, input, list, picked: (command) => now.current.onSelect?.(command), version }),
        [engine, commands, words, version],
    );

    return (
        <CommandContext.Provider value={context}>
            <div {...rest} ref={mergeRefs(ref, root)} className={cx(COMMAND_ROOT_CLASS, className)} style={{ ...style, ...(fade.mounted || menu.mounted ? {} : { display: 'none' }) }}>
                <div ref={backdrop} className={COMMAND_BACKDROP_CLASS} style={{ ...commandFade(fade.stage), ...(fade.mounted ? {} : { display: 'none' }) }} onClick={() => engine.shut()} />
                <div ref={panel} data-side="bottom" data-align="center" className={menuClass(commandPanelClass(config), menu.stage)} style={menu.mounted ? undefined : { display: 'none' }}>
                    {children ?? (
                        <>
                            <CommandInput />
                            <CommandItems />
                        </>
                    )}
                </div>
            </div>
        </CommandContext.Provider>
    );
});

export interface CommandInputProps extends Omit<InputProps, 'value' | 'defaultValue'> {}

/** The palette's field: what is typed filters the commands, the arrows walk them, Enter runs one. */
export const CommandInput = forwardRef<HTMLInputElement, CommandInputProps>(function CommandInput({ placeholder, className, onChange, onKeyDown, ...rest }, ref) {
    const { engine, placeholder: words, input } = useCommand('CommandInput');

    return (
        <div className={COMMAND_FIELD_CLASS}>
            <Input
                name="input"
                autoComplete="off"
                leftIcon={<OutlineIcon name="magnifying-glass" />}
                {...rest}
                ref={mergeRefs(ref, input)}
                value={engine.state.input}
                placeholder={placeholder ?? words}
                className={cx(COMMAND_INPUT_CLASS, className)}
                onChange={(event) => {
                    engine.search(event.currentTarget.value);
                    onChange?.(event);
                }}
                onKeyDown={(event) => {
                    onKeyDown?.(event);
                    if (!event.defaultPrevented) engine.key(event);
                }}
            />
        </div>
    );
});

export interface CommandItemsProps extends HTMLAttributes<HTMLDivElement> {
    /** What stands for the list when the search finds nothing: "No results found". */
    empty?: ReactNode;
    /** `CommandItem`s; the palette's `commands` by default. */
    children?: ReactNode;
}

/** The palette's list: its commands, or the words that say none was found. */
export const CommandItems = forwardRef<HTMLDivElement, CommandItemsProps>(function CommandItems({ empty, className, children, ...rest }, ref) {
    const { t } = useNeuraKit();
    const { engine, commands, list, picked } = useCommand('CommandItems');
    const none = useRef<HTMLDivElement>(null);
    const count = engine.filtered().length;
    useShown(list, count > 0);
    useShown(none, !count && engine.state.input.trim() !== '');
    useIsomorphicLayoutEffect(() => engine.arrange());

    return (
        <>
            <div {...rest} ref={mergeRefs(ref, list)} className={cx(COMMAND_LIST_CLASS, className)}>
                {children ??
                    commands.map((command, index) => {
                        const { id, onSelect, ...entry } = command;

                        return (
                            <CommandItem
                                key={id ?? index}
                                {...entry}
                                onSelect={() => {
                                    onSelect?.();
                                    picked(command);
                                }}
                            />
                        );
                    })}
            </div>
            <div ref={none} className={COMMAND_EMPTY_CLASS}>
                <Text className={COMMAND_EMPTY_TEXT_CLASS}>{empty ?? t(COMMAND_EMPTY)}</Text>
            </div>
        </>
    );
});

export interface CommandItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'name' | 'onSelect'>, Omit<CommandEntry, 'id' | 'name'> {
    /** Its name; its children without one. */
    name?: string;
}

/** A command: its icon, its name and description, its keys. */
export const CommandItem = forwardRef<HTMLButtonElement, CommandItemProps>(function CommandItem(
    { name, description, icon, synonyms, shortcut, href, onSelect, className, children, onClick, onMouseMove, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const { engine } = useCommand('CommandItem');
    const button = useRef<HTMLButtonElement>(null);
    const holder = useRef<HTMLTemplateElement>(null);
    const text = name ?? slotText(children);
    const now = useRef({ href, onSelect });
    now.current = { href, onSelect };
    const [row] = useState<CommandRow>(() => ({
        name: text,
        description: '',
        synonyms: [],
        shortcut: null,
        run: () => {
            now.current.onSelect?.();
            if (now.current.href) window.location.href = now.current.href;
        },
        place: () => button.current ?? holder.current,
    }));

    useIsomorphicLayoutEffect(() => engine.add(row), [engine, row]);
    const said = JSON.stringify([text, description ?? '', synonyms ?? [], shortcut || null]);
    useIsomorphicLayoutEffect(() => {
        [row.name, row.description, row.synonyms, row.shortcut] = JSON.parse(said);
        engine.refresh();
    }, [engine, row, said]);

    const index = engine.index(row);
    // Not found by the search: nothing drawn, its place kept in the order of the page.
    if (index < 0) return <template ref={holder} />;

    return (
        <button
            {...rest}
            ref={mergeRefs(ref, button)}
            type="button"
            className={cx(commandRowClass(config), engine.state.activeIndex === index ? COMMAND_ROW_ON : COMMAND_ROW_OFF, className)}
            onClick={(event) => {
                onClick?.(event);
                if (!event.defaultPrevented) engine.go(row);
            }}
            onMouseMove={(event) => {
                onMouseMove?.(event);
                engine.over(row);
            }}
        >
            {filled(icon) ? <span className={COMMAND_ICON_BOX_CLASS}>{withIcon(icon, COMMAND_ICON_CLASS, 'icon')}</span> : null}
            <div className={COMMAND_TEXT_CLASS}>
                <Text size="sm" className={COMMAND_NAME_CLASS}>
                    {name ?? children}
                </Text>
                <Description className={COMMAND_DESCRIPTION_CLASS}>{description}</Description>
            </div>
            {shortcut ? (
                <div className={COMMAND_KEYS_CLASS}>
                    {commandKeys(shortcut).map((key, place) => (
                        <Kbd key={place} size="md">
                            {key}
                        </Kbd>
                    ))}
                </div>
            ) : null}
        </button>
    );
});
