import { computed, defineComponent, h, inject, nextTick, normalizeClass, onBeforeUnmount, onMounted, provide, ref, useId, watch, type InjectionKey, type PropType, type VNode } from 'vue';
import { stagedClass } from '../../shared/src/choice';
import {
    ACCORDION_CHEVRON_CLASS,
    ACCORDION_CLASS,
    ACCORDION_CONTENT_CLASS,
    ACCORDION_LABEL_CLASS,
    TABS_CLASS,
    TABS_CONTENT_CLASS,
    TAB_MOTION,
    TIMELINE_BODY_CLASS,
    TIMELINE_CLASS,
    TIMELINE_DATE_CLASS,
    TIMELINE_DESCRIPTION_CLASS,
    TIMELINE_ICON_CLASS,
    TIMELINE_ITEM_CLASS,
    TIMELINE_MARKER_CLASS,
    TIMELINE_SLOT_CLASS,
    TIMELINE_TITLE_CLASS,
    accordionItemClass,
    accordionTriggerClass,
    createCollapse,
    createTabIndicator,
    findTabTrigger,
    tabBoxStyle,
    tabDirection,
    tabKey,
    tabTriggers,
    tabsIndicatorClass,
    tabsListClass,
    tabsTriggerClass,
    tabsVariantName,
    timelineLineClass,
    timelineListClass,
    timelineMarkerClass,
    type Collapse,
    type TabBox,
    type TabIndicator,
} from '../../shared/src/disclosure';
import { cx, filledValue } from '../../shared/src/utils';
import { iconNode, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Heading, Text } from './typography';
import { isBlank } from './utils';

/**
 * <neura::accordion> (item, trigger, content), <neura::tabs> (list, trigger, content) and
 * <neura::timeline> (item) in Vue, with the views' markup. The accordion opens one item at a
 * time and slides it open as x-collapse does; the tabs show one panel (v-model: its value),
 * slide the list's indicator to its trigger and bring the panel in from the side of the move.
 */

/** One object for every render: Vue then leaves the element's style to the collapse. */
const HIDDEN = Object.freeze({ display: 'none' });
/** Hidden or not: with no style key when shown, so the server writes no empty style="" (as Blade's x-show). */
const hiddenIf = (hidden: boolean) => (hidden ? { style: HIDDEN } : {});
const filled = (nodes: VNode[] | undefined) => nodes !== undefined && !isBlank(nodes);
const text = (value: string | undefined | null) => value !== undefined && value !== null && value !== '';

// ---- Accordion --------------------------------------------------------------------------

interface AccordionContext {
    /** The open item's id; undefined until the items have said which starts open. */
    active: () => string | null | undefined;
    setActive: (id: string | null) => void;
    expand: (id: string) => void;
    reverse: () => boolean;
    /** True while the accordion settles on the item that starts open: the others shut at once. */
    settling: () => boolean;
}

interface AccordionItemContext {
    visible: () => boolean;
    disabled: () => boolean;
    reverse: () => boolean;
    toggle: () => void;
    settling: () => boolean;
}

const ACCORDION: InjectionKey<AccordionContext> = Symbol('neura-accordion');
const ACCORDION_ITEM: InjectionKey<AccordionItemContext> = Symbol('neura-accordion-item');
const never = () => false;
const NO_ITEM: AccordionItemContext = { visible: never, disabled: never, reverse: never, toggle: () => {}, settling: never };

/** One item open at a time: opening one shuts the one that was open. */
export const Accordion = defineComponent({
    name: 'NeuraAccordion',
    props: {
        /** The chevron before the text. */
        reverse: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const active = ref<string | null | undefined>(undefined);
        // The items that start expanded, in order: the last one opens, as each item's init() in turn sets it.
        const expanded: string[] = [];
        let settled = false;
        provide(ACCORDION, {
            active: () => active.value,
            setActive: (id) => {
                active.value = id;
            },
            expand: (id) => {
                expanded.push(id);
            },
            reverse: () => props.reverse,
            settling: () => !settled,
        });
        // Where two started expanded, the first shuts at once (Alpine slides it shut as the
        // page loads); once the items have followed, they move.
        onMounted(() => {
            if (active.value === undefined) active.value = expanded[expanded.length - 1] ?? null;
            void nextTick(() => {
                settled = true;
            });
        });

        return () => h('div', { class: ACCORDION_CLASS }, slots.default?.());
    },
});

