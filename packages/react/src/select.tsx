import { createContext, forwardRef, isValidElement, useContext, useId, useMemo, useReducer, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type LiHTMLAttributes, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { anchor } from '../../shared/src/anchor';
import { menuClass, transitionClasses, xShow } from '../../shared/src/presence';
import {
    SELECT_ACTIONS_CLASS,
    SELECT_ACTION_ICON_CLASS,
    SELECT_ACTION_ON,
    SELECT_BACK_CLASS,
    SELECT_CHECK_PATH,
    SELECT_CHIPS_CLASS,
    SELECT_CHIP_CLASS,
    SELECT_CHOSEN,
    SELECT_CLEAR_CLASS,
    SELECT_CLEAR_IDLE,
    SELECT_EMPTY_CLASS,
    SELECT_EMPTY_ICON_CLASS,
    SELECT_FACES_CLASS,
    SELECT_FACE_CLASS,
    SELECT_FIELD_CLASS,
    SELECT_ICON_AFTER_CLASS,
    SELECT_ICON_CLASS,
    SELECT_LABEL_CLASS,
    SELECT_LIST_BOX_CLASS,
    SELECT_LIST_CLASS,
    SELECT_LIST_MOTION,
    SELECT_OPEN_CLASS,
    SELECT_OPTION_ACTION_CLASS,
    SELECT_OPTION_ACTIVE,
    SELECT_OPTION_ICON_CLASS,
    SELECT_OPTION_ROW_CLASS,
    SELECT_PANEL_BODY_CLASS,
    SELECT_PANEL_CLASS,
    SELECT_PANEL_HEAD_CLASS,
    SELECT_PANEL_MOTION,
    SELECT_PREFIX_CLASS,
    SELECT_REEL_CLASS,
    SELECT_ROW_CLASS,
    SELECT_SEARCH_BOX_CLASS,
    SELECT_SEARCH_CLASS,
    SELECT_SEARCH_CLEAR_CLASS,
    SELECT_SEARCH_CLEAR_MOTION,
    SELECT_SEARCH_ROW_CLASS,
    SELECT_SUFFIX_CLASS,
    SELECT_TICK_CLASS,
    SELECT_UNCHOSEN,
    SELECT_VALUE_CLASS,
    createSelect,
    dataText,
    keepOptionValue,
    selectActionClass,
    selectBoxClass,
    selectHeadingClass,
    selectInitial,
    selectNames,
    selectOptionClass,
    selectSettings,
    showNow,
    ucfirst,
    type SelectEngine,
    type SelectOptionValue,
} from '../../shared/src/select';
import { withIcon } from './icon';
import { ChevronMiniIcon, EllipsisMiniIcon, OutlineIcon } from './icons';
import { Input } from './input';
import { useMenuPresence, usePresence, type Presence } from './presence';
import { useNeuraKit } from './provider';
import { Text } from './typography';
import { cx, filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::select> in React, drawn as its Blade views draw it and run as their Alpine runs them
 * (shared/src/select.ts): a button that shows what is chosen, over a list as wide as itself.
 * Its options are `SelectOption` children, in any wrapper; `SelectAction` puts a button beside
 * it, `SelectPanel` a panel that takes the list's place in the same popup.
 */

type Held = Presence['held'];

interface SelectContextValue {
    engine: SelectEngine;
    multiple: boolean;
    searchable: boolean;
    disabled: boolean;
    size: string;
    /** What the options' ids start with. */
    id: string;
    /** Counts the engine's changes: what it holds is read again on each. */
    version: number;
    /** What transitions, and holds Alpine's $nextTick as it starts: its own parts, its panels. */
    holds: Set<{ held: Held }>;
}

const SelectContext = createContext<SelectContextValue | null>(null);

const HIDDEN = { display: 'none' } as const;

/** An x-show with no transition: the first look at once, the next ones a frame later. */
export function useShown(ref: RefObject<HTMLElement | null>, shown: boolean) {
    const last = useRef<boolean | null>(null);
    useIsomorphicLayoutEffect(() => {
        if (last.current === shown) return;
        if (last.current === null) showNow(ref.current, shown);
        else xShow(ref.current, shown);
        last.current = shown;
    }, [shown]);
}

/**
 * An x-show whose x-transition has `enter` classes alone: it comes as usePresence plays it and
 * goes the next frame, the one where what takes its place shows (a panel for the list): the
 * popup is never empty between the two.
 */
function useSwap(open: boolean, ref: RefObject<Element | null>): Presence {
    const presence = usePresence(open, ref, false, false, true);
    const { mounted } = presence;
    const [late, setLate] = useState(mounted);
    useIsomorphicLayoutEffect(() => {
        if (late === mounted) return;
        if (mounted) return setLate(true);
        const frame = requestAnimationFrame(() => flushSync(() => setLate(false)));

        return () => cancelAnimationFrame(frame);
    }, [late, mounted]);

    return { ...presence, mounted: mounted || late };
}

/** The text of the children: what the view reads from its slot. */
function textOf(node: ReactNode): string {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    return isValidElement(node) ? textOf((node.props as { children?: ReactNode }).children) : '';
}

export const slotText = (children: ReactNode) => textOf(children).trim();

interface SelectBaseProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'children' | 'placeholder'> {
    /** With a name, a hidden input holds the value (several: joined with commas). */
    name?: string;
    /** Its name for screen readers, where neither `aria-label`, `aria-labelledby` nor a `<label htmlFor>` gives one. */
    label?: string;
    /** What the button shows with nothing chosen. */
    placeholder?: string | null;
    /** A field over the options that filters them, by label and by value. */
    searchable?: boolean;
    searchPlaceholder?: string | null;
    /** A trash icon that empties the value. */
    clearable?: boolean;
    disabled?: boolean;
    /** Drawn as an error (Blade reads it from the request's errors). */
    invalid?: boolean;
    /** An icon on the left of the button. */
    icon?: ReactNode;
    /** The icon on its right; chevrons by default, null for none. */
    iconAfter?: ReactNode;
    /** Classes of the button itself. */
    triggerClass?: string;
    /** xs, sm, md, lg or xl. */
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    /** Several choices: how many chips before the +N. */
    maxVisible?: number;
    /** Buttons beside the select, inside its width: `SelectAction`s. */
    action?: ReactNode;
    /** `SelectPanel`s, that take the list's place in the popup. */
    panels?: ReactNode;
    /** The options: `SelectOption`s. */
    children?: ReactNode;
}

export interface SelectOneProps extends SelectBaseProps {
    multiple?: false;
    /** The value chosen, null for none; its changes reach the select. */
    value?: SelectOptionValue | null;
    /** The value to start with, without `value`. */
    defaultValue?: SelectOptionValue | null;
    /** Another option was chosen, or the value emptied (null). */
    onChange?(value: SelectOptionValue | null): void;
}

export interface SelectManyProps extends SelectBaseProps {
    /** Several choices: the value is a list. */
    multiple: true;
    value?: SelectOptionValue[] | null;
    defaultValue?: SelectOptionValue[] | null;
    onChange?(value: SelectOptionValue[]): void;
}

export type SelectProps = SelectOneProps | SelectManyProps;

export const Select = forwardRef<HTMLDivElement, SelectProps>(function Select(
    { value, defaultValue, onChange, name, placeholder, searchable, searchPlaceholder, multiple, clearable, disabled, invalid, icon, iconAfter, triggerClass, size, maxVisible, action, panels, className, style, children, onKeyDown, id: fieldId, label: fieldLabel, 'aria-label': ariaLabel, 'aria-labelledby': labelledBy, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const [version, redraw] = useReducer((n: number) => n + 1, 0);
    const id = useId();
    const settings = selectSettings({ name, placeholder, searchable, searchPlaceholder, multiple, clearable, disabled, invalid, triggerClass, size, maxVisible }, config, (key) => t(key));
    const now = useRef(settings);
    now.current = settings;
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const live = useRef(false);
    const queue = useRef<Array<() => void>>([]);
    const [own] = useState(() => [0, 1, 2].map(() => ({ held: (() => false) as Held })));
    const [holds] = useState(() => new Set<{ held: Held }>(own));
    const root = useRef<HTMLDivElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const control = useRef<HTMLButtonElement>(null);
    const popup = useRef<HTMLDivElement>(null);
    const listBox = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const clearButton = useRef<HTMLButtonElement>(null);
    const reel = useRef<HTMLSpanElement>(null);
    const chips = useRef<HTMLSpanElement>(null);
    const face = useRef<HTMLSpanElement>(null);
    const spoken = useRef<HTMLSpanElement>(null);
    const controlled = value !== undefined;
    const [engine] = useState<SelectEngine>(() =>
        createSelect(
            {
                root: () => root.current,
                anchor: () => box.current,
                control: () => control.current,
                popup: () => popup.current,
                list: () => list.current,
                searchField: () => search.current,
                reel: () => reel.current,
                chips: () => chips.current,
                render: () => live.current && redraw(),
                afterDraw: (fn) => {
                    queue.current.push(fn);
                    if (live.current) redraw();
                },
                changed: (picked) => (handlers.current.onChange as ((value: unknown) => void) | undefined)?.(picked),
            },
            {
                multiple: () => now.current.multiple,
                searchable: () => now.current.searchable,
                disabled: () => now.current.disabled,
                placeholder: () => now.current.placeholder,
                maxVisible: () => now.current.maxVisible,
            },
            selectInitial(controlled ? value : defaultValue, settings.multiple),
        ),
    );

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // The app's value, when it changes.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (controlled) engine.setValue(value);
    }, [value]);

    // Its words, its count of chips, one choice or several: what is drawn follows.
    const drawnFor = `${settings.multiple} ${settings.maxVisible} ${settings.placeholder}`;
    const drawnLast = useRef(drawnFor);
    useIsomorphicLayoutEffect(() => {
        if (drawnLast.current === drawnFor) return;
        drawnLast.current = drawnFor;
        engine.refresh();
    }, [drawnFor]);
    useIsomorphicLayoutEffect(() => {
        if (settings.disabled) engine.lock();
    }, [settings.disabled]);

    // x-anchor.offset.3: the popup under the control.
    useIsomorphicLayoutEffect(() => (box.current && popup.current ? anchor(box.current, popup.current, { placement: 'bottom', offset: 3 }) : undefined), []);

    const state = engine.state;
    const menu = useMenuPresence(state.open, popup);
    const listed = useSwap(state.activePanel === null, listBox);
    const clearing = useSwap(engine.hasSearch, clearButton);
    [menu, listed, clearing].forEach(({ held }, index) => (own[index].held = held));
    useShown(face, state.chipCount === 0);
    useShown(chips, state.chipCount > 0);
    useShown(spoken, state.chipCount > 0);

    // Alpine's $nextTick: once drawn, and once what appears has started to.
    useIsomorphicLayoutEffect(() => {
        const run = (fn: () => void) => {
            if (![...holds].some((one) => one.held(() => run(fn)))) fn();
        };
        for (const fn of queue.current.splice(0)) run(fn);
    });

    // The label's first chip is the server's; the engine draws the next ones.
    const [firstLabel] = useState(settings.placeholder);
    const label = state.ready ? engine.label : settings.placeholder;
    const optionId = (index: number | null) => (index === null || index < 0 ? undefined : `${id}-option-${index}`);
    const context = useMemo<SelectContextValue>(
        () => ({ engine, multiple: settings.multiple, searchable: settings.searchable, disabled: settings.disabled, size: settings.size, id, version, holds }),
        [engine, settings.multiple, settings.searchable, settings.disabled, settings.size, id, version, holds],
    );

    const names = selectNames({ id: fieldId, label: fieldLabel, 'aria-label': ariaLabel, 'aria-labelledby': labelledBy }, id);
    const trigger = (
        <div data-slot="trigger" className={settings.trigger} onClick={(event) => engine.press(event.target as Element)}>
            {filled(icon) ? withIcon(icon, SELECT_ICON_CLASS, 'icon') : null}
            <button
                ref={control}
                type="button"
                {...names.button}
                aria-haspopup="listbox"
                aria-expanded={state.open}
                aria-activedescendant={settings.searchable ? undefined : optionId(state.activeIndex)}
                data-slot="select-control"
                data-open={state.open ? 'true' : undefined}
                disabled={settings.disabled}
                className={settings.control}
                onClick={() => engine.toggle()}
                onKeyDown={(event) => {
                    if (!engine.controlKey(event.key)) return;
                    event.preventDefault();
                    event.stopPropagation();
                }}
            >
                {settings.multiple ? (
                    <span key="several" id={names.value} className={SELECT_FACES_CLASS}>
                        <span ref={face} className={cx(SELECT_FACE_CLASS, engine.chosen ? SELECT_CHOSEN : SELECT_UNCHOSEN)}>
                            <span className="sr-only">{settings.placeholder}</span>
                            <span className={SELECT_REEL_CLASS} aria-hidden="true">
                                <span className={SELECT_CHIP_CLASS}>{settings.placeholder}</span>
                            </span>
                        </span>
                        <span ref={chips} className={SELECT_CHIPS_CLASS} aria-hidden="true" />
                        <span ref={spoken} className="sr-only">
                            {state.ready ? label : ''}
                        </span>
                    </span>
                ) : (
                    <span key="one" id={names.value} className={cx(SELECT_VALUE_CLASS, engine.chosen ? SELECT_CHOSEN : SELECT_UNCHOSEN)}>
                        <span className="sr-only">{label}</span>
                        <span ref={reel} className={SELECT_REEL_CLASS} aria-hidden="true">
                            <span className={SELECT_CHIP_CLASS}>{firstLabel}</span>
                        </span>
                    </span>
                )}
            </button>
            {iconAfter === undefined ? <OutlineIcon name="chevron-up-down" className={SELECT_ICON_AFTER_CLASS} data-slot="icon" /> : filled(iconAfter) ? withIcon(iconAfter, SELECT_ICON_AFTER_CLASS, 'icon') : null}
            {settings.clearable ? (
                <OutlineIcon name="trash" className={cx(SELECT_CLEAR_CLASS, !engine.chosen && SELECT_CLEAR_IDLE)} data-slot="select-clear" onClick={() => engine.clear()} />
            ) : null}
        </div>
    );

    return (
        <SelectContext.Provider value={context}>
            <div
                {...rest}
                ref={mergeRefs(ref, root)}
                className={cx(settings.root, state.open && SELECT_OPEN_CLASS, className)}
                style={{ ...style, '--select-popup-w': state.anchorWidth ? `${state.anchorWidth}px` : '100%' } as CSSProperties}
                onKeyDown={(event) => {
                    if (event.key === 'Escape' && engine.escape()) event.stopPropagation();
                    onKeyDown?.(event);
                }}
            >
                {settings.name !== null ? <input type="hidden" name={settings.name} value={engine.posted()} /> : null}

                <div>
                    <div ref={box} className="relative">
                        {filled(action) ? (
                            <div className={SELECT_ROW_CLASS}>
                                <div className={SELECT_FIELD_CLASS}>{trigger}</div>
                                <div data-slot="select-actions" className={SELECT_ACTIONS_CLASS}>
                                    {action}
                                </div>
                            </div>
                        ) : (
                            trigger
                        )}
                    </div>

                    <div ref={popup} className={menuClass(settings.popup, menu.stage)} data-side="bottom" data-align="start" style={menu.mounted ? undefined : HIDDEN}>
                        <div ref={listBox} data-slot="select-list" className={cx(SELECT_LIST_BOX_CLASS, transitionClasses(listed.stage, SELECT_LIST_MOTION))} style={listed.mounted ? undefined : HIDDEN}>
                            {settings.searchable ? (
                                <div className={SELECT_SEARCH_ROW_CLASS}>
                                    <div className={SELECT_SEARCH_BOX_CLASS}>
                                        <Input
                                            ref={search}
                                            name="search"
                                            value={state.search}
                                            placeholder={settings.searchPlaceholder}
                                            aria-activedescendant={optionId(state.activeIndex)}
                                            leftIcon={<OutlineIcon name="magnifying-glass" />}
                                            className={SELECT_SEARCH_CLASS}
                                            onChange={(event) => {
                                                event.stopPropagation();
                                                engine.search(event.currentTarget.value);
                                            }}
                                            onInput={(event) => event.stopPropagation()}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Escape') engine.escapeSearch();
                                                else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter') {
                                                    event.preventDefault();
                                                    engine.keydown(event.key);
                                                } else return;
                                                event.stopPropagation();
                                            }}
                                        />
                                        <button
                                            ref={clearButton}
                                            type="button"
                                            className={cx(SELECT_SEARCH_CLEAR_CLASS, transitionClasses(clearing.stage, SELECT_SEARCH_CLEAR_MOTION))}
                                            aria-label={t('clearSearch')}
                                            style={clearing.mounted ? undefined : HIDDEN}
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                engine.clearSearch();
                                            }}
                                        >
                                            <OutlineIcon name="x-mark" className="size-4" data-slot="icon" />
                                        </button>
                                    </div>
                                </div>
                            ) : null}

                            <ul
                                ref={list}
                                role="listbox"
                                aria-multiselectable={settings.multiple ? 'true' : undefined}
                                className={SELECT_LIST_CLASS}
                                onKeyDown={(event: KeyboardEvent<HTMLUListElement>) => {
                                    if (!engine.listKey(event.key, event.target as HTMLElement)) return;
                                    event.preventDefault();
                                    event.stopPropagation();
                                }}
                            >
                                {children}
                            </ul>

                            {engine.empty ? (
                                <div className={SELECT_EMPTY_CLASS}>
                                    <OutlineIcon name="magnifying-glass" className={SELECT_EMPTY_ICON_CLASS} data-slot="icon" />
                                    <Text className="text-sm">{t('noResultsFound')}</Text>
                                </div>
                            ) : null}
                        </div>

                        {panels}
                    </div>
                </div>
            </div>
        </SelectContext.Provider>
    );
});

