import { computed, defineComponent, h, mergeProps, nextTick, normalizeClass, onBeforeUnmount, onMounted, ref, toRaw, useId, watch, type PropType, type StyleValue, type VNode } from 'vue';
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
import { Button } from './button';
import { iconNode, type Icon } from './icon';
import { FunnelIcon } from './icons';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { Shown } from './shown';
import { cx, isBlank } from './utils';

/**
 * <neura::filters> in Vue: a bar of filters, each a chip (a field, an operator, its values),
 * an Add button whose menu lists the fields, then a field's options, and Clear all. `v-model`
 * is the filters, ids and all, as x-model gives them; it hears each change the user makes, as
 * the view's `filters-changed` event (sent too) does. See shared/src/filters.ts for where it
 * parts from the view.
 */

export type { FiltersFilter, FiltersInput };

/** An option of a field; its icon, a component, a vnode or text. */
export interface FiltersOption extends Omit<Option, 'icon'> {
    icon?: Icon | null;
}

/** A field to filter by; `key` alone will do (a select, its label the key's). */
export interface FiltersField extends Omit<Field, 'icon' | 'options'> {
    icon?: Icon | null;
    options?: FiltersOption[] | null;
}

const HIDDEN = { display: 'none' };
const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
const valueKey = (value: unknown) => `${typeof value}:${String(value)}`;
const appIcon = (icon: unknown, className: string) => (icon ? iconNode(toRaw(icon) as Icon, undefined, className, 'icon') : null);

const SVG = { 'data-slot': 'icon', xmlns: 'http://www.w3.org/2000/svg', width: '16', height: '16', viewBox: '0 0 16 16', fill: 'currentColor' };

