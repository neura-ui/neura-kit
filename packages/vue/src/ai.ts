import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, watch, type PropType } from 'vue';
import {
    THINKING_CHEVRON_PATH,
    TODO_ACTIVE_PATH,
    TODO_CHECK_PATH,
    TODO_CHEVRON_PATH,
    TODO_DONE_PATH,
    TODO_LIST_PATH,
    WS_ARROW_PATH,
    WS_CHECK_PATH,
    WS_CHEVRON_PATH,
    WS_GLOBE_PATH,
    WS_GLOBE_SPLINES,
    WS_GLOBE_VALUES,
    WS_SEARCH_PATH,
    changedProps,
    searchPlace,
    thinkingPlace,
    todoPlace,
    dispatchFrom,
    seenProps,
    thinkingMachine,
    thinkingSize,
    thinkingSteps,
    todoHasStatus,
    todoItems,
    todoMachine,
    todoTiming,
    webSearchDone,
    webSearchMachine,
    webSources,
    type TodoItem,
    type WebSearchSource,
} from '../../shared/src/ai';
import { phpInt } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { cx, isBlank, prefersReducedMotion } from './utils';

/**
 * The AI widgets: <neura::thinking-state>, <neura::web-search> and <neura::todo-list> in Vue,
 * drawn as their Blade views draw them and run as their Alpine scripts run them
 * (shared/src/ai.ts). Data that changes after the first drawing goes to the script's sync():
 * only the props that changed, so a panel the user opened stays open.
 */

/** The machine started once in the page, stopped as the widget goes; new props, then, to sync(). */
function live(
    machine: { start(reduced: boolean): void; stop(): void; sync(next: any): void },
    props: () => Record<string, unknown>,
    place: Parameters<typeof changedProps>[2],
) {
    const seen = seenProps(props());
    watch(
        props,
        () => {
            const next = changedProps(seen, props(), place);
            if (next) machine.sync(next);
        },
        { deep: true },
    );
    onMounted(() => machine.start(prefersReducedMotion()));
    onBeforeUnmount(() => machine.stop());
}

const thinkingProps = {
    /** The text; with reasoning, the text while thinking (thinkingLabel first). */
    label: { type: String, default: undefined },
    size: { type: String as PropType<'xs' | 'sm' | 'md' | 'lg' | 'xl'>, default: 'md' },
    /** The shimmer. */
    animate: { type: Boolean, default: true },
    /** The steps: with any, the widget shows them, then folds them under "Thought for Ns". */
    reasoning: { type: Array as PropType<string[] | null>, default: undefined },
    /** Each step's wait with autoPlay (ms); 800 each by default. */
    delays: { type: Array as PropType<number[] | null>, default: undefined },
    /** The seconds "Thought for" names; the delays' sum by default. */
    duration: { type: Number, default: undefined },
    /** The steps shown one by one, then folded. */
    autoPlay: { type: Boolean, default: false },
    done: { type: Boolean, default: false },
    /** Done: the steps shown. */
    open: { type: Boolean, default: false },
    /** The steps' height before they scroll (px). */
    maxHeight: { type: Number, default: 180 },
    thinkingLabel: { type: String, default: undefined },
    /** "Thought for {seconds}s". */
    thoughtFor: { type: String, default: undefined },
    /** How many steps are shown, while thinking (an app that streams them). */
    revealed: { type: Number, default: undefined },
};

