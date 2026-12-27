import { forwardRef, useEffect, useId, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import {
    composing,
    createFilters,
    FILTERS_CLASSES,
    FILTERS_EVENODD,
    FILTERS_ICONS,
    filtersKeyed,
    filtersSettings,
    type FiltersField as Field,
    type FiltersFieldConfig,
    type FiltersFilter,
    type FiltersIcon,
    type FiltersInput,
    type FiltersMachine,
    type FiltersOption as Option,
    type FiltersSettings,
} from '../../shared/src/filters';
import { menuClass } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { withIcon } from './icon';
import { FunnelIcon } from './icons';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { Shown, useShown } from './shown';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::filters> in React: a bar of filters, each a chip (a field, an operator, its values),
 * an Add button whose menu lists the fields, then a field's options, and Clear all. The value
 * is the view's, ids and all; `onChange` hears each change the user makes, as the view's
 * `filters-changed` event (sent too) does. See shared/src/filters.ts for where it parts from
 * the view.
 */

export type { FiltersFilter, FiltersInput };

/** An option of a field; its icon, any element. */
export interface FiltersOption extends Omit<Option, 'icon'> {
    icon?: ReactNode;
}

/** A field to filter by; `key` alone will do (a select, its label the key's). */
export interface FiltersField extends Omit<Field, 'icon' | 'options'> {
    icon?: ReactNode;
    options?: FiltersOption[] | null;
}

export interface FiltersProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'color'> {
    /** The filters, `{ id, field, operator, values }` each. */
    value?: FiltersInput[] | null;
    /** The filters to start with, without `value`. */
    defaultValue?: FiltersInput[] | null;
    /** The user added, changed or removed a filter: all of them. */
    onChange?: (filters: FiltersFilter[]) => void;
    fields?: FiltersField[];
    /** The Add button's word; "Filter" by default. */
    label?: ReactNode;
    /** What opens the menu, in the Add button's place. */
    trigger?: ReactNode;
    /** The search over the fields; on by default. */
    showSearch?: boolean;
    /** Several filters of one field; on by default. */
    allowMultiple?: boolean;
    /** Clear all, once there is a filter; on by default. */
    showClear?: boolean;
    disabled?: boolean;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    variant?: 'default' | 'solid' | 'card' | 'minimal' | (string & {});
    /** The two buttons' color. */
    color?: string;
    rounded?: string;
    shadow?: string;
    /** A hidden input holding the filters as JSON, for a form. */
    name?: string;
}

const HIDDEN: CSSProperties = { display: 'none' };
const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
/** React asks a field given a value for its `onChange`: `onInput` answers. */
const ignore = (event: { stopPropagation(): void }) => event.stopPropagation();
const valueKey = (value: unknown) => `${typeof value}:${String(value)}`;

const SVG = { 'data-slot': 'icon', xmlns: 'http://www.w3.org/2000/svg', width: '16', height: '16', viewBox: '0 0 16 16', fill: 'currentColor' } as const;

function Icon({ name, className, when = true }: { name: FiltersIcon; className: string; when?: boolean }) {
    const rule = FILTERS_EVENODD.includes(name) ? 'evenodd' : undefined;

    return (
        <Shown as="svg" when={when} {...SVG} className={className}>
            <path fillRule={rule} clipRule={rule} d={FILTERS_ICONS[name]} />
        </Shown>
    );
}

interface DrawProps {
    m: FiltersMachine;
    s: FiltersSettings;
    /** Holds a chip's menu, by its key. */
    panel: (key: string) => (el: HTMLDivElement | null) => void;
}

export const Filters = forwardRef<HTMLDivElement, FiltersProps>(function Filters(
    { value, defaultValue, onChange, fields, label, trigger, showSearch, allowMultiple, showClear, disabled, size, variant, color, rounded, shadow, name, className, style, onKeyDown, ...rest },
    ref,
) {
    const { t, config, button } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    const panels = useRef(new Map<string, HTMLDivElement>());
    const queue = useRef<Array<[() => void, boolean]>>([]);
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const seed = useId();
    const s = filtersSettings({ fields, label, showSearch, allowMultiple, showClear, disabled, size, variant, color, rounded, shadow }, t, config, button.size);
    const [m] = useState<FiltersMachine>(() =>
        createFilters(s.machine, value !== undefined ? value : defaultValue, seed, {
            root: () => root.current,
            menu: () => menu.current,
            panel: (key) => panels.current.get(key) ?? null,
            render: () => live.current && redraw(),
            after: (fn, hold = false) => {
                queue.current.push([fn, hold]);
                if (live.current) redraw();
            },
            emit: (filters) => root.current?.dispatchEvent(new CustomEvent('filters-changed', { detail: { filters }, bubbles: true, composed: true, cancelable: true })),
            changed: (filters) => handlers.current.onChange?.(filters),
        }),
    );
    m.configure(s.machine);

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        m.attach();
        return () => {
            live.current = false;
            queue.current = [];
            m.destroy();
        };
    }, [m]);
    useIsomorphicLayoutEffect(() => {
        if (value !== undefined) m.receive(value);
    }, [value]);

    const { mounted, stage, held } = useMenuPresence(m.open === 'menu', menu);
    useIsomorphicLayoutEffect(() => {
        for (const [fn, hold] of queue.current.splice(0)) if (!hold || !held(fn)) fn();
    });

    // A press outside the open menu shuts it, as x-on:click.outside does: not one that changed
    // which menu is open (a menu's button), nor one inside it, nor while it is not drawn.
    useEffect(() => {
        const doc = root.current?.ownerDocument;
        if (!doc) return;
        let before: string | null = null;
        const note = () => {
            before = m.open;
        };
        const outside = (event: MouseEvent) => {
            const key = before;
            before = null;
            if (key === null || m.open !== key) return;
            const panel = key === 'menu' ? menu.current : panels.current.get(key);
            const target = event.target as Node | null;
            if (!panel || !target || panel.contains(target) || !target.isConnected) return;
            if (panel.offsetWidth < 1 && panel.offsetHeight < 1) return;
            m.close();
        };
        doc.addEventListener('click', note, true);
        doc.addEventListener('click', outside);
        return () => {
            doc.removeEventListener('click', note, true);
            doc.removeEventListener('click', outside);
        };
    }, [m]);

    const draw: DrawProps = {
        m,
        s,
        panel: (key) => (el) => {
            if (el) panels.current.set(key, el);
            else panels.current.delete(key);
        },
    };

    return (
        <div
            {...rest}
            ref={mergeRefs(ref, root)}
            className={cx(s.classes.root, className)}
            style={{ '--nk-filter-round': s.radius, ...style } as CSSProperties}
            onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
                onKeyDown?.(event);
                if (event.key === 'Escape' && !composing(event.nativeEvent) && m.escape()) event.stopPropagation();
            }}
        >
            {name ? <input type="hidden" name={name} value={JSON.stringify(m.filters)} /> : null}
            {m.filters.map((filter) => (
                <Chip key={filter.id} {...draw} filter={filter} />
            ))}

            <Shown as="div" when={m.showAdd} className="relative">
                {trigger !== undefined && trigger !== null ? (
                    <div onClick={() => m.toggleMenu()}>{trigger}</div>
                ) : (
                    <Button variant="outline" {...s.button} icon={<FunnelIcon variant={s.funnel} />} disabled={s.disabled} onClick={() => m.toggleMenu()}>
                        {s.label as ReactNode}
                    </Button>
                )}
                <div ref={menu} className={menuClass(s.classes.menu, stage)} data-side="bottom" data-align="start" style={mounted ? undefined : HIDDEN}>
                    <FieldList {...draw} />
                    {m.fields.map((field, index) => (field.options.length ? <Drill key={index} {...draw} field={field} /> : null))}
                </div>
            </Shown>

            {s.showClear ? <Clear m={m} s={s} /> : null}
        </div>
    );
});