export const AccordionItem = defineComponent({
    name: 'NeuraAccordionItem',
    props: {
        /** The trigger's text (or the `trigger` slot): the item draws its trigger, and its default slot becomes the content. */
        trigger: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
        /** Open from the start. Inside an accordion, the last expanded item wins. */
        expanded: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const accordion = inject(ACCORDION, null);
        const id = useId();
        // Alone, the item keeps its own state, as its x-data does outside an accordion.
        const own = ref<string | null>(props.expanded ? id : null);
        if (props.expanded) accordion?.expand(id);

        const active = () => {
            if (!accordion) return own.value;
            const shared = accordion.active();

            return shared === undefined ? (props.expanded ? id : null) : shared;
        };
        const visible = computed(() => active() === id && !props.disabled);
        // A disabled item does nothing: in Blade, its click shut the open item.
        const toggle = () => {
            if (props.disabled) return;
            const next = visible.value ? null : id;
            if (accordion) accordion.setActive(next);
            else own.value = next;
        };
        provide(ACCORDION_ITEM, { visible: () => visible.value, disabled: () => props.disabled, reverse: () => accordion?.reverse() ?? false, toggle, settling: () => accordion?.settling() ?? false });

        return () => {
            const trigger = text(props.trigger) ? [props.trigger] : filled(slots.trigger?.()) ? slots.trigger!() : undefined;

            return h(
                'div',
                { role: 'region', class: accordionItemClass(props.disabled) },
                trigger ? [h(AccordionTrigger, null, () => trigger), h(AccordionContent, null, () => slots.default?.())] : slots.default?.(),
            );
        };
    },
});

/**
 * The item's button: its text, then the chevron. type="button", which the view leaves out: in
 * a form, its button would submit the form.
 */
export const AccordionTrigger = defineComponent({
    name: 'NeuraAccordionTrigger',
    setup(_, { slots }) {
        const item = inject(ACCORDION_ITEM, NO_ITEM);

        return () => {
            const visible = item.visible();

            return h('button', { type: 'button', 'aria-expanded': visible ? 'true' : 'false', class: accordionTriggerClass(item.disabled(), item.reverse()), onClick: item.toggle }, [
                h('span', { class: ACCORDION_LABEL_CLASS }, slots.default?.()),
                h('span', hiddenIf(!visible), [h(OutlineIcon, { name: 'chevron-up', class: ACCORDION_CHEVRON_CLASS, 'data-slot': 'icon' })]),
                h('span', hiddenIf(visible), [h(OutlineIcon, { name: 'chevron-down', class: ACCORDION_CHEVRON_CLASS, 'data-slot': 'icon' })]),
            ]);
        };
    },
});

/** The item's panel; its attributes go on the padded box inside the part that slides. */
export const AccordionContent = defineComponent({
    name: 'NeuraAccordionContent',
    inheritAttrs: false,
    setup(_, { slots, attrs }) {
        const item = inject(ACCORDION_ITEM, NO_ITEM);
        const outer = ref<HTMLElement | null>(null);
        let collapse: Collapse | null = null;
        // How it renders first, the server's HTML: the styles are the collapse's from then on.
        const initial = hiddenIf(!item.visible());

        onMounted(() => {
            if (outer.value) collapse = createCollapse(outer.value, item.visible());
        });
        watch(item.visible, (shown) => collapse?.set(shown, item.settling()), { flush: 'post' });
        onBeforeUnmount(() => {
            collapse?.destroy();
            collapse = null;
        });

        return () => h('div', { ref: outer, ...initial }, [h('div', { ...attrs, class: [ACCORDION_CONTENT_CLASS, attrs.class] }, slots.default?.())]);
    },
});

// ---- Tabs -------------------------------------------------------------------------------

interface TabsContext {
    /** The active tab, as a trigger's data-tab-trigger writes it. */
    active: () => string | null;
    /** False until mounted: the panels show as the server drew them. */
    ready: () => boolean;
    select: (value: string) => void;
}