export interface SelectOptionProps extends Omit<LiHTMLAttributes<HTMLLIElement>, 'value' | 'prefix'> {
    value?: SelectOptionValue | null;
    /** What the list and the button show; else the children, else the value. */
    label?: string | null;
    /** An icon before the label. */
    icon?: ReactNode;
    iconClass?: string;
    /** Markup before the label, in the icon's place. */
    prefix?: ReactNode;
    /** Markup at the end of the row. */
    suffix?: ReactNode;
}

/** <neura::select.option>: a choice of the select around it. */
export const SelectOption = forwardRef<HTMLLIElement, SelectOptionProps>(function SelectOption(
    { value = null, label, icon, iconClass, prefix, suffix, className, children, onClick, onMouseOver, onMouseLeave, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const select = useContext(SelectContext);
    const item = useRef<HTMLLIElement>(null);
    const tick = useRef<HTMLSpanElement>(null);
    const engine = select?.engine;
    const row = engine?.row(value) ?? { index: -1, shown: true, selected: false, active: false };
    const spoken = slotText(children);
    const text = label ?? (spoken !== '' ? spoken : String(value ?? ''));

    useIsomorphicLayoutEffect(() => keepOptionValue(item.current, value), [value]);
    useShown(item, row.shown);
    useShown(tick, row.selected);

    return (
        <li
            {...rest}
            ref={mergeRefs(ref, item)}
            id={rest.id ?? (row.index >= 0 ? `${select!.id}-option-${row.index}` : undefined)}
            tabIndex={0}
            role="option"
            data-slot="option"
            data-value={dataText(value)}
            data-label={text}
            data-selected={row.selected ? 'true' : undefined}
            aria-selected={row.selected}
            className={cx(selectOptionClass(select?.size ?? 'md'), row.active && SELECT_OPTION_ACTIVE, className)}
            onClick={(event) => {
                engine?.select(value);
                onClick?.(event);
            }}
            onMouseOver={(event) => {
                engine?.hover(value, event.currentTarget, event.nativeEvent);
                onMouseOver?.(event);
            }}
            onMouseLeave={(event) => {
                engine?.leave(event.currentTarget);
                onMouseLeave?.(event);
            }}
        >
            <div className={SELECT_OPTION_ROW_CLASS}>
                {select?.multiple ? (
                    <span data-slot="option-checkbox" aria-hidden="true" data-checked={row.selected ? 'true' : undefined} className={selectBoxClass(config)}>
                        <span ref={tick} className={SELECT_TICK_CLASS} style={HIDDEN}>
                            <svg className="nk-select-check" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d={SELECT_CHECK_PATH} />
                            </svg>
                        </span>
                    </span>
                ) : null}
                {filled(prefix) ? (
                    <span data-slot="option-prefix" className={SELECT_PREFIX_CLASS}>
                        {prefix}
                    </span>
                ) : filled(icon) ? (
                    withIcon(icon, cx(SELECT_OPTION_ICON_CLASS, iconClass), 'icon')
                ) : null}
                <span className={SELECT_LABEL_CLASS}>{text}</span>
            </div>
            {filled(suffix) ? (
                <div data-slot="option-suffix" className={SELECT_SUFFIX_CLASS}>
                    {suffix}
                </div>
            ) : null}
        </li>
    );
});

export interface SelectButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    /** The `SelectPanel` its press opens. */
    panel?: string;
    /** Its name for screen readers, and its title. */
    label?: string;
    /** Its icon; null for none. */
    icon?: ReactNode;
}