/** Clear all, under its x-show. */
function Clear({ m, s }: { m: FiltersMachine; s: FiltersSettings }) {
    return (
        <Button {...useShown<HTMLElement>(m.filters.length > 0)} variant="ghost" {...s.button} disabled={s.disabled} onClick={() => m.clearAll()}>
            {s.clearLabel}
        </Button>
    );
}

/** The Add menu's first step: the search and the fields. */
function FieldList({ m, s }: DrawProps) {
    const c = s.classes;

    return (
        <Shown as="div" when={m.menuField === null}>
            {m.showSearch ? (
                <input
                    type="text"
                    className={c.search}
                    placeholder={s.words.fields}
                    value={m.menuSearch}
                    onChange={(event) => {
                        event.stopPropagation();
                        m.search(event.currentTarget.value);
                    }}
                    onKeyDown={(event) => m.searchKey({ key: event.key, isComposing: event.nativeEvent.isComposing, keyCode: event.keyCode, preventDefault: () => event.preventDefault() })}
                />
            ) : null}
            {m.fields.map((field, index) => (
                <Shown
                    key={index}
                    as="button"
                    when={m.fieldSelectable(field.key)}
                    type="button"
                    className={cx(c.item, m.highlighted === field.key && 'bg-hover')}
                    onMouseEnter={() => m.highlight(field.key)}
                    onClick={() => m.chooseField(field.key)}
                >
                    {field.icon ? withIcon(field.icon as ReactNode, FILTERS_CLASSES.optionIcon, 'icon') : null}
                    <span className="grow">{field.label}</span>
                    {field.options.length ? <Icon name="chevron-right" className={FILTERS_CLASSES.more} /> : null}
                </Shown>
            ))}
            <Shown as="div" when={!m.visibleKeys.length} className={FILTERS_CLASSES.none}>
                {s.words.none}
            </Shown>
        </Shown>
    );
}