const TABS: InjectionKey<TabsContext> = Symbol('neura-tabs');
/** The variant a trigger inherits: its list's, else the tabs' (Blade's @aware). */
const TABS_VARIANT: InjectionKey<() => string | undefined> = Symbol('neura-tabs-variant');

const value = { type: [String, Number] as PropType<string | number>, required: true as const };

export const Tabs = defineComponent({
    name: 'NeuraTabs',
    props: {
        /** The active tab, with v-model (what Livewire's activeTab is to the view). */
        modelValue: { type: [String, Number] as PropType<string | number | null>, default: undefined },
        /** The tab that starts active. Without it, the first trigger is, once mounted. */
        defaultTab: { type: [String, Number] as PropType<string | number>, default: undefined },
        /** line or pills; the config's tabs.variant when not given. */
        variant: { type: String, default: undefined },
    },
    emits: ['update:modelValue'],
    setup(props, { slots, emit }) {
        const root = ref<HTMLElement | null>(null);
        const own = ref<string | null>(filledValue(props.defaultTab) ? tabKey(props.defaultTab) : null);
        const active = computed(() => (props.modelValue !== undefined ? tabKey(props.modelValue) : own.value));
        const ready = ref(false);
        const direction = ref(1);
        const select = (next: string) => {
            own.value = next;
            emit('update:modelValue', next);
        };
        provide(TABS, { active: () => active.value, ready: () => ready.value, select });
        provide(TABS_VARIANT, () => props.variant);

        // Once mounted: no tab given, the first trigger's.
        onMounted(() => {
            ready.value = true;
            if (active.value === null && root.value) {
                const first = tabTriggers(root.value)[0]?.dataset.tabTrigger;
                if (first !== undefined) select(first);
            }
        });
        // The next panel comes in from the side its trigger is on.
        watch(active, (now, previous) => {
            if (!root.value || now === previous) return;
            const side = tabDirection(findTabTrigger(root.value, previous)?.getBoundingClientRect(), findTabTrigger(root.value, now)?.getBoundingClientRect());
            if (side !== null) direction.value = side;
        });

        return () => h('div', { ref: root, class: TABS_CLASS, style: { '--nk-tab-dir': direction.value }, 'data-slot': 'tabs' }, slots.default?.());
    },
});

/** The triggers' row, with the indicator that slides under (line) or behind (pills) the active one. */
export const TabsList = defineComponent({
    name: 'NeuraTabsList',
    props: { variant: { type: String, default: undefined } },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const tabs = inject(TABS, null);
        const inherited = inject(TABS_VARIANT, () => undefined);
        const given = () => props.variant ?? inherited();
        provide(TABS_VARIANT, given);
        const name = computed(() => tabsVariantName(given(), kit.value.config));
        const indicatorClass = computed(() => tabsIndicatorClass(name.value, kit.value.config));
        const list = ref<HTMLElement | null>(null);
        const indicator = ref<HTMLElement | null>(null);
        const box = ref<TabBox | null>(null);
        let follower: TabIndicator | null = null;
        const active = () => tabs?.active() ?? null;

        const follow = () => {
            follower?.destroy();
            follower = indicatorClass.value && list.value ? createTabIndicator(list.value, () => indicator.value, (next) => (box.value = next)) : null;
            follower?.sync(active(), false);
        };
        onMounted(follow);
        watch(indicatorClass, () => nextTick(follow));
        watch(active, (now) => follower?.sync(now, true), { flush: 'post' });
        onBeforeUnmount(() => {
            follower?.destroy();
            follower = null;
        });

        return () =>
            h('div', { ref: list, class: tabsListClass(name.value, kit.value.config), role: 'tablist', 'data-slot': 'tab-list' }, [
                indicatorClass.value
                    ? h('span', { ref: indicator, style: box.value ? tabBoxStyle(box.value) : HIDDEN, 'aria-hidden': 'true', 'data-slot': 'tab-indicator', class: indicatorClass.value })
                    : null,
                slots.default?.(),
            ]);
    },
});

