import { defineComponent, h, onBeforeUnmount, onMounted, ref, useId, watch, type PropType, type VNode, type VNodeChild } from 'vue';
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
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::rule-builder> in Vue: WHEN, rules and groups of rules joined by "and" or "or", and
 * THEN, the actions to run if they hold and if they do not. `v-model` is the value, ids and all,
 * as x-model gives it; it hears each change the user makes, as the view's `rule-builder-changed`
 * event (sent too) does. See shared/src/rule-builder.ts for where it parts from the view.
 */

export type { RuleBuilderAction, RuleBuilderActionNode, RuleBuilderCombinator, RuleBuilderField, RuleBuilderGroup, RuleBuilderRule, RuleBuilderValue };

const HIDDEN = { display: 'none' };
const shownIf = (on: unknown) => (on ? undefined : HIDDEN);
/** What x-text writes: nothing for null, the text of anything else. */
const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
/** What an x-bind writes: no attribute for null, undefined or false. */
const attr = (value: unknown) => (value === null || value === undefined || value === false ? undefined : String(value));
const ICON = { 'data-slot': 'icon', stroke: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none' };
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

const icon = (name: RuleBuilderIcon, className: string, hidden = false) =>
    h('svg', { ...ICON, class: className, style: hidden ? HIDDEN : undefined }, [h('path', { d: RULE_BUILDER_ICONS[name], 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })]);
const grip = (className: string) =>
    h(
        'svg',
        { class: `${className} pointer-events-none`, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': 'true' },
        GRIP.map(([x, y]) => h('circle', { key: `${x}-${y}`, cx: x, cy: y, r: '1.1' })),
    );
const chevron = () => icon('chevron-down', 'size-3 text-fg-muted');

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
type Branch = 'ifTrue' | 'ifFalse';

export const RuleBuilder = defineComponent({
    name: 'NeuraRuleBuilder',
    inheritAttrs: false,
    props: {
        /** The value (v-model): the app's changes reach the builder. */
        modelValue: { type: Object as PropType<RuleBuilderValue | null>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: Object as PropType<RuleBuilderValue | null>, default: undefined },
        fields: { type: Array as PropType<RuleBuilderField[]>, default: () => [] },
        actions: { type: Array as PropType<RuleBuilderAction[]>, default: () => [] },
        maxDepth: { type: [Number, String] as PropType<number | string | null>, default: null },
        then: { type: Boolean, default: true },
        combinators: { type: [Array, String] as PropType<RuleBuilderCombinator[] | RuleBuilderCombinator>, default: () => ['and', 'or'] },
        disabled: { type: Boolean, default: false },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        /** Taken as the view takes it, and drawn nowhere, as there. */
        shadow: { type: String, default: undefined },
        /** A hidden input holding the value as JSON, for a form. */
        name: { type: String, default: undefined },
        /** The user changed the value. */
        onChange: { type: Function as PropType<(value: RuleBuilderValue) => void>, default: undefined },
    },
    emits: { 'update:modelValue': (value: RuleBuilderValue) => typeof value === 'object' },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const menus = new Map<string, HTMLElement>();
        const settingsOf = () =>
            ruleBuilderSettings(
                { fields: props.fields, actions: props.actions, maxDepth: props.maxDepth, then: props.then, combinators: props.combinators, disabled: props.disabled, size: props.size, rounded: props.rounded },
                kit.value.t,
                kit.value.config,
            );
        const machine = ruleBuilderMachine(
            settingsOf().machine,
            props.modelValue ?? props.defaultValue,
            useId(),
            {
                emit: (next) => root.value?.dispatchEvent(new CustomEvent('rule-builder-changed', { detail: { value: next }, bubbles: true, composed: true, cancelable: true })),
                changed: (next) => {
                    emit('update:modelValue', next);
                    props.onChange?.(next);
                },
            },
            () => version.value++,
        );
        // Deep, as x-model reads it: a value the app changes in place reaches the builder too
        // (receive() compares its JSON, so the builder's own value handed back is no news).
        watch(
            () => props.modelValue,
            (next) => {
                // The fields it comes with first: the watch runs before the render.
                machine.configure(settingsOf().machine);
                if (next !== undefined) machine.receive(next);
            },
            { deep: true },
        );

        // A press outside the open menu shuts it, as x-on:click.outside does: not one that changed
        // which menu is open (a menu's button), nor one inside it, nor while it is not drawn.
        let before: string | null = null;
        const note = () => {
            before = machine.open;
        };
        const outside = (event: MouseEvent) => {
            const key = before;
            before = null;
            if (key === null || machine.open !== key) return;
            const panel = menus.get(key);
            const target = event.target as Node | null;
            if (!panel || !target || panel.contains(target) || !target.isConnected) return;
            if (panel.offsetWidth < 1 && panel.offsetHeight < 1) return;
            machine.closeOpen();
        };
        let doc: Document | null = null;
        onMounted(() => {
            doc = root.value?.ownerDocument ?? null;
            doc?.addEventListener('click', note, true);
            doc?.addEventListener('click', outside);
        });
        onBeforeUnmount(() => {
            doc?.removeEventListener('click', note, true);
            doc?.removeEventListener('click', outside);
        });
        const menuRef = (key: string) => (el: unknown) => {
            if (el) menus.set(key, el as HTMLElement);
            else menus.delete(key);
        };

        return () => {
            void version.value;
            const s = settingsOf();
            machine.configure(s.machine);
            const m = machine;
            const when = m.value.when;
            const draw = { m, s, menuRef };

            return h('div', { ...attrs, ref: root, class: cx('nk-rule-builder w-full text-fg', attrs.class as string) }, [
                props.name ? h('input', { type: 'hidden', name: props.name, value: JSON.stringify(m.value) }) : null,
                h('section', { class: 'nk-rule-builder-when' }, [
                    s.then ? h('header', { class: 'mb-3' }, [h('h3', { class: 'text-sm font-heading font-semibold tracking-heading text-fg' }, m.label('when'))]) : null,
                    h('div', { class: 'flex flex-col' }, [
                        ...nodes(draw, when, 0),
                        h('div', { class: 'flex flex-wrap items-center gap-2 ps-7 pt-1' }, [
                            h('button', { type: 'button', class: ADD_ROOT, onClick: () => m.addRule(when.id), disabled: m.isDisabled || !!when.locked }, [icon('plus', s.size.icon), h('span', m.label('addRule'))]),
                            s.maxDepth > 1
                                ? h('button', { type: 'button', class: ADD_ROOT, onClick: () => m.addGroup(when.id), disabled: m.isDisabled || !!when.locked || !m.canAddGroup(when.id) }, [icon('plus', s.size.icon), h('span', m.label('addGroup'))])
                                : null,
                        ]),
                    ]),
                ]),
                s.then
                    ? h('section', { class: 'nk-rule-builder-then mt-8 border-t border-separator pt-6' }, [
                          h('header', { class: 'mb-4' }, [h('h3', { class: 'text-sm font-heading font-semibold tracking-heading text-fg' }, m.label('then'))]),
                          h('div', { class: 'flex flex-col gap-6' }, [
                              h('div', [
                                  h('div', { class: 'mb-3 flex items-center gap-2' }, [
                                      h('span', { class: 'inline-flex size-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' }, [icon('check', 'size-3.5')]),
                                      h('span', { class: 'text-sm font-medium text-fg' }, m.label('ifTrue')),
                                  ]),
                                  actionList(draw, 'ifTrue', 'then-true'),
                              ]),
                              h('div', [
                                  h('div', { class: 'mb-3 flex items-center gap-2' }, [
                                      h('span', { class: 'inline-flex size-5 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400' }, [icon('x-mark', 'size-3.5')]),
                                      h('span', { class: 'text-sm font-medium text-fg' }, m.label('ifFalse')),
                                  ]),
                                  actionList(draw, 'ifFalse', 'then-false'),
                              ]),
                          ]),
                      ])
                    : null,
            ]);
        };
    },
});

interface Draw {
    m: RuleBuilderMachine;
    s: Settings;
    menuRef: (key: string) => (el: unknown) => void;
}

/** A menu: its button, and the panel x-show draws while it is the open one. */
function menu(draw: Draw, id: string, button: string, disabled: boolean, label: VNodeChild[], children: VNodeChild[], panel = MENU): VNode {
    const { m } = draw;
    return h('div', { class: 'relative' }, [
        h('button', { type: 'button', class: button, onClick: () => m.toggleOpen(id), disabled }, label),
        h('div', { ref: draw.menuRef(id), style: shownIf(m.open === id), class: panel }, children),
    ]);
}

function option(onClick: () => void, on: boolean, label: unknown, key: number): VNode {
    return h('button', { key, type: 'button', class: OPTION, onClick }, [h('span', text(label)), icon('check', 'ms-auto size-3.5', !on)]);
}

function nodes(draw: Draw, parent: RuleBuilderGroup, depth: number): VNode[] {
    const { m, s } = draw;
    const items = parent.children;
    return items.map((item, index) => {
        const last = index >= items.length - 1;
        return h(
            'div',
            {
                key: item.id,
                class: cx('relative flex gap-2', m.isDragging(item.id) && 'opacity-50', m.isDragOver(item.id) && 'rounded-xl ring-1 ring-fg/20'),
                onDragenter: (event: DragEvent) => m.dragOver('when', parent.id, item.id, event),
                onDragover: (event: DragEvent) => m.dragOver('when', parent.id, item.id, event),
                onDrop: (event: DragEvent) => m.drop('when', parent.id, item.id, event),
            },
            [
                h('div', { class: `${s.size.rail} relative flex shrink-0 flex-col items-center self-stretch` }, [
                    h('div', { class: RAIL_LINE, style: shownIf(!last), 'aria-hidden': 'true' }),
                    h('div', { class: 'relative z-[1] mt-2 flex size-7 items-center justify-center' }, [
                        h('span', { class: 'text-fg-muted', style: shownIf(item.locked), title: attr(m.label('lockedCondition')) }, [icon('lock-closed', s.size.icon)]),
                        h(
                            'div',
                            {
                                class: HANDLE,
                                role: 'button',
                                draggable: 'true',
                                style: shownIf(!item.locked && !m.isDisabled),
                                onDragstart: (event: DragEvent) => m.dragStart('when', parent.id, item.id, event),
                                onDragend: () => m.dragEnd(),
                                title: attr(m.label('dragToReorder')),
                            },
                            [grip(s.size.icon)],
                        ),
                    ]),
                    h(
                        'button',
                        {
                            type: 'button',
                            class: cx(
                                'absolute start-1/2 bottom-0 z-[1] -translate-x-1/2 translate-y-1/2 inline-flex items-center rounded-md border border-edge bg-surface px-1.5 py-0.5 text-micro font-semibold uppercase tracking-wide text-fg-muted shadow-sm hover:bg-hover hover:text-fg disabled:opacity-50',
                                m.combinatorFixed() && 'pointer-events-none',
                            ),
                            style: shownIf(!last),
                            onClick: () => m.toggleCombinator(parent.id),
                            disabled: m.isDisabled || !!parent.locked,
                            title: m.combinatorFixed() ? undefined : attr(m.label('toggleCombinator')),
                        },
                        parent.combinator === 'or' ? m.label('or') : m.label('and'),
                    ),
                ]),
                h('div', { class: 'min-w-0 flex-1 pb-5' }, [item.kind === 'rule' ? rule(draw, item) : null, item.kind === 'group' ? group(draw, item, depth) : null]),
            ],
        );
    });
}

function rule(draw: Draw, item: RuleBuilderRule): VNode {
    const { m, s } = draw;
    const config = m.fieldConfig(item.field);
    const type = config?.type;
    const operators = m.operatorsFor(item.field);
    const options = m.optionsFor(item.field);
    const needs = m.needsValue(item.operator);
    const many = m.isListOperator(item.operator);
    const first = text(item.values[0] ?? '');
    const typed = (event: Event) => {
        event.stopPropagation();
        m.typeValue(item.id, (event.target as HTMLInputElement).value);
    };
    const chosen = item.values.length ? m.optionLabel(item.field, item.values[0]) : m.label('selectValue');
    const multi = `multi-${item.id}`;
    return h('div', [
        h('div', { class: `${s.size.row} flex flex-wrap items-center gap-x-1.5 rounded-xl border border-edge/70 bg-surface-raised/60 text-sm text-fg`, style: shownIf(item.locked) }, [
            h('span', { class: 'font-medium' }, text(config?.label ?? item.field)),
            h('span', { class: 'text-fg-muted' }, m.operatorLabel(item.operator)),
            h('span', { class: 'font-medium' }, item.values.map((v) => m.optionLabel(item.field, v)).join(', ')),
        ]),
        h('div', { class: `${s.size.row} flex flex-wrap items-center gap-1.5 rounded-xl border border-edge/70 bg-surface-raised/40`, style: shownIf(!item.locked) }, [
            menu(
                draw,
                `field-${item.id}`,
                s.classes.pill,
                m.isDisabled || m.fieldsList.length === 0,
                [h('span', text(config?.label ?? m.label('selectField'))), chevron()],
                m.fieldsList.map((field, index) => option(() => m.pickField(item.id, field.key), item.field === field.key, field.label, index)),
            ),
            operators.length < 2 ? h('span', { class: s.classes.ghostText }, m.operatorLabel(item.operator)) : null,
            operators.length > 1
                ? menu(
                      draw,
                      `op-${item.id}`,
                      s.classes.ghostPill,
                      m.isDisabled,
                      [h('span', m.operatorLabel(item.operator)), chevron()],
                      operators.map((op, index) => option(() => m.pickOperator(item.id, op as string), item.operator === op, m.operatorLabel(op), index)),
                  )
                : null,
            needs && !many && config && type === 'text'
                ? h('input', { type: 'text', class: `${s.size.control} min-w-28 ${FIELD}`, 'aria-label': attr(config.label), placeholder: attr(config?.placeholder || m.label('selectValue')), value: first, onInput: typed, disabled: m.isDisabled })
                : null,
            needs && !many && config && type === 'number'
                ? h('input', { type: 'number', step: 'any', inputmode: 'decimal', class: `${s.size.control} min-w-24 ${FIELD}`, 'aria-label': attr(config.label), placeholder: attr(config?.placeholder || m.label('selectValue')), value: first, onInput: typed, disabled: m.isDisabled })
                : null,
            needs && config && type === 'date' ? h('input', { type: 'date', class: `${s.size.control} min-w-36 ${FIELD}`, 'aria-label': attr(config.label), value: first, onInput: typed, disabled: m.isDisabled }) : null,
            many && (type === 'text' || type === 'number') ? freeList(draw, item, type === 'number', attr(config?.placeholder || m.label('addValue'))) : null,
            needs && type === 'select' && options.length < 2 ? h('span', { class: s.classes.staticValue }, chosen) : null,
            needs && type === 'select' && options.length > 1
                ? menu(
                      draw,
                      `val-${item.id}`,
                      s.classes.pill,
                      m.isDisabled,
                      [h('span', chosen), chevron()],
                      options.map((one, index) => option(() => m.pickValue(item.id, one.value), item.values.includes(one.value), one.label, index)),
                      MENU_TALL,
                  )
                : null,
            needs && config && type === 'multiselect'
                ? h('div', { class: 'flex min-w-0 flex-wrap items-center gap-1' }, [
                      ...keyed(item.values, valueKey).map(([key, value]) => chip(draw, item, value, m.optionLabel(item.field, value), key)),
                      h('div', { class: 'relative', style: shownIf(options.length > 0) }, [
                          h(
                              'button',
                              {
                                  type: 'button',
                                  class: `${s.size.chip} inline-flex items-center justify-center rounded-md border border-dashed border-edge text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-40`,
                                  onClick: () => m.toggleOpen(multi),
                                  disabled: m.isDisabled,
                                  'aria-label': m.label('selectValue'),
                                  'aria-expanded': m.open === multi,
                              },
                              [icon('plus', 'size-3')],
                          ),
                          h(
                              'div',
                              { ref: draw.menuRef(multi), style: shownIf(m.open === multi), class: MENU_TALL },
                              options.map((one, index) => {
                                  const on = item.values.includes(one.value);
                                  return h('button', { key: index, type: 'button', class: OPTION, onClick: () => m.toggleMultiValue(item.id, one.value) }, [
                                      h('span', { class: cx('flex size-4 shrink-0 items-center justify-center rounded border border-edge', on ? 'bg-fg text-surface border-fg' : 'bg-surface') }, [icon('check', 'size-2.5', !on)]),
                                      h('span', text(one.label)),
                                  ]);
                              }),
                          ),
                      ]),
                  ])
                : null,
            h('button', { type: 'button', class: TRASH, onClick: () => m.removeNode(item.id), disabled: m.isDisabled, title: attr(m.label('removeRule')) }, [icon('trash', s.size.icon)]),
        ]),
    ]);
}

function chip(draw: Draw, item: RuleBuilderRule, value: unknown, label: string, key: string): VNode {
    const { m, s } = draw;
    return h('span', { key, class: `${s.size.chip} inline-flex items-center rounded-md border border-edge/80 bg-surface text-fg` }, [
        h('span', label),
        h('button', { type: 'button', class: 'ms-0.5 text-fg-muted hover:text-fg disabled:opacity-40', onClick: () => m.removeMultiValue(item.id, value), disabled: m.isDisabled, 'aria-label': m.label('removeValue', { value: label }) }, [icon('x-mark', 'size-3')]),
    ]);
}

/** A free list of values (is any of…) for a text or number field: chips, and a field to type more. */
function freeList(draw: Draw, item: RuleBuilderRule, number: boolean, placeholder: string | undefined): VNode {
    const { m, s } = draw;
    return h('div', { class: 'flex min-w-0 flex-wrap items-center gap-1' }, [
        ...keyed(item.values, valueKey).map(([key, value]) => chip(draw, item, value, text(value), key)),
        h('input', {
            type: number ? 'number' : 'text',
            step: 'any',
            class: `${s.size.control} min-w-28 rounded-md border border-dashed border-edge bg-surface text-fg placeholder:text-fg-muted focus:border-solid focus:outline-none focus:ring-1 focus:ring-fg/15`,
            placeholder,
            value: m.chipDraft[item.id] ?? '',
            onInput: (event: Event) => {
                event.stopPropagation();
                m.draft(item.id, (event.target as HTMLInputElement).value);
            },
            onKeydown: (event: KeyboardEvent) => {
                const input = event.target as HTMLInputElement;
                if (m.listKey(item.id, event.key, input.value)) {
                    event.preventDefault();
                    input.value = '';
                }
            },
            onBlur: (event: FocusEvent) => {
                const input = event.target as HTMLInputElement;
                m.addListValues(item.id, input.value);
                input.value = '';
            },
            onPaste: (event: ClipboardEvent) => {
                event.preventDefault();
                const input = event.target as HTMLInputElement;
                m.addListValues(item.id, event.clipboardData?.getData('text'));
                input.value = '';
            },
            disabled: m.isDisabled,
        }),
    ]);
}

function group(draw: Draw, item: RuleBuilderGroup, depth: number): VNode {
    const { m, s } = draw;
    return h('div', { class: `rounded-2xl border border-edge/80 bg-surface-inset/80 p-3 ${s.rounded}` }, [
        h('div', { class: 'mb-3 flex items-center gap-2' }, [
            h(
                'button',
                {
                    type: 'button',
                    class: cx('inline-flex items-center gap-1 rounded-md border border-edge bg-surface px-2 py-1 text-xs font-semibold text-fg hover:bg-hover disabled:opacity-50', m.combinatorFixed() && 'pointer-events-none'),
                    onClick: () => m.toggleCombinator(item.id),
                    disabled: m.isDisabled || !!item.locked,
                    title: m.combinatorFixed() ? undefined : attr(m.label('toggleCombinator')),
                },
                [h('span', item.combinator === 'or' ? m.label('or') : m.label('and')), icon('chevron-down', 'size-3 text-fg-muted', m.combinatorFixed())],
            ),
            h('span', { class: 'text-xs text-fg-muted' }, m.label('groupLabel', { count: m.countConditions(item) })),
            h(
                'button',
                { type: 'button', class: 'ms-auto rounded-md p-1.5 text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-40', onClick: () => m.removeNode(item.id), disabled: m.isDisabled || !!item.locked, title: attr(m.label('removeGroup')) },
                [icon('trash', s.size.icon)],
            ),
        ]),
        h('div', { class: 'flex flex-col' }, [
            ...(depth + 1 < s.maxDepth ? nodes(draw, item, depth + 1) : []),
            h('div', { class: 'ps-7 pt-0.5' }, [
                h('button', { type: 'button', class: ADD, onClick: () => m.addRule(item.id), disabled: m.isDisabled || !!item.locked }, [icon('plus', s.size.icon), h('span', m.label('addCondition'))]),
            ]),
        ]),
    ]);
}

function actionList(draw: Draw, branch: Branch, kind: 'then-true' | 'then-false'): VNode {
    const { m, s } = draw;
    const items = m.value.then[branch];
    return h('div', { class: 'flex flex-col' }, [
        ...items.map((action, index) => {
            const last = index >= items.length - 1;
            const def = m.actionDef(action.type);
            return h(
                'div',
                {
                    key: action.id,
                    class: cx('relative flex gap-2', m.isDragging(action.id) && 'opacity-50', m.isDragOver(action.id) && 'rounded-xl ring-1 ring-fg/20'),
                    onDragenter: (event: DragEvent) => m.dragOver(kind, branch, action.id, event),
                    onDragover: (event: DragEvent) => m.dragOver(kind, branch, action.id, event),
                    onDrop: (event: DragEvent) => m.drop(kind, branch, action.id, event),
                },
                [
                    h('div', { class: `${s.size.rail} relative flex shrink-0 flex-col items-center self-stretch` }, [
                        h('div', { class: RAIL_LINE, style: shownIf(!last), 'aria-hidden': 'true' }),
                        h('div', { class: 'relative z-[1] mt-2 flex size-7 items-center justify-center' }, [
                            h(
                                'div',
                                {
                                    class: HANDLE,
                                    role: 'button',
                                    draggable: 'true',
                                    style: shownIf(!m.isDisabled),
                                    onDragstart: (event: DragEvent) => m.dragStart(kind, branch, action.id, event),
                                    onDragend: () => m.dragEnd(),
                                    title: attr(m.label('dragToReorder')),
                                },
                                [grip(s.size.icon)],
                            ),
                        ]),
                        h('span', { class: CHIP, style: shownIf(!last) }, m.label('and')),
                    ]),
                    h('div', { class: `${s.size.row} mb-5 flex min-w-0 flex-1 flex-wrap items-center gap-1.5 rounded-xl border border-edge/70 bg-surface-raised/40` }, [
                        menu(
                            draw,
                            `act-${branch}-${action.id}`,
                            s.classes.pill,
                            m.isDisabled || m.actions.length === 0,
                            [h('span', text(def?.label ?? m.label('selectAction'))), chevron()],
                            m.actions.map((one, at) => option(() => m.pickActionType(branch, action.id, one.key), action.type === one.key, one.label, at)),
                        ),
                        ...(def?.params ?? []).map((param, at) => {
                            const options = param.options || [];
                            const current = action.params[param.key as string];
                            return h('div', { key: at, class: 'contents' }, [
                                param.type === 'text'
                                    ? h('input', {
                                          type: 'text',
                                          class: `${s.size.control} min-w-28 ${FIELD}`,
                                          placeholder: attr(param.placeholder || param.label),
                                          value: text(current ?? ''),
                                          onInput: (event: Event) => {
                                              event.stopPropagation();
                                              m.setActionParam(branch, action.id, param.key, (event.target as HTMLInputElement).value);
                                          },
                                          disabled: m.isDisabled,
                                      })
                                    : null,
                                param.type === 'select'
                                    ? menu(
                                          draw,
                                          `param-${branch}-${action.id}-${String(param.key)}`,
                                          s.classes.pill,
                                          m.isDisabled || options.length === 0,
                                          [h('span', text(options.find((o) => o.value === current)?.label || param.label)), chevron()],
                                          options.map((one, i) => option(() => m.setActionParam(branch, action.id, param.key, one.value, true), current === one.value, one.label, i)),
                                          MENU_PARAM,
                                      )
                                    : null,
                            ]);
                        }),
                        h('button', { type: 'button', class: TRASH, onClick: () => m.removeAction(branch, action.id), disabled: m.isDisabled, title: attr(m.label('removeAction')) }, [icon('trash', s.size.icon)]),
                    ]),
                ],
            );
        }),
        h('div', { class: 'ps-7' }, [
            h('button', { type: 'button', class: ADD, onClick: () => m.addAction(branch), disabled: m.isDisabled || m.actions.length === 0 }, [icon('plus', s.size.icon), h('span', m.label('addAction'))]),
        ]),
    ]);
}