/** The Add menu's second step: a field's options. */
function Drill({ m, s, field }: DrawProps & { field: FiltersFieldConfig }) {
    return (
        <Shown as="div" when={m.menuField === field.key}>
            <div className={FILTERS_CLASSES.head}>
                <button type="button" className={FILTERS_CLASSES.back} aria-label={s.words.back} onClick={() => m.back()}>
                    <Icon name="chevron-left" className="size-3.5" />
                </button>
                <span className={FILTERS_CLASSES.title}>{field.label}</span>
            </div>
            <OptionSearch m={m} s={s} field={field} />
            <Options m={m} s={s} field={field} checked={(value) => m.menuChecked(field.key, value)} pick={(value) => m.toggleMenuOption(field.key, value)} />
        </Shown>
    );
}

function OptionSearch({ m, s, field }: { m: FiltersMachine; s: FiltersSettings; field: FiltersFieldConfig }) {
    if (!field.searchable) return null;

    return (
        <input
            type="text"
            className={s.classes.search}
            placeholder={s.words.search}
            value={m.valueSearch}
            onChange={(event) => {
                event.stopPropagation();
                m.searchOptions(event.currentTarget.value);
            }}
        />
    );
}

/** A field's options: boxes for a multiselect; one's check only in a chip (`marked`). */
function Options({ m, s, field, checked, pick, marked = false }: { m: FiltersMachine; s: FiltersSettings; field: FiltersFieldConfig; checked: (value: unknown) => boolean; pick: (value: unknown) => void; marked?: boolean }) {
    const boxes = field.type === 'multiselect';

    return (
        <div className={FILTERS_CLASSES.list}>
            {field.options.map((option, index) => {
                const on = checked(option.value);
                return (
                    <Shown key={index} as="button" when={m.optionMatches(option.label)} type="button" className={s.classes.item} onClick={() => pick(option.value)}>
                        {boxes ? (
                            <span className={s.classes.checkbox} data-checked={on ? 'true' : undefined}>
                                <Icon name="check" className={FILTERS_CLASSES.tick} when={on} />
                            </span>
                        ) : null}
                        {option.color ? <span className={FILTERS_CLASSES.dot} style={{ backgroundColor: option.color }} /> : option.icon ? withIcon(option.icon as ReactNode, FILTERS_CLASSES.optionIcon, 'icon') : null}
                        <span className="grow">{option.label}</span>
                        {marked && !boxes ? <Icon name="check" className={cx(FILTERS_CLASSES.check, on ? 'visible' : 'invisible')} /> : null}
                    </Shown>
                );
            })}
        </div>
    );
}