export const TabsTrigger = defineComponent({
    name: 'NeuraTabsTrigger',
    props: { value, variant: { type: String, default: undefined } },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const tabs = inject(TABS, null);
        const inherited = inject(TABS_VARIANT, () => undefined);

        return () => {
            const key = tabKey(props.value);
            const selected = tabs !== null && key !== null && tabs.active() === key;

            return h(
                'button',
                {
                    type: 'button',
                    role: 'tab',
                    'data-state': selected ? 'active' : 'inactive',
                    'aria-selected': selected ? 'true' : 'false',
                    'data-tab-trigger': key ?? '',
                    class: tabsTriggerClass(tabsVariantName(props.variant ?? inherited(), kit.value.config), kit.value.config),
                    onClick: () => {
                        if (key !== null) tabs?.select(key);
                    },
                },
                slots.default?.(),
            );
        };
    },
});

/** A tab's panel: it comes in from the side of the move, and leaves at once. */
export const TabsContent = defineComponent({
    name: 'NeuraTabsContent',
    inheritAttrs: false,
    props: { value },
    setup(props, { slots, attrs }) {
        const tabs = inject(TABS, null);
        const panel = ref<HTMLElement | null>(null);
        const shown = () => {
            const key = tabKey(props.value);
            const active = tabs?.active() ?? null;

            // Until mounted, as the server drew it: with no tab given, every panel shows.
            return tabs?.ready() ? active === key : active === null || active === key;
        };
        const { stage } = usePresence(shown, panel, false, false);

        return () =>
            h(
                'div',
                {
                    ...attrs,
                    ref: panel,
                    role: 'tabpanel',
                    // Alpine drops aria-hidden when false (it keeps "false" only for pressed, checked, expanded, selected).
                    'aria-hidden': shown() ? undefined : 'true',
                    class: stagedClass(cx(TABS_CONTENT_CLASS, normalizeClass(attrs.class)), stage.value, TAB_MOTION),
                    ...(stage.value === 'hidden' ? { style: [attrs.style, HIDDEN] } : attrs.style === undefined ? {} : { style: attrs.style }),
                    'data-slot': 'tab-content',
                },
                slots.default?.(),
            );
    },
});

// ---- Timeline ---------------------------------------------------------------------------

/** The line, then the items. Its attributes go on its root, which the view leaves without them. */
export const Timeline = defineComponent({
    name: 'NeuraTimeline',
    props: { variant: { type: String, default: 'vertical' } },
    setup(props, { slots }) {
        return () => {
            const horizontal = props.variant === 'horizontal';

            return h('div', { class: TIMELINE_CLASS }, [h('div', { class: timelineLineClass(horizontal) }), h('div', { class: timelineListClass(horizontal) }, slots.default?.())]);
        };
    },
});

export const TimelineItem = defineComponent({
    name: 'NeuraTimelineItem',
    props: {
        title: { type: String, default: undefined },
        description: { type: String, default: undefined },
        /** An icon from any set (or the `icon` slot), drawn in a disc instead of the dot. */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        date: { type: String, default: undefined },
        active: { type: Boolean, default: false },
        completed: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        return () => {
            const icon = iconNode(props.icon, slots.icon?.(), TIMELINE_ICON_CLASS, 'icon');
            const body = slots.default?.();
            const hasBody = filled(body);

            return h('div', { class: TIMELINE_ITEM_CLASS }, [
                h('div', { class: TIMELINE_MARKER_CLASS }, [h('div', { class: timelineMarkerClass(props.active, props.completed, icon !== null) }, icon ? [icon] : [])]),
                text(props.title) || text(props.description) || text(props.date) || hasBody
                    ? h('div', { class: TIMELINE_BODY_CLASS }, [
                          text(props.date) ? h(Text, { class: TIMELINE_DATE_CLASS }, () => props.date) : null,
                          text(props.title) ? h(Heading, { level: 'h4', size: 'sm', class: TIMELINE_TITLE_CLASS }, () => props.title) : null,
                          text(props.description) ? h(Text, { class: TIMELINE_DESCRIPTION_CLASS }, () => props.description) : null,
                          hasBody ? h('div', { class: TIMELINE_SLOT_CLASS }, body) : null,
                      ])
                    : null,
            ]);
        };
    },
});