const ThinkingReasoning = defineComponent({
    name: 'NeuraThinkingReasoning',
    inheritAttrs: false,
    props: thinkingProps,
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const viewport = ref<HTMLElement | null>(null);
        const stream = ref<HTMLElement | null>(null);
        const machine = thinkingMachine(
            {
                steps: thinkingSteps(props.reasoning),
                delays: props.delays,
                duration: props.duration,
                autoPlay: props.autoPlay,
                done: props.done,
                open: props.open,
                maxHeight: phpInt(props.maxHeight),
                thoughtFor: props.thoughtFor ?? kit.value.t('thoughtFor'),
                revealed: props.revealed,
            },
            () => version.value++,
        );
        // Measured after each drawing, as the script's $nextTick does.
        onUpdated(() => machine.measure(stream.value));
        live(machine, () => ({ steps: props.reasoning, revealed: props.revealed, done: props.done, open: props.open, duration: props.duration }), thinkingPlace);

        return () => {
            void version.value;
            const { t } = kit.value;
            const done = machine.done;

            return h('div', { 'data-slot': 'thinking-state', 'data-variant': 'reasoning', role: 'status', 'aria-live': 'polite', ...attrs, class: cx('nk-thinking-reasoning w-full max-w-xl', attrs.class as string) }, [
                h(
                    'button',
                    {
                        type: 'button',
                        class: cx('nk-tr-header group flex w-full items-center gap-1.5 text-left', thinkingSize(props.size), done && 'nk-tr-header--clickable cursor-pointer'),
                        'aria-expanded': machine.expanded ? 'true' : 'false',
                        'aria-label': t('toggleThought'),
                        onClick: () => machine.toggle(viewport.value),
                        disabled: !done,
                    },
                    [
                        done
                            ? h('span', { class: 'nk-tr-label font-medium text-fg-secondary tracking-tight' }, machine.summaryLabel)
                            : h('span', { class: 'nk-tr-label nk-tr-shimmer inline-block font-medium tracking-tight', 'data-animate': props.animate ? 'true' : 'false' }, props.thinkingLabel ?? props.label ?? t('thinkingEllipsis')),
                        done
                            ? h('svg', { class: cx('nk-tr-chevron size-3 shrink-0 text-fg-muted transition-transform duration-fast ease-standard', machine.open && 'nk-tr-chevron--open'), viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [
                                  h('path', { d: THINKING_CHEVRON_PATH, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
                              ])
                            : null,
                    ],
                ),
                h(
                    'div',
                    {
                        ref: viewport,
                        class: cx('nk-tr-viewport overflow-hidden transition-[height,margin] duration-standard ease-standard', machine.scrollable && 'nk-tr-viewport--scroll overflow-y-auto'),
                        style: { height: `${machine.viewH}px`, marginTop: machine.expanded && machine.viewH > 0 ? '6px' : '0px', WebkitMaskImage: machine.mask, maskImage: machine.mask },
                        onScroll: (event: Event) => machine.scrollable && machine.onScroll(event.currentTarget as HTMLElement),
                    },
                    [
                        h(
                            'div',
                            { ref: stream, class: 'nk-tr-stream flex flex-col transition-transform duration-fast ease-standard', style: { gap: `${machine.gap}px`, transform: `translateY(${machine.translate}px)` } },
                            machine.steps.slice(0, machine.count).map((line, i) => h('p', { key: i, class: 'nk-tr-sentence m-0 text-sm leading-5 text-fg-secondary' }, String(line))),
                        ),
                    ],
                ),
            ]);
        };
    },
});

export const ThinkingState = defineComponent({
    name: 'NeuraThinkingState',
    inheritAttrs: false,
    props: thinkingProps,
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();

        return () => {
            if (thinkingSteps(props.reasoning).length) return h(ThinkingReasoning, { ...props, ...attrs });
            const nodes = slots.default?.();
            const size = thinkingSize(props.size);

            return h(
                'span',
                { 'data-slot': 'thinking-state', 'data-animate': props.animate ? 'true' : 'false', role: 'status', 'aria-live': 'polite', ...attrs, class: cx('inline-block font-medium tracking-tight select-none', size, props.animate ? '' : 'text-fg-secondary', attrs.class as string) },
                nodes && !isBlank(nodes) ? nodes : (props.label ?? kit.value.t('thinking')),
            );
        };
    },
});

export interface WebSearchDoneDetail {
    query: string | null;
    sources: Array<Record<string, unknown>>;
}

export const WebSearch = defineComponent({
    name: 'NeuraWebSearch',
    inheritAttrs: false,
    props: {
        query: { type: String, default: '' },
        sources: { type: Array as PropType<WebSearchSource[]>, default: () => [] },
        /** The sources found one by one (their discover and finish), for a demo. */
        autoPlay: { type: Boolean, default: false },
        /** With autoPlay: played again and again. */
        loop: { type: Boolean, default: false },
        open: { type: Boolean, default: true },
        done: { type: Boolean, default: false },
        /** "Searching". */
        searchingLabel: { type: String, default: undefined },
        /** With no source: "No sources yet". */
        emptyText: { type: String, default: undefined },
        /** Every source done; also sent as a `web-search-done` event, as the Blade view does. */
        onDone: { type: Function as PropType<(detail: WebSearchDoneDetail) => void>, default: undefined },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const sites = webSources(props.sources);
        const machine = webSearchMachine(
            { sources: sites, autoPlay: props.autoPlay, loop: props.loop, open: props.open, done: webSearchDone(props.done, sites) },
            {
                emit(detail) {
                    dispatchFrom(root.value, 'web-search-done', detail);
                    props.onDone?.(detail);
                },
                query: () => String(props.query ?? ''),
            },
            () => version.value++,
        );
        live(machine, () => ({ sources: props.sources, done: props.done, open: props.open }), searchPlace);

        const stroke = { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
        const site = (source: Record<string, unknown>, i: number) => {
            const state = machine.states[i];
            const hidden = source.url ? undefined : { display: 'none' };
            // A link once its source is done: a tab stop that Enter opens; the row's click opens the page.
            const link = { class: 'nk-ws-link', href: state === 'done' ? (machine.sourceHref(source.url) ?? undefined) : undefined, target: '_blank', rel: 'noopener noreferrer', onClick: (event: Event) => event.preventDefault() };
            return h('li', { key: i, class: 'nk-ws-site', 'data-state': state, style: { animationDelay: `${i * 70}ms` }, onClick: () => machine.states[i] === 'done' && machine.openSource(source.url) }, [
                h('a', link, [
                    h('span', { class: 'nk-ws-bullet', 'aria-hidden': 'true' }, [
                        h('span', { class: 'nk-ws-dots' }, [h('svg', { viewBox: '0 0 24 24', width: '16', height: '16', fill: 'none', stroke: 'currentColor' }, [h('circle', { cx: '12', cy: '12', r: '9', 'stroke-width': '1.8', 'stroke-dasharray': '1.8 3.6', 'stroke-linecap': 'round' })])]),
                        h('span', { class: 'nk-ws-globe' }, [
                            h('svg', { viewBox: '0 0 12 12', width: '12', height: '12', fill: 'none', stroke: 'currentColor', 'stroke-width': '0.85', 'stroke-linecap': 'round', style: { overflow: 'visible' } }, [
                                h('circle', { cx: '6', cy: '6', r: '5.7', opacity: '0.9' }),
                                h('line', { x1: '0.3', y1: '6', x2: '11.7', y2: '6', opacity: '0.9' }),
                                h('path', { d: WS_GLOBE_PATH, opacity: '0.9' }, [
                                    h('animate', { attributeName: 'd', dur: '7.2s', begin: '0s', repeatCount: 'indefinite', calcMode: 'spline', keyTimes: '0;0.25;0.5;0.75;1', keySplines: WS_GLOBE_SPLINES, values: WS_GLOBE_VALUES }),
                                ]),
                            ]),
                        ]),
                        h('span', { class: 'nk-ws-check' }, [h('svg', { viewBox: '0 0 24 24', width: '16', height: '16', ...stroke, 'stroke-width': '1.6' }, [h('path', { d: WS_CHECK_PATH })])]),
                    ]),
                    h('span', { class: 'nk-ws-site-title' }, source.title == null ? '' : String(source.title)),
                    h('span', { class: 'nk-ws-sep', 'aria-hidden': 'true', style: hidden }, '·'),
                    h('span', { class: 'nk-ws-url', style: hidden }, source.url == null ? '' : String(source.url)),
                    h('span', { class: 'nk-ws-arrow', 'aria-hidden': 'true' }, [h('svg', { width: '10', height: '10', viewBox: '0 0 24 24', ...stroke }, [h('path', { d: WS_ARROW_PATH })])]),
                ]),
            ]);
        };

        return () => {
            void version.value;
            const { t } = kit.value;
            const text = String(props.query ?? '');
            const count = webSources(props.sources).length;

            return h('div', { 'data-slot': 'web-search', ...attrs, ref: root, class: cx('nk-ws', attrs.class as string), 'data-state': machine.done ? 'done' : 'loading', role: 'status', 'aria-live': 'polite' }, [
                h('div', { class: 'nk-ws-row' }, [
                    h('span', { class: 'nk-ws-search-icon', 'aria-hidden': 'true' }, [h('svg', { width: '14', height: '14', viewBox: '0 0 24 24', ...stroke }, [h('path', { d: WS_SEARCH_PATH })])]),
                    h('span', { class: 'nk-ws-label' }, [
                        h('span', { class: cx('nk-ws-shimmer', machine.done && 'nk-ws-shimmer-done') }, [props.searchingLabel ?? t('searching'), ...(text !== '' ? [' ', h('span', { class: 'nk-ws-quote' }, `“${text}”`)] : [])]),
                        h('button', { type: 'button', class: 'nk-ws-chevron', 'aria-label': t('toggleSearchResults'), 'aria-expanded': machine.open ? 'true' : 'false', onClick: () => machine.toggle() }, [
                            h('svg', { width: '10', height: '10', viewBox: '0 0 24 24', ...stroke, 'aria-hidden': 'true' }, [h('path', { d: WS_CHEVRON_PATH })]),
                        ]),
                    ]),
                ]),
                h('div', { class: cx('nk-ws-collapsible', !machine.open && 'nk-ws-collapsed') }, [
                    h('div', { class: 'nk-ws-collapsible-inner' }, [
                        count === 0
                            ? h('p', { class: 'nk-ws-empty mt-2 text-sm text-fg-muted' }, props.emptyText ?? t('webSearchEmpty'))
                            : h('div', { class: 'nk-ws-results' }, [h('span', { class: 'nk-ws-rail', 'aria-hidden': 'true' }), h('ul', { class: 'nk-ws-list' }, machine.sources.map(site))]),
                    ]),
                ]),
            ]);
        };
    },
});

export interface TodoListDoneDetail {
    items: string[];
    current: number;
}

export const TodoList = defineComponent({
    name: 'NeuraTodoList',
    inheritAttrs: false,
    props: {
        /** Labels, or { label, status } (pending, active or done). */
        items: { type: Array as PropType<Array<string | TodoItem>>, default: () => [] },
        /** "To-dos". */
        title: { type: String, default: undefined },
        /** The item in progress: -1 none yet, past the last all done. Labels with a status set it. */
        current: { type: Number, default: null },
        /** Labels without a status, done one by one, for a demo. */
        autoPlay: { type: Boolean, default: false },
        startDelay: { type: Number, default: 700 },
        stepMs: { type: Number, default: 2250 },
        collapsed: { type: Boolean, default: false },
        done: { type: Boolean, default: false },
        /** Every item done; also sent as a `todo-list-done` event, as the Blade view does. */
        onDone: { type: Function as PropType<(detail: TodoListDoneDetail) => void>, default: undefined },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const machine = todoMachine(
            { items: todoItems(props.items), hasStatus: todoHasStatus(props.items), current: props.current, autoPlay: props.autoPlay, ...todoTiming(props.startDelay, props.stepMs), collapsed: props.collapsed, done: props.done },
            (detail) => {
                dispatchFrom(root.value, 'todo-list-done', detail);
                props.onDone?.(detail);
            },
            () => version.value++,
        );
        live(machine, () => ({ items: props.items, current: props.current, done: props.done, collapsed: props.collapsed }), todoPlace);

        const line = { fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
        const icon = (className: string, path: string, width: string) => h('svg', { class: className, viewBox: '0 0 24 24', width: '16', height: '16' }, [h('path', { d: path, ...line, 'stroke-width': width })]);

        return () => {
            void version.value;
            const { t } = kit.value;

            return h('div', { 'data-slot': 'todo-list', ...attrs, ref: root, class: cx('nk-todo', attrs.class as string, machine.collapsed && 'nk-todo-collapsed-card') }, [
                h('button', { type: 'button', class: 'nk-todo-head', 'aria-expanded': String(!machine.collapsed), 'aria-label': t('toggleTodos'), onClick: () => machine.toggle() }, [
                    h('span', { class: 'nk-todo-head-icon' }, [
                        machine.allDone ? h('svg', { class: 'nk-todo-head-check', viewBox: '0 0 24 24', width: '16', height: '16', 'aria-hidden': 'true' }, [h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: TODO_CHECK_PATH, fill: 'currentColor' })]) : null,
                        machine.running
                            ? h('span', { class: 'nk-todo-head-pie', style: { '--todo-pie': `${machine.pct}%` }, 'aria-hidden': 'true' }, [
                                  h('svg', { class: 'nk-todo-head-pie-ring', viewBox: '0 0 24 24' }, [h('circle', { cx: '12', cy: '12', r: '10.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-dasharray': '2.2 4.4', 'stroke-linecap': 'round' })]),
                              ])
                            : null,
                        !machine.started ? h('svg', { class: 'nk-todo-list-icon', viewBox: '0 0 24 24', width: '16', height: '16', 'aria-hidden': 'true' }, [h('path', { d: TODO_LIST_PATH, ...line, 'stroke-width': '1.6' })]) : null,
                        h('svg', { class: 'nk-todo-chevron', viewBox: '0 0 24 24', width: '16', height: '16', 'aria-hidden': 'true' }, [h('path', { d: TODO_CHEVRON_PATH, ...line, 'stroke-width': '1.8' })]),
                    ]),
                    h('span', { class: 'nk-todo-title' }, props.title ?? t('todos')),
                    h('span', { class: 'nk-todo-count' }, [h('span', { class: 'nk-roll-count' }, machine.countLabel)]),
                ]),
                h('div', { class: cx('nk-todo-collapsible', machine.collapsed && 'nk-todo-collapsed') }, [
                    h('div', { class: 'nk-todo-inner' }, [
                        h(
                            'ul',
                            { class: 'nk-todo-list' },
                            machine.items.map((label, i) => {
                                const done = machine.itemDone(i);
                                const active = machine.itemActive(i);
                                return h('li', { key: i, class: cx('nk-todo-item', done ? 'nk-todo-done' : active ? 'nk-todo-active' : ''), style: { '--todo-i': i } }, [
                                    h('span', { class: 'nk-todo-icon-wrap', 'aria-hidden': 'true' }, [
                                        h('svg', { class: cx('nk-todo-icon', !done && !active && 'nk-todo-icon-on'), viewBox: '0 0 24 24', width: '16', height: '16' }, [
                                            h('circle', { cx: '12', cy: '12', r: '9', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-dasharray': '1.8 3.6', 'stroke-linecap': 'round' }),
                                        ]),
                                        icon(cx('nk-todo-icon nk-todo-icon-strong', active && 'nk-todo-icon-on'), TODO_ACTIVE_PATH, '1.6'),
                                        icon(cx('nk-todo-icon', done && 'nk-todo-icon-on'), TODO_DONE_PATH, '1.6'),
                                    ]),
                                    h('span', { class: 'nk-todo-label', 'data-label': label }, label),
                                ]);
                            }),
                        ),
                    ]),
                ]),
            ]);
        };
    },
});