/** <neura::select.action>: a button beside the select, a plus by default. */
export const SelectAction = forwardRef<HTMLButtonElement, SelectButtonProps>(function SelectAction({ panel, label, icon, className, children, disabled, onClick, ...rest }, ref) {
    const { config } = useNeuraKit();
    const select = useContext(SelectContext);
    const opened = !!panel && !!select?.engine.state.open && select.engine.state.activePanel === panel;
    const drawn = icon ?? (icon === undefined && !filled(children) ? <OutlineIcon name="plus" /> : null);

    return (
        <button
            aria-label={filled(label) ? label : undefined}
            title={filled(label) ? label : undefined}
            {...rest}
            ref={ref}
            type="button"
            data-slot="select-action"
            aria-expanded={panel ? opened : undefined}
            disabled={select?.disabled || disabled}
            className={cx(selectActionClass(config), opened && SELECT_ACTION_ON, className)}
            onClick={(event) => {
                if (panel) {
                    event.stopPropagation();
                    select?.engine.togglePanel(panel);
                }
                onClick?.(event);
            }}
        >
            {withIcon(drawn, SELECT_ACTION_ICON_CLASS, 'icon')}
            {children}
        </button>
    );
});

/** <neura::select.option-action>: a small button in an option's `suffix`, an ellipsis by default. */
export const SelectOptionAction = forwardRef<HTMLButtonElement, SelectButtonProps>(function SelectOptionAction({ panel, label, icon, className, children, onClick, ...rest }, ref) {
    const select = useContext(SelectContext);

    return (
        <button
            aria-label={filled(label) ? label : undefined}
            title={filled(label) ? label : undefined}
            {...rest}
            ref={ref}
            type="button"
            data-slot="option-action"
            className={cx(SELECT_OPTION_ACTION_CLASS, className)}
            onClick={(event) => {
                if (panel) {
                    event.stopPropagation();
                    select?.engine.openPanel(panel);
                }
                onClick?.(event);
            }}
        >
            {icon === undefined ? <EllipsisMiniIcon className="size-4" data-slot="icon" /> : withIcon(icon, 'size-4', 'icon')}
            {children}
        </button>
    );
});