/** A filter: its field, its operator and its values, each menu under its own button. */
function Chip({ m, s, panel, filter }: DrawProps & { filter: FiltersFilter }) {
    const c = s.classes;
    const field = m.config(filter);
    const mine = m.fields.filter((one) => one.key === filter.field);
    const operatorKey = `op:${filter.id}`;
    const valueOf = `val:${filter.id}`;
    const operators = useRef<HTMLDivElement>(null);
    const values = useRef<HTMLDivElement>(null);
    const [refs] = useState(() => [mergeRefs(operators, panel(operatorKey)), mergeRefs(values, panel(valueOf))]);
    const operatorMenu = useMenuPresence(m.open === operatorKey, operators);
    const valueMenu = useMenuPresence(m.open === valueOf, values);
    const typed = m.isTyped(filter);
    const valued = m.showValue(filter);
    const dot = m.dotColor(filter);

    return (
        <div className={c.chip}>
            <div className={c.field}>
                {m.fields.map((one, index) =>
                    one.icon ? (
                        <Shown key={index} as="span" when={one.key === filter.field}>
                            {withIcon(one.icon as ReactNode, c.fieldIcon, 'icon')}
                        </Shown>
                    ) : null,
                )}
                <span>{m.label(filter)}</span>
            </div>

            <div className="relative flex items-stretch">
                <button type="button" className={c.operator} disabled={m.isDisabled} onClick={() => m.togglePanel(operatorKey)}>
                    <span className={FILTERS_CLASSES.grid}>
                        {mine.map((one, index) => (
                            <span key={index} className={FILTERS_CLASSES.ghost} aria-hidden="true">
                                {one.operators.map((operator, position) => (
                                    <span key={position} className={FILTERS_CLASSES.cell}>
                                        {m.operatorLabel(operator)}
                                    </span>
                                ))}
                            </span>
                        ))}
                        <span className={FILTERS_CLASSES.cell}>{m.operatorLabel(filter.operator)}</span>
                    </span>
                </button>
                <div ref={refs[0]} className={menuClass(c.panel, operatorMenu.stage)} data-side="bottom" data-align="start" style={operatorMenu.mounted ? undefined : HIDDEN}>
                    {filtersKeyed(field?.operators ?? [], String).map(([key, operator]) => (
                        <button key={key} type="button" className={c.operatorItem} onClick={() => m.setOperator(filter, operator)}>
                            <span>{m.operatorLabel(operator)}</span>
                            <Icon name="check" className={cx(FILTERS_CLASSES.check, filter.operator === operator ? 'visible' : 'invisible')} />
                        </button>
                    ))}
                </div>
            </div>

            <div className="relative flex min-w-0 items-stretch">
                <Shown
                    as="input"
                    when={valued && typed}
                    type={field?.type === 'number' ? 'number' : 'text'}
                    step="any"
                    className={c.input}
                    data-filter-input={filter.id}
                    aria-label={m.label(filter)}
                    placeholder={field?.placeholder ?? ''}
                    disabled={m.isDisabled}
                    value={text(filter.values[0])}
                    // `input`, not `change`: React drops a change that leaves the value as it was (a number
                    // written badly, '' again), which the view sends.
                    onInput={(event: { stopPropagation(): void; currentTarget: HTMLInputElement }) => {
                        event.stopPropagation();
                        m.type(filter, event.currentTarget.value);
                    }}
                    onChange={ignore}
                    onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => event.key === 'Enter' && !composing(event.nativeEvent) && event.currentTarget.blur()}
                />
                <Shown as="span" when={!valued && typed} className={c.dash}>
                    —
                </Shown>
                <Shown as="button" when={!typed} type="button" className={c.value} disabled={m.isDisabled || !valued} onClick={() => valued && m.togglePanel(valueOf)}>
                    <span className={FILTERS_CLASSES.valueGrid}>
                        {mine.map((one, index) =>
                            one.measures.length ? (
                                <span key={index} className={FILTERS_CLASSES.ghost} aria-hidden="true">
                                    {one.measures.map((measure, position) => (
                                        <span key={position} className={c.measure}>
                                            {one.hasSwatch ? <span className="size-2 shrink-0" /> : null}
                                            <span>{measure}</span>
                                        </span>
                                    ))}
                                </span>
                            ) : null,
                        )}
                        <span className={c.measure}>
                            {field?.hasSwatch ? <span className={cx(FILTERS_CLASSES.dot, !dot && 'invisible')} style={dot ? { backgroundColor: dot } : undefined} /> : null}
                            <span>{valued ? m.valueLabel(filter) : '—'}</span>
                        </span>
                    </span>
                </Shown>

                <div ref={refs[1]} className={menuClass(c.valuePanel, valueMenu.stage)} data-side="bottom" data-align="start" style={valueMenu.mounted ? undefined : HIDDEN}>
                    {m.fields.map((one, index) =>
                        one.type === 'tags' ? (
                            <Shown key={index} as="div" when={one.key === filter.field}>
                                <input
                                    type="text"
                                    className={c.search}
                                    placeholder={one.placeholder ?? s.words.addValue}
                                    data-filter-tags={filter.id}
                                    onInput={(event) => event.stopPropagation()}
                                    onKeyDown={(event) => m.tagKey(filter, { key: event.key, isComposing: event.nativeEvent.isComposing, keyCode: event.keyCode, preventDefault: () => event.preventDefault() }, event.currentTarget)}
                                    onPaste={(event) => {
                                        event.preventDefault();
                                        m.addTags(filter, event.clipboardData.getData('text'));
                                    }}
                                />
                                <div className={FILTERS_CLASSES.list}>
                                    {filtersKeyed(filter.values, valueKey).map(([key, tag]) => (
                                        <div key={key} className={c.tag}>
                                            <span className="min-w-0 truncate">{text(tag)}</span>
                                            <button type="button" className={FILTERS_CLASSES.tagRemove} aria-label={s.words.remove(text(tag))} onClick={() => m.removeTag(filter, tag)}>
                                                <Icon name="x-mark" className="size-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </Shown>
                        ) : one.options.length ? (
                            <Shown key={index} as="div" when={one.key === filter.field}>
                                <OptionSearch m={m} s={s} field={one} />
                                <Options m={m} s={s} field={one} marked checked={(value) => filter.values.includes(value)} pick={(value) => m.toggleValue(filter, value)} />
                            </Shown>
                        ) : null,
                    )}
                </div>
            </div>

            <button type="button" className={c.remove} disabled={m.isDisabled} aria-label={s.words.removeFilter(m.label(filter))} onClick={() => m.remove(filter.id)}>
                <Icon name="x-mark" className={c.removeIcon} />
            </button>
        </div>
    );
}
