import { forwardRef, useEffect, useId, useReducer, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type HTMLAttributes, type ReactNode } from 'react';
import {
    RULE_BUILDER_ICONS,
    ruleBuilderMachine,
    ruleBuilderSettings,
    type RuleBuilderAction,
    type RuleBuilderActionNode,
    type RuleBuilderCombinator,
    type RuleBuilderField,
    type RuleBuilderGroup,
    type RuleBuilderIcon,
    type RuleBuilderMachine,
    type RuleBuilderRule,
    type RuleBuilderValue,
} from '../../shared/src/rule-builder';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::rule-builder>: WHEN, rules and groups of rules joined by "and" or "or", and THEN,
 * the actions to run if they hold and if they do not. The value is the view's, ids and all;
 * `onChange` hears each change the user makes, as the view's `rule-builder-changed` event
 * (sent too) does. See shared/src/rule-builder.ts for where it parts from the view.
 */

export type { RuleBuilderAction, RuleBuilderActionNode, RuleBuilderCombinator, RuleBuilderField, RuleBuilderGroup, RuleBuilderRule, RuleBuilderValue };

export interface RuleBuilderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
    value?: RuleBuilderValue | null;
    defaultValue?: RuleBuilderValue | null;
    onChange?: (value: RuleBuilderValue) => void;
    fields?: RuleBuilderField[];
    actions?: RuleBuilderAction[];
    maxDepth?: number | string | null;
    then?: boolean;
    combinators?: RuleBuilderCombinator[] | RuleBuilderCombinator;
    disabled?: boolean;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    rounded?: string;
    /** Taken as the view takes it, and drawn nowhere, as there. */
    shadow?: string;
    /** A hidden input holding the value as JSON, for a form. */
    name?: string;
}