export interface SelectPanelProps extends HTMLAttributes<HTMLDivElement> {
    /** What a `panel` names. */
    name: string;
    heading?: ReactNode;
    /** The button back to the list. */
    back?: boolean;
    backLabel?: string | null;
}

/** <neura::select.panel>: takes the list's place in the popup while its name is the one opened. */
export const SelectPanel = forwardRef<HTMLDivElement, SelectPanelProps>(function SelectPanel({ name, heading, back = true, backLabel, className, style, children, ...rest }, ref) {
    const { t } = useNeuraKit();
    const select = useContext(SelectContext);
    const panel = useRef<HTMLDivElement>(null);
    const { mounted, stage, held } = useSwap(select?.engine.state.activePanel === name, panel);
    const words = backLabel ?? ucfirst(t('back'));

    // Its transition holds the select's $nextTick as it starts.
    const [hold] = useState<{ held: Held }>(() => ({ held }));
    hold.held = held;
    const holds = select?.holds;
    useIsomorphicLayoutEffect(() => {
        holds?.add(hold);
        return () => void holds?.delete(hold);
    }, [holds, hold]);

    return (
        <div {...rest} ref={mergeRefs(ref, panel)} data-slot="select-panel" data-panel={name} className={cx(SELECT_PANEL_CLASS, className, transitionClasses(stage, SELECT_PANEL_MOTION))} style={{ ...style, ...(mounted ? {} : HIDDEN) }}>
            {back || filled(heading) ? (
                <div className={SELECT_PANEL_HEAD_CLASS}>
                    {back ? (
                        <button
                            type="button"
                            data-slot="select-panel-back"
                            className={SELECT_BACK_CLASS}
                            aria-label={words}
                            title={words}
                            onClick={(event) => {
                                event.stopPropagation();
                                select?.engine.backPanel();
                            }}
                        >
                            <ChevronMiniIcon to="left" className="size-4" data-slot="icon" />
                        </button>
                    ) : null}
                    <span className={selectHeadingClass(filled(heading))}>{heading ?? words}</span>
                </div>
            ) : null}
            <div className={SELECT_PANEL_BODY_CLASS}>{children}</div>
        </div>
    );
});