function glyph(name: FiltersIcon, className: string, when?: boolean): VNode {
    const path = () => [h('path', { ...(FILTERS_EVENODD.includes(name) ? { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd' } : {}), d: FILTERS_ICONS[name] })];
    return when === undefined ? h('svg', { ...SVG, class: className }, path()) : h(Shown, { as: 'svg', when, ...SVG, class: className }, path);
}

export const Filters = defineComponent({
    name: 'NeuraFilters',
    inheritAttrs: false,
    props: {
        /** The filters (v-model), `{ id, field, operator, values }` each. */
        modelValue: { type: Array as PropType<FiltersInput[] | null>, default: undefined },
        /** The filters to start with, without v-model. */
        defaultValue: { type: Array as PropType<FiltersInput[] | null>, default: undefined },
        fields: { type: Array as PropType<FiltersField[]>, default: undefined },
        /** The Add button's word; "Filter" by default. What opens the menu in its place: the `trigger` slot. */
        label: { type: String, default: undefined },
        /** The search over the fields; on by default. */
        showSearch: { type: Boolean, default: undefined },
        /** Several filters of one field; on by default. */
        allowMultiple: { type: Boolean, default: undefined },
        /** Clear all, once there is a filter; on by default. */
        showClear: { type: Boolean, default: undefined },
        disabled: { type: Boolean, default: false },
        size: { type: String, default: undefined },
        variant: { type: String, default: undefined },
        /** The two buttons' color. */
        color: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        /** A hidden input holding the filters as JSON, for a form. */
        name: { type: String, default: undefined },
        /** The user added, changed or removed a filter: all of them. */
        onChange: { type: Function as PropType<(filters: FiltersFilter[]) => void>, default: undefined },
    },
    emits: { 'update:modelValue': (filters: FiltersFilter[]) => Array.isArray(filters) },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const menu = ref<HTMLElement | null>(null);
        const panels = new Map<string, HTMLElement>();
        let alive = false;
        const settings = computed(() =>
            filtersSettings(
                {
                    fields: props.fields,
                    label: props.label,
                    showSearch: props.showSearch,
                    allowMultiple: props.allowMultiple,
                    showClear: props.showClear,
                    disabled: props.disabled,
                    size: props.size,
                    variant: props.variant,
                    color: props.color,
                    rounded: props.rounded,
                    shadow: props.shadow,
                },
                kit.value.t,
                kit.value.config,
                kit.value.button.size,
            ),
        );
        const m: FiltersMachine = createFilters(settings.value.machine, props.modelValue !== undefined ? props.modelValue : props.defaultValue, useId() ?? '', {
            root: () => root.value,
            menu: () => menu.value,
            panel: (key) => panels.get(key) ?? null,
            render: () => version.value++,
            after: (fn, hold = false) => {
                version.value++;
                void nextTick(() => {
                    if (alive && (!hold || !held(fn))) fn();
                });
            },
            emit: (filters) => root.value?.dispatchEvent(new CustomEvent('filters-changed', { detail: { filters }, bubbles: true, composed: true, cancelable: true })),
            changed: (filters) => {
                emit('update:modelValue', filters);
                props.onChange?.(filters);
            },
        });
        // New settings before the render that shows them: a menu they shut leaves as any other.
        watch(settings, (next) => {
            const open = m.open;
            m.configure(next.machine);
            if (m.open !== open) version.value++;
        });
        const { mounted, stage, held } = useMenuPresence(() => (void version.value, m.open === 'menu'), menu);
        // Deep, as x-model reads it: filters the app changes in place reach the bar too (its own
        // handed back are no news: receive() compares their JSON).
        watch(
            () => props.modelValue,
            (next) => {
                // The fields it comes with first: the watch runs before the render.
                m.configure(settings.value.machine);
                if (next !== undefined) m.receive(next);
            },
            { deep: true },
        );

        // A press outside the open menu shuts it, as x-on:click.outside does: not one that changed
        // which menu is open (a menu's button), nor one inside it, nor while it is not drawn.
        let before: string | null = null;
        const note = () => {
            before = m.open;
        };
        const outside = (event: MouseEvent) => {
            const key = before;
            before = null;
            if (key === null || m.open !== key) return;
            const panel = key === 'menu' ? menu.value : panels.get(key);
            const target = event.target as Node | null;
            if (!panel || !target || panel.contains(target) || !target.isConnected) return;
            if (panel.offsetWidth < 1 && panel.offsetHeight < 1) return;
            m.close();
        };
        let doc: Document | null = null;
        onMounted(() => {
            alive = true;
            m.attach();
            doc = root.value?.ownerDocument ?? null;
            doc?.addEventListener('click', note, true);
            doc?.addEventListener('click', outside);
        });
        onBeforeUnmount(() => {
            alive = false;
            m.destroy();
            doc?.removeEventListener('click', note, true);
            doc?.removeEventListener('click', outside);
        });
        const hold = (key: string, el: HTMLElement | null) => {
            if (el) panels.set(key, el);
            else panels.delete(key);
        };
        const keydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !composing(event) && m.escape()) event.stopPropagation();
        };

        return () => {
            void version.value;
            const s = settings.value;
            const { class: className, style, onKeydown, ...others } = attrs;
            const trigger = slots.trigger?.();

            return h(
                'div',
                {
                    ...others,
                    ref: root,
                    class: cx(s.classes.root, normalizeClass(className)),
                    style: [{ '--nk-filter-round': s.radius }, style as StyleValue],
                    onKeydown: mergeProps({ onKeydown }, { onKeydown: keydown }).onKeydown as (event: KeyboardEvent) => void,
                },
                [
                    props.name ? h('input', { type: 'hidden', name: props.name, value: JSON.stringify(m.filters) }) : null,
                    ...m.filters.map((filter) => h(Chip, { key: filter.id, m, s, filter, version: version.value, hold })),
                    h(Shown, { as: 'div', when: m.showAdd, class: 'relative' }, () => [
                        trigger && !isBlank(trigger)
                            ? h('div', { onClick: () => m.toggleMenu() }, trigger)
                            : h(Button, { variant: 'outline', ...s.button, disabled: s.disabled, onClick: () => m.toggleMenu() }, { icon: () => h(FunnelIcon, { variant: s.funnel }), default: () => String(s.label) }),
                        h('div', { ref: menu, class: menuClass(s.classes.menu, stage.value), 'data-side': 'bottom', 'data-align': 'start', style: mounted.value ? undefined : HIDDEN }, [
                            fieldList(m, s),
                            ...m.fields.map((field, index) => (field.options.length ? drill(m, s, field, index) : null)),
                        ]),
                    ]),
                    s.showClear ? h(Shown, { as: Button, when: m.filters.length > 0, variant: 'ghost', ...s.button, disabled: s.disabled, onClick: () => m.clearAll() }, () => s.clearLabel) : null,
                ],
            );
        };
    },
});

/** The Add menu's first step: the search and the fields. */
function fieldList(m: FiltersMachine, s: FiltersSettings): VNode {
    const c = s.classes;
    return h(Shown, { key: 'fields', as: 'div', when: m.menuField === null }, () => [
        m.showSearch
            ? h('input', {
                  type: 'text',
                  class: c.search,
                  placeholder: s.words.fields,
                  value: m.menuSearch,
                  onInput: (event: Event) => {
                      event.stopPropagation();
                      m.search((event.target as HTMLInputElement).value);
                  },
                  onKeydown: (event: KeyboardEvent) => m.searchKey(event),
              })
            : null,
        ...m.fields.map((field, index) =>
            h(
                Shown,
                {
                    key: index,
                    as: 'button',
                    when: m.fieldSelectable(field.key),
                    type: 'button',
                    class: cx(c.item, m.highlighted === field.key && 'bg-hover'),
                    onMouseenter: () => m.highlight(field.key),
                    onClick: () => m.chooseField(field.key),
                },
                () => [appIcon(field.icon, FILTERS_CLASSES.optionIcon), h('span', { class: 'grow' }, field.label), field.options.length ? glyph('chevron-right', FILTERS_CLASSES.more) : null],
            ),
        ),
        h(Shown, { key: 'none', as: 'div', when: !m.visibleKeys.length, class: FILTERS_CLASSES.none }, () => s.words.none),
    ]);
}

/** The Add menu's second step: a field's options. */
function drill(m: FiltersMachine, s: FiltersSettings, field: FiltersFieldConfig, key: number): VNode {
    return h(Shown, { key, as: 'div', when: m.menuField === field.key }, () => [
        h('div', { class: FILTERS_CLASSES.head }, [
            h('button', { type: 'button', class: FILTERS_CLASSES.back, 'aria-label': s.words.back, onClick: () => m.back() }, [glyph('chevron-left', 'size-3.5')]),
            h('span', { class: FILTERS_CLASSES.title }, field.label),
        ]),
        optionSearch(m, s, field),
        options(m, s, field, (value) => m.menuChecked(field.key, value), (value) => m.toggleMenuOption(field.key, value)),
    ]);
}

function optionSearch(m: FiltersMachine, s: FiltersSettings, field: FiltersFieldConfig): VNode | null {
    if (!field.searchable) return null;
    return h('input', {
        type: 'text',
        class: s.classes.search,
        placeholder: s.words.search,
        value: m.valueSearch,
        onInput: (event: Event) => {
            event.stopPropagation();
            m.searchOptions((event.target as HTMLInputElement).value);
        },
    });
}

/** A field's options: boxes for a multiselect; one's check only in a chip (`marked`). */
function options(m: FiltersMachine, s: FiltersSettings, field: FiltersFieldConfig, checked: (value: unknown) => boolean, pick: (value: unknown) => void, marked = false): VNode {
    const boxes = field.type === 'multiselect';
    return h(
        'div',
        { class: FILTERS_CLASSES.list },
        field.options.map((option, index) => {
            const on = checked(option.value);
            return h(Shown, { key: index, as: 'button', when: m.optionMatches(option.label), type: 'button', class: s.classes.item, onClick: () => pick(option.value) }, () => [
                boxes ? h('span', { class: s.classes.checkbox, 'data-checked': on ? 'true' : undefined }, [glyph('check', FILTERS_CLASSES.tick, on)]) : null,
                option.color ? h('span', { class: FILTERS_CLASSES.dot, style: { backgroundColor: option.color } }) : appIcon(option.icon, FILTERS_CLASSES.optionIcon),
                h('span', { class: 'grow' }, option.label),
                marked && !boxes ? glyph('check', cx(FILTERS_CLASSES.check, on ? 'visible' : 'invisible')) : null,
            ]);
        }),
    );
}

/** A filter: its field, its operator and its values, each menu under its own button. */
const Chip = defineComponent({
    name: 'NeuraFiltersChip',
    props: {
        m: { type: Object as PropType<FiltersMachine>, required: true },
        s: { type: Object as PropType<FiltersSettings>, required: true },
        filter: { type: Object as PropType<FiltersFilter>, required: true },
        /** The bar's drawing: a new one draws the chip again. */
        version: { type: Number, required: true },
        /** Holds the chip's menus, by their keys. */
        hold: { type: Function as PropType<(key: string, el: HTMLElement | null) => void>, required: true },
    },
    setup(props) {
        const operatorKey = `op:${props.filter.id}`;
        const valueOf = `val:${props.filter.id}`;
        const operators = ref<HTMLElement | null>(null);
        const values = ref<HTMLElement | null>(null);
        const operatorMenu = useMenuPresence(() => (void props.version, props.m.open === operatorKey), operators);
        const valueMenu = useMenuPresence(() => (void props.version, props.m.open === valueOf), values);
        onMounted(() => {
            props.hold(operatorKey, operators.value);
            props.hold(valueOf, values.value);
        });
        onBeforeUnmount(() => {
            props.hold(operatorKey, null);
            props.hold(valueOf, null);
        });

        return () => {
            void props.version;
            const { m, s, filter } = props;
            const c = s.classes;
            const field = m.config(filter);
            const mine = m.fields.filter((one) => one.key === filter.field);
            const typed = m.isTyped(filter);
            const valued = m.showValue(filter);
            const dot = m.dotColor(filter);

            return h('div', { class: c.chip }, [
                h('div', { class: c.field }, [
                    ...m.fields.map((one, index) => (one.icon ? h(Shown, { key: index, as: 'span', when: one.key === filter.field }, () => [appIcon(one.icon, c.fieldIcon)]) : null)),
                    h('span', m.label(filter)),
                ]),
                h('div', { class: 'relative flex items-stretch' }, [
                    h('button', { type: 'button', class: c.operator, disabled: m.isDisabled, onClick: () => m.togglePanel(operatorKey) }, [
                        h('span', { class: FILTERS_CLASSES.grid }, [
                            ...mine.map((one) => h('span', { class: FILTERS_CLASSES.ghost, 'aria-hidden': 'true' }, one.operators.map((operator) => h('span', { class: FILTERS_CLASSES.cell }, m.operatorLabel(operator))))),
                            h('span', { class: FILTERS_CLASSES.cell }, m.operatorLabel(filter.operator)),
                        ]),
                    ]),
                    h(
                        'div',
                        { ref: operators, class: menuClass(c.panel, operatorMenu.stage.value), 'data-side': 'bottom', 'data-align': 'start', style: operatorMenu.mounted.value ? undefined : HIDDEN },
                        filtersKeyed(field?.operators ?? [], String).map(([key, operator]) =>
                            h('button', { key, type: 'button', class: c.operatorItem, onClick: () => m.setOperator(filter, operator) }, [
                                h('span', m.operatorLabel(operator)),
                                glyph('check', cx(FILTERS_CLASSES.check, filter.operator === operator ? 'visible' : 'invisible')),
                            ]),
                        ),
                    ),
                ]),
                h('div', { class: 'relative flex min-w-0 items-stretch' }, [
                    h(Shown, {
                        as: 'input',
                        when: valued && typed,
                        type: field?.type === 'number' ? 'number' : 'text',
                        step: 'any',
                        class: c.input,
                        'data-filter-input': filter.id,
                        'aria-label': m.label(filter),
                        placeholder: field?.placeholder ?? '',
                        disabled: m.isDisabled,
                        value: text(filter.values[0]),
                        onInput: (event: Event) => {
                            event.stopPropagation();
                            m.type(filter, (event.target as HTMLInputElement).value);
                        },
                        onKeydown: (event: KeyboardEvent) => event.key === 'Enter' && !composing(event) && (event.target as HTMLInputElement).blur(),
                    }),
                    h(Shown, { as: 'span', when: !valued && typed, class: c.dash }, () => '—'),
                    h(Shown, { as: 'button', when: !typed, type: 'button', class: c.value, disabled: m.isDisabled || !valued, onClick: () => valued && m.togglePanel(valueOf) }, () => [
                        h('span', { class: FILTERS_CLASSES.valueGrid }, [
                            ...mine.map((one) =>
                                one.measures.length
                                    ? h('span', { class: FILTERS_CLASSES.ghost, 'aria-hidden': 'true' }, one.measures.map((measure) => h('span', { class: c.measure }, [one.hasSwatch ? h('span', { class: 'size-2 shrink-0' }) : null, h('span', measure)])))
                                    : null,
                            ),
                            h('span', { class: c.measure }, [
                                field?.hasSwatch ? h('span', { class: cx(FILTERS_CLASSES.dot, !dot && 'invisible'), style: dot ? { backgroundColor: dot } : undefined }) : null,
                                h('span', valued ? m.valueLabel(filter) : '—'),
                            ]),
                        ]),
                    ]),
                    h(
                        'div',
                        { ref: values, class: menuClass(c.valuePanel, valueMenu.stage.value), 'data-side': 'bottom', 'data-align': 'start', style: valueMenu.mounted.value ? undefined : HIDDEN },
                        m.fields.map((one, index) => {
                            if (one.type === 'tags') return h(Shown, { key: index, as: 'div', when: one.key === filter.field }, () => tagsEditor(m, s, filter, one));
                            if (!one.options.length) return null;
                            return h(Shown, { key: index, as: 'div', when: one.key === filter.field }, () => [
                                optionSearch(m, s, one),
                                options(m, s, one, (value) => filter.values.includes(value), (value) => m.toggleValue(filter, value), true),
                            ]);
                        }),
                    ),
                ]),
                h('button', { type: 'button', class: c.remove, disabled: m.isDisabled, 'aria-label': s.words.removeFilter(m.label(filter)), onClick: () => m.remove(filter.id) }, [glyph('x-mark', c.removeIcon)]),
            ]);
        };
    },
});

/** A tags field's values: the field to type or paste them in, and each with its remove button. */
function tagsEditor(m: FiltersMachine, s: FiltersSettings, filter: FiltersFilter, field: FiltersFieldConfig): VNode[] {
    return [
        h('input', {
            type: 'text',
            class: s.classes.search,
            placeholder: field.placeholder ?? s.words.addValue,
            'data-filter-tags': filter.id,
            onInput: (event: Event) => event.stopPropagation(),
            onKeydown: (event: KeyboardEvent) => m.tagKey(filter, event, event.target as HTMLInputElement),
            onPaste: (event: ClipboardEvent) => {
                event.preventDefault();
                m.addTags(filter, event.clipboardData?.getData('text'));
            },
        }),
        h(
            'div',
            { class: FILTERS_CLASSES.list },
            filtersKeyed(filter.values, valueKey).map(([key, tag]) =>
                h('div', { key, class: s.classes.tag }, [
                    h('span', { class: 'min-w-0 truncate' }, text(tag)),
                    h('button', { type: 'button', class: FILTERS_CLASSES.tagRemove, 'aria-label': s.words.remove(text(tag)), onClick: () => m.removeTag(filter, tag) }, [glyph('x-mark', 'size-3.5')]),
                ]),
            ),
        ),
    ];
}