const HIDDEN: CSSProperties = { display: 'none' };
const shownIf = (on: unknown) => (on ? undefined : HIDDEN);
/** What x-text writes: nothing for null, the text of anything else. */
const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
/** What an x-bind writes: no attribute for null, undefined or false. */
const attr = (value: unknown) => (value === null || value === undefined || value === false ? undefined : String(value));
const ICON = { 'data-slot': 'icon', stroke: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none' } as const;
const GRIP = [
    [5, 3.5],
    [11, 3.5],
    [5, 8],
    [11, 8],
    [5, 12.5],
    [11, 12.5],
];
const MENU = 'absolute start-0 top-full z-50 mt-1 min-w-44 overflow-hidden rounded-lg border border-edge bg-surface-raised p-1 shadow-lg';
const MENU_TALL = 'absolute start-0 top-full z-50 mt-1 max-h-56 min-w-44 overflow-auto rounded-lg border border-edge bg-surface-raised p-1 shadow-lg';
const MENU_PARAM = 'absolute start-0 top-full z-50 mt-1 min-w-40 overflow-hidden rounded-lg border border-edge bg-surface-raised p-1 shadow-lg';
const OPTION = 'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-start text-sm text-fg hover:bg-hover';
const FIELD = 'rounded-md border border-edge/80 bg-surface text-fg placeholder:text-fg-muted focus:outline-none focus:ring-1 focus:ring-fg/15';
const RAIL_LINE = 'pointer-events-none absolute start-1/2 top-3 bottom-0 w-px -translate-x-1/2 border-s border-dashed border-edge';
const HANDLE = 'flex size-7 cursor-grab items-center justify-center text-fg-muted/70 hover:text-fg active:cursor-grabbing';
const CHIP = 'absolute start-1/2 bottom-0 z-[1] -translate-x-1/2 translate-y-1/2 inline-flex items-center rounded-md border border-edge bg-surface px-1.5 py-0.5 text-micro font-semibold uppercase tracking-wide text-fg-muted shadow-sm';
const TRASH = 'ms-auto shrink-0 rounded-md p-1.5 text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-40';
const ADD = 'inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm text-fg-secondary hover:text-fg disabled:opacity-40';
const ADD_ROOT = 'inline-flex items-center gap-1.5 rounded-lg border border-edge bg-surface-raised px-2.5 py-1.5 text-sm text-fg hover:bg-hover disabled:opacity-40';

function Icon({ name, className, hidden = false }: { name: RuleBuilderIcon; className: string; hidden?: boolean }) {
    return (
        <svg {...ICON} className={className} style={hidden ? HIDDEN : undefined}>
            <path d={RULE_BUILDER_ICONS[name]} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

function Grip({ className }: { className: string }) {
    return (
        <svg className={`${className} pointer-events-none`} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            {GRIP.map(([cx, cy]) => (
                <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.1" />
            ))}
        </svg>
    );
}

/** Keys for values the app may repeat or write alike (1 and '1'): each drawn. */
function keyed<T>(items: T[], key: (item: T) => string): Array<[string, T]> {
    const seen = new Map<string, number>();
    return items.map((item) => {
        const base = key(item);
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        return [`${base}#${count}`, item];
    });
}
const valueKey = (value: unknown) => `${typeof value}:${String(value)}`;

type Settings = ReturnType<typeof ruleBuilderSettings>;

interface DrawProps {
    m: RuleBuilderMachine;
    s: Settings;
    menu: (key: string) => (el: HTMLDivElement | null) => void;
}

export const RuleBuilder = forwardRef<HTMLDivElement, RuleBuilderProps>(function RuleBuilder(
    { value, defaultValue, onChange, fields = [], actions = [], maxDepth = null, then = true, combinators = ['and', 'or'], disabled = false, size, rounded, shadow: _shadow, name, className, ...rest },
    ref,
) {
    const { t, config } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const menus = useRef(new Map<string, HTMLDivElement>());
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const seed = useId();
    const settings = ruleBuilderSettings({ fields, actions, maxDepth, then, combinators, disabled, size, rounded }, t, config);
    const [machine] = useState(() =>
        ruleBuilderMachine(
            settings.machine,
            value ?? defaultValue,
            seed,
            {
                emit: (next) => root.current?.dispatchEvent(new CustomEvent('rule-builder-changed', { detail: { value: next }, bubbles: true, composed: true, cancelable: true })),
                changed: (next) => handlers.current.onChange?.(next),
            },
            () => live.current && redraw(),
        ),
    );
    machine.configure(settings.machine);
    useIsomorphicLayoutEffect(() => {
        live.current = true;
        return () => {
            live.current = false;
        };
    }, []);
    useIsomorphicLayoutEffect(() => {
        if (value !== undefined) machine.receive(value);
    }, [value]);

    // A press outside the open menu shuts it, as x-on:click.outside does: not one that changed
    // which menu is open (a menu's button), nor one inside it, nor while it is not drawn.
    useEffect(() => {
        const doc = root.current?.ownerDocument;
        if (!doc) return;
        let before: string | null = null;
        const note = () => {
            before = machine.open;
        };
        const outside = (event: MouseEvent) => {
            const key = before;
            before = null;
            if (key === null || machine.open !== key) return;
            const panel = menus.current.get(key);
            const target = event.target as Node | null;
            if (!panel || !target || panel.contains(target) || !target.isConnected) return;
            if (panel.offsetWidth < 1 && panel.offsetHeight < 1) return;
            machine.closeOpen();
        };
        doc.addEventListener('click', note, true);
        doc.addEventListener('click', outside);
        return () => {
            doc.removeEventListener('click', note, true);
            doc.removeEventListener('click', outside);
        };
    }, [machine]);

    const m = machine;
    const s = settings;
    const draw: DrawProps = {
        m,
        s,
        menu: (key) => (el) => {
            if (el) menus.current.set(key, el);
            else menus.current.delete(key);
        },
    };
    const when = m.value.when;

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx('nk-rule-builder w-full text-fg', className)}>
            {name ? <input type="hidden" name={name} value={JSON.stringify(m.value)} /> : null}
            <section className="nk-rule-builder-when">
                {s.then ? (
                    <header className="mb-3">
                        <h3 className="text-sm font-heading font-semibold tracking-heading text-fg">{m.label('when')}</h3>
                    </header>
                ) : null}
                <div className="flex flex-col">
                    <Nodes {...draw} parent={when} depth={0} />
                    <div className="flex flex-wrap items-center gap-2 ps-7 pt-1">
                        <button type="button" className={ADD_ROOT} onClick={() => m.addRule(when.id)} disabled={m.isDisabled || !!when.locked}>
                            <Icon name="plus" className={s.size.icon} />
                            <span>{m.label('addRule')}</span>
                        </button>
                        {s.maxDepth > 1 ? (
                            <button type="button" className={ADD_ROOT} onClick={() => m.addGroup(when.id)} disabled={m.isDisabled || !!when.locked || !m.canAddGroup(when.id)}>
                                <Icon name="plus" className={s.size.icon} />
                                <span>{m.label('addGroup')}</span>
                            </button>
                        ) : null}
                    </div>
                </div>
            </section>
            {s.then ? (
                <section className="nk-rule-builder-then mt-8 border-t border-separator pt-6">
                    <header className="mb-4">
                        <h3 className="text-sm font-heading font-semibold tracking-heading text-fg">{m.label('then')}</h3>
                    </header>
                    <div className="flex flex-col gap-6">
                        <div>
                            <div className="mb-3 flex items-center gap-2">
                                <span className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                    <Icon name="check" className="size-3.5" />
                                </span>
                                <span className="text-sm font-medium text-fg">{m.label('ifTrue')}</span>
                            </div>
                            <Actions {...draw} branch="ifTrue" kind="then-true" />
                        </div>
                        <div>
                            <div className="mb-3 flex items-center gap-2">
                                <span className="inline-flex size-5 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                                    <Icon name="x-mark" className="size-3.5" />
                                </span>
                                <span className="text-sm font-medium text-fg">{m.label('ifFalse')}</span>
                            </div>
                            <Actions {...draw} branch="ifFalse" kind="then-false" />
                        </div>
                    </div>
                </section>
            ) : null}
        </div>
    );
});

/** A menu: its button, and the panel x-show draws while it is the open one. */
function Menu({ m, menu, id, button, disabled, panel = MENU, children, label }: DrawProps & { id: string; button: string; disabled: boolean; panel?: string; children: ReactNode; label: ReactNode }) {
    return (
        <div className="relative">
            <button type="button" className={button} onClick={() => m.toggleOpen(id)} disabled={disabled}>
                {label}
            </button>
            <div ref={menu(id)} style={shownIf(m.open === id)} className={panel}>
                {children}
            </div>
        </div>
    );
}

function Option({ onClick, on, children }: { onClick: () => void; on: boolean; children: ReactNode }) {
    return (
        <button type="button" className={OPTION} onClick={onClick}>
            <span>{children}</span>
            <Icon name="check" className="ms-auto size-3.5" hidden={!on} />
        </button>
    );
}

function Chevron() {
    return <Icon name="chevron-down" className="size-3 text-fg-muted" />;
}

function Nodes({ parent, depth, ...draw }: DrawProps & { parent: RuleBuilderGroup; depth: number }) {
    const { m, s } = draw;
    const items = parent.children;
    return (
        <>
            {items.map((item, index) => {
                const last = index >= items.length - 1;
                return (
                    <div
                        key={item.id}
                        className={cx('relative flex gap-2', m.isDragging(item.id) && 'opacity-50', m.isDragOver(item.id) && 'rounded-xl ring-1 ring-fg/20')}
                        onDragEnter={(event) => m.dragOver('when', parent.id, item.id, event)}
                        onDragOver={(event) => m.dragOver('when', parent.id, item.id, event)}
                        onDrop={(event) => m.drop('when', parent.id, item.id, event)}
                    >
                        <div className={`${s.size.rail} relative flex shrink-0 flex-col items-center self-stretch`}>
                            <div className={RAIL_LINE} style={shownIf(!last)} aria-hidden="true"></div>
                            <div className="relative z-[1] mt-2 flex size-7 items-center justify-center">
                                <span className="text-fg-muted" style={shownIf(item.locked)} title={attr(m.label('lockedCondition'))}>
                                    <Icon name="lock-closed" className={s.size.icon} />
                                </span>
                                <div
                                    className={HANDLE}
                                    role="button"
                                    draggable="true"
                                    style={shownIf(!item.locked && !m.isDisabled)}
                                    onDragStart={(event: DragEvent) => m.dragStart('when', parent.id, item.id, event)}
                                    onDragEnd={() => m.dragEnd()}
                                    title={attr(m.label('dragToReorder'))}
                                >
                                    <Grip className={s.size.icon} />
                                </div>
                            </div>
                            <button
                                type="button"
                                className={cx('absolute start-1/2 bottom-0 z-[1] -translate-x-1/2 translate-y-1/2 inline-flex items-center rounded-md border border-edge bg-surface px-1.5 py-0.5 text-micro font-semibold uppercase tracking-wide text-fg-muted shadow-sm hover:bg-hover hover:text-fg disabled:opacity-50', m.combinatorFixed() && 'pointer-events-none')}
                                style={shownIf(!last)}
                                onClick={() => m.toggleCombinator(parent.id)}
                                disabled={m.isDisabled || !!parent.locked}
                                title={m.combinatorFixed() ? undefined : attr(m.label('toggleCombinator'))}
                            >
                                {parent.combinator === 'or' ? m.label('or') : m.label('and')}
                            </button>
                        </div>
                        <div className="min-w-0 flex-1 pb-5">
                            {item.kind === 'rule' ? <Rule {...draw} item={item} /> : null}
                            {item.kind === 'group' ? <Group {...draw} item={item} depth={depth} /> : null}
                        </div>
                    </div>
                );
            })}
        </>
    );
}

function Rule({ item, ...draw }: DrawProps & { item: RuleBuilderRule }) {
    const { m, s } = draw;
    const config = m.fieldConfig(item.field);
    const type = config?.type;
    const operators = m.operatorsFor(item.field);
    const options = m.optionsFor(item.field);
    const needs = m.needsValue(item.operator);
    const many = m.isListOperator(item.operator);
    const first = text(item.values[0] ?? '');
    const typed = (event: ChangeEvent<HTMLInputElement>) => {
        event.stopPropagation();
        m.typeValue(item.id, event.target.value);
    };
    const chosen = item.values.length ? m.optionLabel(item.field, item.values[0]) : m.label('selectValue');
    return (
        <div>
            <div className={`${s.size.row} flex flex-wrap items-center gap-x-1.5 rounded-xl border border-edge/70 bg-surface-raised/60 text-sm text-fg`} style={shownIf(item.locked)}>
                <span className="font-medium">{text(config?.label ?? item.field)}</span>
                <span className="text-fg-muted">{m.operatorLabel(item.operator)}</span>
                <span className="font-medium">{item.values.map((v) => m.optionLabel(item.field, v)).join(', ')}</span>
            </div>
            <div className={`${s.size.row} flex flex-wrap items-center gap-1.5 rounded-xl border border-edge/70 bg-surface-raised/40`} style={shownIf(!item.locked)}>
                <Menu
                    {...draw}
                    id={`field-${item.id}`}
                    button={s.classes.pill}
                    disabled={m.isDisabled || m.fieldsList.length === 0}
                    label={
                        <>
                            <span>{text(config?.label ?? m.label('selectField'))}</span>
                            <Chevron />
                        </>
                    }
                >
                    {m.fieldsList.map((field, index) => (
                        <Option key={index} onClick={() => m.pickField(item.id, field.key)} on={item.field === field.key}>
                            {text(field.label)}
                        </Option>
                    ))}
                </Menu>
                {operators.length < 2 ? <span className={s.classes.ghostText}>{m.operatorLabel(item.operator)}</span> : null}
                {operators.length > 1 ? (
                    <Menu
                        {...draw}
                        id={`op-${item.id}`}
                        button={s.classes.ghostPill}
                        disabled={m.isDisabled}
                        label={
                            <>
                                <span>{m.operatorLabel(item.operator)}</span>
                                <Chevron />
                            </>
                        }
                    >
                        {operators.map((op, index) => (
                            <Option key={index} onClick={() => m.pickOperator(item.id, op as string)} on={item.operator === op}>
                                {m.operatorLabel(op)}
                            </Option>
                        ))}
                    </Menu>
                ) : null}
                {needs && !many && config && type === 'text' ? (
                    <input type="text" className={`${s.size.control} min-w-28 ${FIELD}`} aria-label={attr(config.label)} placeholder={attr(config?.placeholder || m.label('selectValue'))} value={first} onChange={typed} disabled={m.isDisabled} />
                ) : null}
                {needs && !many && config && type === 'number' ? (
                    <input type="number" step="any" inputMode="decimal" className={`${s.size.control} min-w-24 ${FIELD}`} aria-label={attr(config.label)} placeholder={attr(config?.placeholder || m.label('selectValue'))} value={first} onChange={typed} disabled={m.isDisabled} />
                ) : null}
                {needs && config && type === 'date' ? <input type="date" className={`${s.size.control} min-w-36 ${FIELD}`} aria-label={attr(config.label)} value={first} onChange={typed} disabled={m.isDisabled} /> : null}
                {many && (type === 'text' || type === 'number') ? <FreeList {...draw} item={item} number={type === 'number'} placeholder={attr(config?.placeholder || m.label('addValue'))} /> : null}
                {needs && type === 'select' && options.length < 2 ? <span className={s.classes.staticValue}>{chosen}</span> : null}
                {needs && type === 'select' && options.length > 1 ? (
                    <Menu
                        {...draw}
                        id={`val-${item.id}`}
                        button={s.classes.pill}
                        disabled={m.isDisabled}
                        panel={MENU_TALL}
                        label={
                            <>
                                <span>{chosen}</span>
                                <Chevron />
                            </>
                        }
                    >
                        {options.map((option, index) => (
                            <Option key={index} onClick={() => m.pickValue(item.id, option.value)} on={item.values.includes(option.value)}>
                                {text(option.label)}
                            </Option>
                        ))}
                    </Menu>
                ) : null}
                {needs && config && type === 'multiselect' ? (
                    <div className="flex min-w-0 flex-wrap items-center gap-1">
                        {keyed(item.values, valueKey).map(([key, value]) => (
                            <Chip key={key} {...draw} item={item} value={value}>
                                {m.optionLabel(item.field, value)}
                            </Chip>
                        ))}
                        <div className="relative" style={shownIf(options.length > 0)}>
                            <button
                                type="button"
                                className={`${s.size.chip} inline-flex items-center justify-center rounded-md border border-dashed border-edge text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-40`}
                                onClick={() => m.toggleOpen(`multi-${item.id}`)}
                                aria-label={m.label('selectValue')}
                                aria-expanded={m.open === `multi-${item.id}`}
                                disabled={m.isDisabled}
                            >
                                <Icon name="plus" className="size-3" />
                            </button>
                            <div ref={draw.menu(`multi-${item.id}`)} style={shownIf(m.open === `multi-${item.id}`)} className={MENU_TALL}>
                                {options.map((option, index) => {
                                    const on = item.values.includes(option.value);
                                    return (
                                        <button key={index} type="button" className={OPTION} onClick={() => m.toggleMultiValue(item.id, option.value)}>
                                            <span className={cx('flex size-4 shrink-0 items-center justify-center rounded border border-edge', on ? 'bg-fg text-surface border-fg' : 'bg-surface')}>
                                                <Icon name="check" className="size-2.5" hidden={!on} />
                                            </span>
                                            <span>{text(option.label)}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                ) : null}
                <button type="button" className={TRASH} onClick={() => m.removeNode(item.id)} disabled={m.isDisabled} title={attr(m.label('removeRule'))}>
                    <Icon name="trash" className={s.size.icon} />
                </button>
            </div>
        </div>
    );
}

function Chip({ item, value, children, ...draw }: DrawProps & { item: RuleBuilderRule; value: unknown; children: string }) {
    const { m, s } = draw;
    return (
        <span className={`${s.size.chip} inline-flex items-center rounded-md border border-edge/80 bg-surface text-fg`}>
            <span>{children}</span>
            <button type="button" className="ms-0.5 text-fg-muted hover:text-fg disabled:opacity-40" onClick={() => m.removeMultiValue(item.id, value)} disabled={m.isDisabled} aria-label={m.label('removeValue', { value: children })}>
                <Icon name="x-mark" className="size-3" />
            </button>
        </span>
    );
}

/** A free list of values (is any of…) for a text or number field: chips, and a field to type more. */
function FreeList({ item, number, placeholder, ...draw }: DrawProps & { item: RuleBuilderRule; number: boolean; placeholder: string | undefined }) {
    const { m, s } = draw;
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-1">
            {keyed(item.values, valueKey).map(([key, value]) => (
                <Chip key={key} {...draw} item={item} value={value}>
                    {text(value)}
                </Chip>
            ))}
            <input
                type={number ? 'number' : 'text'}
                step="any"
                className={`${s.size.control} min-w-28 rounded-md border border-dashed border-edge bg-surface text-fg placeholder:text-fg-muted focus:border-solid focus:outline-none focus:ring-1 focus:ring-fg/15`}
                placeholder={placeholder}
                value={m.chipDraft[item.id] ?? ''}
                onChange={(event) => {
                    event.stopPropagation();
                    m.draft(item.id, event.target.value);
                }}
                onKeyDown={(event) => {
                    const input = event.currentTarget;
                    if (m.listKey(item.id, event.key, input.value)) {
                        event.preventDefault();
                        input.value = '';
                    }
                }}
                onBlur={(event) => {
                    m.addListValues(item.id, event.target.value);
                    event.target.value = '';
                }}
                onPaste={(event) => {
                    event.preventDefault();
                    m.addListValues(item.id, event.clipboardData.getData('text'));
                    event.currentTarget.value = '';
                }}
                disabled={m.isDisabled}
            />
        </div>
    );
}

function Group({ item, depth, ...draw }: DrawProps & { item: RuleBuilderGroup; depth: number }) {
    const { m, s } = draw;
    return (
        <div className={`rounded-2xl border border-edge/80 bg-surface-inset/80 p-3 ${s.rounded}`}>
            <div className="mb-3 flex items-center gap-2">
                <button
                    type="button"
                    className={cx('inline-flex items-center gap-1 rounded-md border border-edge bg-surface px-2 py-1 text-xs font-semibold text-fg hover:bg-hover disabled:opacity-50', m.combinatorFixed() && 'pointer-events-none')}
                    onClick={() => m.toggleCombinator(item.id)}
                    disabled={m.isDisabled || !!item.locked}
                    title={m.combinatorFixed() ? undefined : attr(m.label('toggleCombinator'))}
                >
                    <span>{item.combinator === 'or' ? m.label('or') : m.label('and')}</span>
                    <Icon name="chevron-down" className="size-3 text-fg-muted" hidden={m.combinatorFixed()} />
                </button>
                <span className="text-xs text-fg-muted">{m.label('groupLabel', { count: m.countConditions(item) })}</span>
                <button type="button" className="ms-auto rounded-md p-1.5 text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-40" onClick={() => m.removeNode(item.id)} disabled={m.isDisabled || !!item.locked} title={attr(m.label('removeGroup'))}>
                    <Icon name="trash" className={s.size.icon} />
                </button>
            </div>
            <div className="flex flex-col">
                {depth + 1 < s.maxDepth ? <Nodes {...draw} parent={item} depth={depth + 1} /> : null}
                <div className="ps-7 pt-0.5">
                    <button type="button" className={ADD} onClick={() => m.addRule(item.id)} disabled={m.isDisabled || !!item.locked}>
                        <Icon name="plus" className={s.size.icon} />
                        <span>{m.label('addCondition')}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

function Actions({ branch, kind, ...draw }: DrawProps & { branch: 'ifTrue' | 'ifFalse'; kind: 'then-true' | 'then-false' }) {
    const { m, s } = draw;
    const items = m.value.then[branch];
    return (
        <div className="flex flex-col">
            {items.map((action, index) => {
                const last = index >= items.length - 1;
                const def = m.actionDef(action.type);
                return (
                    <div
                        key={action.id}
                        className={cx('relative flex gap-2', m.isDragging(action.id) && 'opacity-50', m.isDragOver(action.id) && 'rounded-xl ring-1 ring-fg/20')}
                        onDragEnter={(event) => m.dragOver(kind, branch, action.id, event)}
                        onDragOver={(event) => m.dragOver(kind, branch, action.id, event)}
                        onDrop={(event) => m.drop(kind, branch, action.id, event)}
                    >
                        <div className={`${s.size.rail} relative flex shrink-0 flex-col items-center self-stretch`}>
                            <div className={RAIL_LINE} style={shownIf(!last)} aria-hidden="true"></div>
                            <div className="relative z-[1] mt-2 flex size-7 items-center justify-center">
                                <div
                                    className={HANDLE}
                                    role="button"
                                    draggable="true"
                                    style={shownIf(!m.isDisabled)}
                                    onDragStart={(event: DragEvent) => m.dragStart(kind, branch, action.id, event)}
                                    onDragEnd={() => m.dragEnd()}
                                    title={attr(m.label('dragToReorder'))}
                                >
                                    <Grip className={s.size.icon} />
                                </div>
                            </div>
                            <span className={CHIP} style={shownIf(!last)}>
                                {m.label('and')}
                            </span>
                        </div>
                        <div className={`${s.size.row} mb-5 flex min-w-0 flex-1 flex-wrap items-center gap-1.5 rounded-xl border border-edge/70 bg-surface-raised/40`}>
                            <Menu
                                {...draw}
                                id={`act-${branch}-${action.id}`}
                                button={s.classes.pill}
                                disabled={m.isDisabled || m.actions.length === 0}
                                label={
                                    <>
                                        <span>{text(def?.label ?? m.label('selectAction'))}</span>
                                        <Chevron />
                                    </>
                                }
                            >
                                {m.actions.map((one, at) => (
                                    <Option key={at} onClick={() => m.pickActionType(branch, action.id, one.key)} on={action.type === one.key}>
                                        {text(one.label)}
                                    </Option>
                                ))}
                            </Menu>
                            {(def?.params ?? []).map((param, at) => {
                                const options = param.options || [];
                                const current = action.params[param.key as string];
                                return (
                                    <div key={at} className="contents">
                                        {param.type === 'text' ? (
                                            <input
                                                type="text"
                                                className={`${s.size.control} min-w-28 ${FIELD}`}
                                                placeholder={attr(param.placeholder || param.label)}
                                                value={text(current ?? '')}
                                                onChange={(event) => {
                                                    event.stopPropagation();
                                                    m.setActionParam(branch, action.id, param.key, event.target.value);
                                                }}
                                                disabled={m.isDisabled}
                                            />
                                        ) : null}
                                        {param.type === 'select' ? (
                                            <Menu
                                                {...draw}
                                                id={`param-${branch}-${action.id}-${String(param.key)}`}
                                                button={s.classes.pill}
                                                disabled={m.isDisabled || options.length === 0}
                                                panel={MENU_PARAM}
                                                label={
                                                    <>
                                                        <span>{text(options.find((o) => o.value === current)?.label || param.label)}</span>
                                                        <Chevron />
                                                    </>
                                                }
                                            >
                                                {options.map((option, i) => (
                                                    <Option key={i} onClick={() => m.setActionParam(branch, action.id, param.key, option.value, true)} on={current === option.value}>
                                                        {text(option.label)}
                                                    </Option>
                                                ))}
                                            </Menu>
                                        ) : null}
                                    </div>
                                );
                            })}
                            <button type="button" className={TRASH} onClick={() => m.removeAction(branch, action.id)} disabled={m.isDisabled} title={attr(m.label('removeAction'))}>
                                <Icon name="trash" className={s.size.icon} />
                            </button>
                        </div>
                    </div>
                );
            })}
            <div className="ps-7">
                <button type="button" className={ADD} onClick={() => m.addAction(branch)} disabled={m.isDisabled || m.actions.length === 0}>
                    <Icon name="plus" className={s.size.icon} />
                    <span>{m.label('addAction')}</span>
                </button>
            </div>
        </div>
    );
}
