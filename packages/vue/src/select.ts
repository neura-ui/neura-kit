import { Comment, Text as TextNode, computed, defineComponent, h, inject, isVNode, nextTick, onBeforeUnmount, onMounted, provide, ref, useId, watch, type InjectionKey, type PropType, type Ref, type VNode } from 'vue';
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
    type SelectNames,
    type SelectOptionValue,
    type SelectSettings,
} from '../../shared/src/select';
import { iconNode, type Icon } from './icon';
import { ChevronMiniIcon, EllipsisMiniIcon, OutlineIcon } from './icons';
import { Input } from './input';
import { useMenuPresence, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Text } from './typography';
import { cx, isBlank, orProp } from './utils';

/**
 * <neura::select> in Vue, drawn as its Blade views draw it and run as their Alpine runs them
 * (shared/src/select.ts): a button that shows what is chosen, over a list as wide as itself.
 * Its options are `SelectOption`s in its slot, in any wrapper; the `action` slot puts
 * `SelectAction`s beside it, the `panels` slot `SelectPanel`s that take the list's place in the
 * same popup.
 */

type Held = (fn: () => void) => boolean;

interface SelectContext {
    engine: SelectEngine;
    /** The engine's state, read again on each of its changes. */
    follow(): SelectEngine;
    settings: Ref<SelectSettings>;
    /** What the options' ids start with. */
    id: string;
    /** The panels' transitions, which hold Alpine's $nextTick as they start. */
    holds: Set<Held>;
}

const SELECT: InjectionKey<SelectContext> = Symbol('neura-select');

const HIDDEN = { display: 'none' };

const icon = { type: [Object, Function, String] as PropType<Icon>, default: undefined };

/** An x-show with no transition: the first look at once, the next ones a frame later. */
export function useShown(el: Ref<HTMLElement | null>, shown: () => boolean) {
    onMounted(() => showNow(el.value, shown()));
    watch(shown, (now) => xShow(el.value, now), { flush: 'post' });
}

/**
 * An x-show whose x-transition has `enter` classes alone: it comes as usePresence plays it and
 * goes the next frame, the one where what takes its place shows (a panel for the list): the
 * popup is never empty between the two.
 */
function useSwap(open: () => boolean, el: Ref<Element | null>) {
    const presence = usePresence(open, el, false, false, true);
    const late = ref(presence.mounted.value);
    let frame = 0;
    watch(presence.mounted, (now) => {
        cancelAnimationFrame(frame);
        if (now) late.value = true;
        else frame = requestAnimationFrame(() => (late.value = false));
    }, { flush: 'sync' });
    onBeforeUnmount(() => cancelAnimationFrame(frame));

    return { ...presence, mounted: computed(() => presence.mounted.value || late.value) };
}

/** The text of the nodes: what the view reads from its slot. */
export function textOf(nodes: unknown): string {
    if (nodes === null || nodes === undefined || typeof nodes === 'boolean') return '';
    if (typeof nodes === 'string' || typeof nodes === 'number') return String(nodes);
    if (Array.isArray(nodes)) return nodes.map(textOf).join('');
    if (!isVNode(nodes) || nodes.type === Comment) return '';
    if (nodes.type === TextNode) return String(nodes.children ?? '');
    const children = nodes.children as unknown;
    if (children && typeof children === 'object' && !Array.isArray(children) && typeof (children as { default?: unknown }).default === 'function') {
        return textOf((children as { default: () => VNode[] }).default());
    }
    return textOf(children);
}

type Value = SelectOptionValue | SelectOptionValue[] | null;
const value = { type: [String, Number, Array] as PropType<Value>, default: undefined };

export const Select = defineComponent({
    name: 'NeuraSelect',
    inheritAttrs: false,
    props: {
        /** The value chosen (v-model): null for none, a list with `multiple`. */
        modelValue: value,
        /** The value to start with, without v-model. */
        defaultValue: value,
        /** With a name, a hidden input holds the value (several: joined with commas). */
        name: { type: String, default: undefined },
        /** Its name for screen readers, where neither `aria-label`, `aria-labelledby` nor a `<label for>` gives one. */
        label: { type: String, default: undefined },
        /** What the button shows with nothing chosen. */
        placeholder: { type: String as PropType<string | null>, default: undefined },
        /** A field over the options that filters them, by label and by value. */
        searchable: { type: Boolean, default: false },
        searchPlaceholder: { type: String as PropType<string | null>, default: undefined },
        /** Several choices: the value is a list. */
        multiple: { type: Boolean, default: false },
        /** A trash icon that empties the value. */
        clearable: { type: Boolean, default: false },
        disabled: { type: Boolean, default: false },
        /** Drawn as an error (Blade reads it from the request's errors). */
        invalid: { type: Boolean, default: false },
        /** An icon on the left of the button (or the `icon` slot). */
        icon,
        /** The icon on its right (or the `iconAfter` slot); chevrons by default, null for none. */
        iconAfter: { type: [Object, Function, String] as PropType<Icon | null>, default: undefined },
        /** Classes of the button itself. */
        triggerClass: { type: String, default: undefined },
        /** xs, sm, md, lg or xl. */
        size: { type: String, default: undefined },
        /** Several choices: how many chips before the +N. */
        maxVisible: { type: Number, default: undefined },
    },
    emits: {
        /** Another option was chosen, or the value emptied (null, or an empty list). */
        'update:modelValue': (_value: Value) => true,
    },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const id = useId() ?? 'select';
        const version = ref(0);
        const settings = computed(() => selectSettings({ ...props }, kit.value.config, (key) => kit.value.t(key)));
        const root = ref<HTMLElement | null>(null);
        const box = ref<HTMLElement | null>(null);
        const control = ref<HTMLElement | null>(null);
        const popup = ref<HTMLElement | null>(null);
        const listBox = ref<HTMLElement | null>(null);
        const list = ref<HTMLElement | null>(null);
        const search = ref<{ field: HTMLInputElement | null } | null>(null);
        const clearButton = ref<HTMLElement | null>(null);
        const reel = ref<HTMLElement | null>(null);
        const chips = ref<HTMLElement | null>(null);
        const face = ref<HTMLElement | null>(null);
        const spoken = ref<HTMLElement | null>(null);
        const holds = new Set<Held>();
        const run = (fn: () => void) => {
            if (![...holds].some((held) => held(() => run(fn)))) fn();
        };
        const controlled = () => props.modelValue !== undefined;
        let alive = false;
        const engine = createSelect(
            {
                root: () => root.value,
                anchor: () => box.value,
                control: () => control.value,
                popup: () => popup.value,
                list: () => list.value,
                searchField: () => search.value?.field ?? null,
                reel: () => reel.value,
                chips: () => chips.value,
                render: () => alive && version.value++,
                // Alpine's $nextTick: once drawn, and once what appears has started to.
                afterDraw: (fn) => void nextTick(() => run(fn)),
                changed: (picked) => emit('update:modelValue', picked as Value),
            },
            {
                multiple: () => settings.value.multiple,
                searchable: () => settings.value.searchable,
                disabled: () => settings.value.disabled,
                placeholder: () => settings.value.placeholder,
                maxVisible: () => settings.value.maxVisible,
            },
            selectInitial(controlled() ? props.modelValue : props.defaultValue, settings.value.multiple),
        );
        const state = engine.state;
        const follow = () => (void version.value, engine);
        provide(SELECT, { engine, follow, settings, id, holds });

        let off = () => {};
        onMounted(() => {
            alive = true;
            engine.attach();
            // x-anchor.offset.3: the popup under the control.
            if (box.value && popup.value) off = anchor(box.value, popup.value, { placement: 'bottom', offset: 3 });
        });
        onBeforeUnmount(() => {
            alive = false;
            off();
            engine.destroy();
        });

        // The app's value, when it changes; its words, its count of chips, one choice or several.
        watch(
            () => props.modelValue,
            (now) => {
                if (controlled()) engine.setValue(now);
            },
        );
        watch(
            () => `${settings.value.multiple} ${settings.value.maxVisible} ${settings.value.placeholder}`,
            () => engine.refresh(),
            { flush: 'post' },
        );
        watch(
            () => settings.value.disabled,
            (now) => now && engine.lock(),
        );

        const menu = useMenuPresence(() => follow().state.open, popup);
        const listed = useSwap(() => follow().state.activePanel === null, listBox);
        const clearing = useSwap(() => follow().hasSearch, clearButton);
        for (const held of [menu.held, listed.held, clearing.held]) holds.add(held);
        useShown(face, () => follow().state.chipCount === 0);
        useShown(chips, () => follow().state.chipCount > 0);
        useShown(spoken, () => follow().state.chipCount > 0);

        // The label's first chip is the server's; the engine draws the next ones.
        const firstLabel = settings.value.placeholder;
        const optionId = (index: number | null) => (index === null || index < 0 ? undefined : `${id}-option-${index}`);

        const trigger = (look: SelectSettings) => {
            const label = state.ready ? engine.label : look.placeholder;
            const names = selectNames({ ...(attrs as SelectNames), label: props.label }, id);
            const after = iconNode(props.iconAfter, slots.iconAfter?.(), SELECT_ICON_AFTER_CLASS, 'icon');

            return h('div', { 'data-slot': 'trigger', class: look.trigger, onClick: (event: MouseEvent) => engine.press(event.target as Element) }, [
                iconNode(props.icon, slots.icon?.(), SELECT_ICON_CLASS, 'icon'),
                h(
                    'button',
                    {
                        ref: control,
                        type: 'button',
                        ...names.button,
                        'aria-haspopup': 'listbox',
                        'aria-expanded': state.open,
                        'aria-activedescendant': look.searchable ? undefined : optionId(state.activeIndex),
                        'data-slot': 'select-control',
                        'data-open': state.open ? 'true' : undefined,
                        disabled: look.disabled,
                        class: look.control,
                        onClick: () => engine.toggle(),
                        onKeydown: (event: KeyboardEvent) => {
                            if (!engine.controlKey(event.key)) return;
                            event.preventDefault();
                            event.stopPropagation();
                        },
                    },
                    [
                        look.multiple
                            ? h('span', { key: 'several', id: names.value, class: SELECT_FACES_CLASS }, [
                                  h('span', { ref: face, class: cx(SELECT_FACE_CLASS, engine.chosen ? SELECT_CHOSEN : SELECT_UNCHOSEN) }, [
                                      h('span', { class: 'sr-only' }, look.placeholder),
                                      h('span', { class: SELECT_REEL_CLASS, 'aria-hidden': 'true' }, [h('span', { class: SELECT_CHIP_CLASS }, look.placeholder)]),
                                  ]),
                                  h('span', { ref: chips, class: SELECT_CHIPS_CLASS, 'aria-hidden': 'true' }),
                                  h('span', { ref: spoken, class: 'sr-only' }, state.ready ? label : ''),
                              ])
                            : h('span', { key: 'one', id: names.value, class: cx(SELECT_VALUE_CLASS, engine.chosen ? SELECT_CHOSEN : SELECT_UNCHOSEN) }, [
                                  h('span', { class: 'sr-only' }, label),
                                  h('span', { ref: reel, class: SELECT_REEL_CLASS, 'aria-hidden': 'true' }, [h('span', { class: SELECT_CHIP_CLASS }, firstLabel)]),
                              ]),
                    ],
                ),
                after ?? (props.iconAfter === undefined ? h(OutlineIcon, { name: 'chevron-up-down', class: SELECT_ICON_AFTER_CLASS, 'data-slot': 'icon' }) : null),
                look.clearable
                    ? h(OutlineIcon, { name: 'trash', class: cx(SELECT_CLEAR_CLASS, !engine.chosen && SELECT_CLEAR_IDLE), 'data-slot': 'select-clear', onClick: () => engine.clear() })
                    : null,
            ]);
        };

        const searchRow = (look: SelectSettings) =>
            h('div', { class: SELECT_SEARCH_ROW_CLASS }, [
                h('div', { class: SELECT_SEARCH_BOX_CLASS }, [
                    h(
                        Input,
                        {
                            ref: search,
                            name: 'search',
                            modelValue: state.search,
                            placeholder: look.searchPlaceholder,
                            'aria-activedescendant': optionId(state.activeIndex),
                            class: SELECT_SEARCH_CLASS,
                            'onUpdate:modelValue': (typed: string) => engine.search(typed),
                            onInput: (event: Event) => event.stopPropagation(),
                            onKeydown: (event: KeyboardEvent) => {
                                if (event.key === 'Escape') engine.escapeSearch();
                                else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter') {
                                    event.preventDefault();
                                    engine.keydown(event.key);
                                } else return;
                                event.stopPropagation();
                            },
                        },
                        { leftIcon: () => h(OutlineIcon, { name: 'magnifying-glass' }) },
                    ),
                    h(
                        'button',
                        {
                            ref: clearButton,
                            type: 'button',
                            class: cx(SELECT_SEARCH_CLEAR_CLASS, transitionClasses(clearing.stage.value, SELECT_SEARCH_CLEAR_MOTION)),
                            'aria-label': kit.value.t('clearSearch'),
                            style: clearing.mounted.value ? undefined : HIDDEN,
                            onClick: (event: MouseEvent) => {
                                event.stopPropagation();
                                engine.clearSearch();
                            },
                        },
                        [h(OutlineIcon, { name: 'x-mark', class: 'size-4', 'data-slot': 'icon' })],
                    ),
                ]),
            ]);

        return () => {
            follow();
            const look = settings.value;
            const { class: className, style, onKeydown, id: _id, 'aria-label': _label, 'aria-labelledby': _labelledBy, ...rest } = attrs;
            const action = slots.action?.();

            return h(
                'div',
                {
                    ...rest,
                    ref: root,
                    class: [cx(look.root, state.open && SELECT_OPEN_CLASS), className],
                    style: [style as string, { '--select-popup-w': state.anchorWidth ? `${state.anchorWidth}px` : '100%' }],
                    onKeydown: [
                        (event: KeyboardEvent) => {
                            if (event.key === 'Escape' && engine.escape()) event.stopPropagation();
                        },
                        onKeydown,
                    ]
                        .flat()
                        .filter(Boolean),
                },
                [
                    look.name !== null ? h('input', { type: 'hidden', name: look.name, value: engine.posted() }) : null,
                    h('div', null, [
                        h('div', { ref: box, class: 'relative' }, [
                            action && !isBlank(action)
                                ? h('div', { class: SELECT_ROW_CLASS }, [h('div', { class: SELECT_FIELD_CLASS }, [trigger(look)]), h('div', { 'data-slot': 'select-actions', class: SELECT_ACTIONS_CLASS }, action)])
                                : trigger(look),
                        ]),
                        h('div', { ref: popup, class: menuClass(look.popup, menu.stage.value), 'data-side': 'bottom', 'data-align': 'start', style: { display: menu.mounted.value ? undefined : 'none' } }, [
                            h('div', { ref: listBox, 'data-slot': 'select-list', class: cx(SELECT_LIST_BOX_CLASS, transitionClasses(listed.stage.value, SELECT_LIST_MOTION)), style: listed.mounted.value ? undefined : HIDDEN }, [
                                look.searchable ? searchRow(look) : null,
                                h(
                                    'ul',
                                    {
                                        ref: list,
                                        role: 'listbox',
                                        'aria-multiselectable': look.multiple ? 'true' : undefined,
                                        class: SELECT_LIST_CLASS,
                                        onKeydown: (event: KeyboardEvent) => {
                                            if (!engine.listKey(event.key, event.target as HTMLElement)) return;
                                            event.preventDefault();
                                            event.stopPropagation();
                                        },
                                    },
                                    slots.default?.(),
                                ),
                                engine.empty
                                    ? h('div', { class: SELECT_EMPTY_CLASS }, [
                                          h(OutlineIcon, { name: 'magnifying-glass', class: SELECT_EMPTY_ICON_CLASS, 'data-slot': 'icon' }),
                                          h(Text, { class: 'text-sm' }, () => kit.value.t('noResultsFound')),
                                      ])
                                    : null,
                            ]),
                            slots.panels?.(),
                        ]),
                    ]),
                ],
            );
        };
    },
});

/** <neura::select.option>: a choice of the select around it. */
export const SelectOption = defineComponent({
    name: 'NeuraSelectOption',
    inheritAttrs: false,
    props: {
        value: { type: [String, Number] as PropType<SelectOptionValue | null>, default: null },
        /** What the list and the button show; else the slot, else the value. */
        label: { type: String as PropType<string | null>, default: undefined },
        /** An icon before the label (or the `icon` slot). */
        icon,
        iconClass: { type: String, default: undefined },
        /** Text before the label, in the icon's place; the `prefix` slot takes markup. */
        prefix: { type: String, default: undefined },
        /** Text at the end of the row; the `suffix` slot takes markup. */
        suffix: { type: String, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const select = inject(SELECT, null);
        const item = ref<HTMLElement | null>(null);
        const tick = ref<HTMLElement | null>(null);
        const row = computed(() => {
            const { index, shown, selected, active } = select?.follow().row(props.value) ?? { index: -1, shown: true, selected: false, active: false };
            return { index, shown, selected, active };
        });

        onMounted(() => keepOptionValue(item.value, props.value));
        watch(() => props.value, (now) => keepOptionValue(item.value, now), { flush: 'post' });
        useShown(item, () => row.value.shown);
        useShown(tick, () => row.value.selected);

        return () => {
            const { index, selected, active } = row.value;
            const spoken = textOf(slots.default?.()).trim();
            const text = props.label ?? (spoken !== '' ? spoken : String(props.value ?? ''));
            const prefix = orProp(slots.prefix?.(), props.prefix);
            const suffix = orProp(slots.suffix?.(), props.suffix);
            const { class: className, onClick, onMouseover, onMouseleave, ...rest } = attrs;
            const both = (own: (event: Event) => void, app: unknown) => [own, app].flat().filter(Boolean) as Array<(event: Event) => void>;

            return h(
                'li',
                {
                    id: index >= 0 ? `${select!.id}-option-${index}` : undefined,
                    ...rest,
                    ref: item,
                    tabindex: 0,
                    role: 'option',
                    'data-slot': 'option',
                    'data-value': dataText(props.value),
                    'data-label': text,
                    'data-selected': selected ? 'true' : undefined,
                    'aria-selected': selected,
                    class: [cx(selectOptionClass(select?.settings.value.size ?? 'md'), active && SELECT_OPTION_ACTIVE), className],
                    onClick: both(() => select?.engine.select(props.value), onClick),
                    onMouseover: both((event) => select?.engine.hover(props.value, event.currentTarget as HTMLElement, event as MouseEvent), onMouseover),
                    onMouseleave: both((event) => select?.engine.leave(event.currentTarget as HTMLElement), onMouseleave),
                },
                [
                    h('div', { class: SELECT_OPTION_ROW_CLASS }, [
                        select?.settings.value.multiple
                            ? h('span', { 'data-slot': 'option-checkbox', 'aria-hidden': 'true', 'data-checked': selected ? 'true' : undefined, class: selectBoxClass(kit.value.config) }, [
                                  h('span', { ref: tick, class: SELECT_TICK_CLASS, style: HIDDEN }, [
                                      h('svg', { class: 'nk-select-check', viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' }, [h('path', { d: SELECT_CHECK_PATH })]),
                                  ]),
                              ])
                            : null,
                        prefix ? h('span', { 'data-slot': 'option-prefix', class: SELECT_PREFIX_CLASS }, prefix) : iconNode(props.icon, slots.icon?.(), cx(SELECT_OPTION_ICON_CLASS, props.iconClass), 'icon'),
                        h('span', { class: SELECT_LABEL_CLASS }, text),
                    ]),
                    suffix ? h('div', { 'data-slot': 'option-suffix', class: SELECT_SUFFIX_CLASS }, suffix) : null,
                ],
            );
        };
    },
});

const buttonProps = {
    /** The `SelectPanel` its press opens. */
    panel: { type: String, default: undefined },
    /** Its name for screen readers, and its title. */
    label: { type: String, default: undefined },
    /** Its icon (or the `icon` slot); null for none. */
    icon: { type: [Object, Function, String] as PropType<Icon | null>, default: undefined },
};

/** <neura::select.action>: a button beside the select, a plus by default. */
export const SelectAction = defineComponent({
    name: 'NeuraSelectAction',
    props: { ...buttonProps, disabled: { type: Boolean, default: false } },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const select = inject(SELECT, null);

        return () => {
            const state = select?.follow().state;
            const opened = !!props.panel && !!state?.open && state.activePanel === props.panel;
            const content = slots.default?.();
            const drawn = iconNode(props.icon, slots.icon?.(), SELECT_ACTION_ICON_CLASS, 'icon');

            return h(
                'button',
                {
                    type: 'button',
                    'data-slot': 'select-action',
                    'aria-label': props.label?.trim() ? props.label : undefined,
                    title: props.label?.trim() ? props.label : undefined,
                    'aria-expanded': props.panel ? opened : undefined,
                    disabled: select?.settings.value.disabled || props.disabled,
                    class: cx(selectActionClass(kit.value.config), opened && SELECT_ACTION_ON),
                    onClick: props.panel
                        ? (event: MouseEvent) => {
                              event.stopPropagation();
                              select?.engine.togglePanel(props.panel!);
                          }
                        : undefined,
                },
                [drawn ?? (props.icon === undefined && isBlank(content) ? h(OutlineIcon, { name: 'plus', class: SELECT_ACTION_ICON_CLASS, 'data-slot': 'icon' }) : null), content],
            );
        };
    },
});

/** <neura::select.option-action>: a small button in an option's `suffix`, an ellipsis by default. */
export const SelectOptionAction = defineComponent({
    name: 'NeuraSelectOptionAction',
    props: buttonProps,
    setup(props, { slots }) {
        const select = inject(SELECT, null);

        return () =>
            h(
                'button',
                {
                    type: 'button',
                    'data-slot': 'option-action',
                    'aria-label': props.label?.trim() ? props.label : undefined,
                    title: props.label?.trim() ? props.label : undefined,
                    class: SELECT_OPTION_ACTION_CLASS,
                    onClick: props.panel
                        ? (event: MouseEvent) => {
                              event.stopPropagation();
                              select?.engine.openPanel(props.panel!);
                          }
                        : undefined,
                },
                [iconNode(props.icon, slots.icon?.(), 'size-4', 'icon') ?? (props.icon === undefined ? h(EllipsisMiniIcon, { class: 'size-4', 'data-slot': 'icon' }) : null), slots.default?.()],
            );
    },
});

/** <neura::select.panel>: takes the list's place in the popup while its name is the one opened. */
export const SelectPanel = defineComponent({
    name: 'NeuraSelectPanel',
    inheritAttrs: false,
    props: {
        /** What a `panel` names. */
        name: { type: String, required: true },
        /** Its title; the `heading` slot takes markup. */
        heading: { type: String, default: undefined },
        /** The button back to the list. */
        back: { type: Boolean, default: true },
        backLabel: { type: String as PropType<string | null>, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const select = inject(SELECT, null);
        const panel = ref<HTMLElement | null>(null);
        const { mounted, stage, held } = useSwap(() => select?.follow().state.activePanel === props.name, panel);
        select?.holds.add(held);
        onBeforeUnmount(() => select?.holds.delete(held));

        return () => {
            const words = props.backLabel ?? ucfirst(kit.value.t('back'));
            const heading = orProp(slots.heading?.(), props.heading);
            const headed = typeof heading === 'string' ? heading.trim() !== '' : !!heading;
            const { class: className, style, ...rest } = attrs;

            return h(
                'div',
                {
                    ...rest,
                    ref: panel,
                    'data-slot': 'select-panel',
                    'data-panel': props.name,
                    class: [SELECT_PANEL_CLASS, className, transitionClasses(stage.value, SELECT_PANEL_MOTION)],
                    style: [style as string, mounted.value ? undefined : HIDDEN],
                },
                [
                    props.back || headed
                        ? h('div', { class: SELECT_PANEL_HEAD_CLASS }, [
                              props.back
                                  ? h(
                                        'button',
                                        {
                                            type: 'button',
                                            'data-slot': 'select-panel-back',
                                            class: SELECT_BACK_CLASS,
                                            'aria-label': words,
                                            title: words,
                                            onClick: (event: MouseEvent) => {
                                                event.stopPropagation();
                                                select?.engine.backPanel();
                                            },
                                        },
                                        [h(ChevronMiniIcon, { to: 'left', class: 'size-4', 'data-slot': 'icon' })],
                                    )
                                  : null,
                              h('span', { class: selectHeadingClass(headed) }, heading ?? words),
                          ])
                        : null,
                    h('div', { class: SELECT_PANEL_BODY_CLASS }, slots.default?.()),
                ],
            );
        };
    },
});
