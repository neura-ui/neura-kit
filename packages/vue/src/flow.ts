import { computed, defineComponent, h, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useId, watch, type PropType, type StyleValue } from 'vue';
import {
    FLOW_ARROW,
    FLOW_EMPTY,
    FLOW_EVENTS,
    FLOW_FOREIGN_KEY,
    FLOW_MARKERS,
    FLOW_MARKS,
    FLOW_PRIMARY_KEY,
    createFlow,
    flowBackground,
    flowIcon,
    flowIconNames,
    flowMap,
    flowMarkerId,
    flowNodeView,
    flowRootClasses,
    flowSettings,
    flowZoom,
    type FlowEventDetails,
    type FlowIconName,
    type FlowNode,
    type FlowSnapshot,
    type FlowState,
    type FlowValue,
    type FlowWords,
} from '../../shared/src/flow';
import { cx } from '../../shared/src/utils';
import { slottedIcon, type Icon } from './icon';
import { useNeuraKit } from './provider';

/** x-show, beside the style the element has. */
const shown = (on: unknown, style?: StyleValue): StyleValue => (on ? style : [style, { display: 'none' }]);

function drawing(name: FlowIconName) {
    const { size, d, width, joined, className, hidden } = flowIcon(name);

    return h('svg', { class: className, viewBox: `0 0 ${size} ${size}`, fill: width ? 'none' : 'currentColor', 'aria-hidden': hidden ? 'true' : undefined }, [
        h('path', width ? { d, stroke: 'currentColor', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': joined ? 'round' : undefined } : { d }),
    ]);
}

/** A row's key: both are in the page, the script measures nothing in them. */
const KEY = { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

const stay = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
};

/** A node, its own component: what is written to it draws it alone. */
const FlowNodeBox = defineComponent({
    name: 'NeuraFlowNode',
    props: {
        flow: { type: Object as PropType<FlowState>, required: true },
        node: { type: Object as PropType<FlowNode>, required: true },
        words: { type: Object as PropType<FlowWords>, required: true },
    },
    setup(props) {
        return () => {
            const { flow, words } = props;
            const view = flowNodeView(flow, props.node, words);
            const { id } = view;
            /** A connector: what is pressed stays in it. */
            const port = (look: string, kind: 'source' | 'target', handle: string, title: string, style: StyleValue, channel = 'main', inside?: ReturnType<typeof h>[], key?: string) =>
                h(
                    'button',
                    {
                        key,
                        type: 'button',
                        class: `flow-port ${look}`,
                        'data-handle': kind,
                        'data-handle-id': handle,
                        'data-channel': channel,
                        title,
                        style,
                        onPointerdown: (event: PointerEvent) => {
                            stay(event);
                            flow.onHandlePointerDown(event, id, handle, kind);
                        },
                    },
                    inside,
                );
            const action = (name: FlowIconName, title: string, run: () => void) =>
                h(
                    'button',
                    {
                        type: 'button',
                        class: 'flow-action',
                        title,
                        onClick: (event: MouseEvent) => {
                            event.stopPropagation();
                            run();
                        },
                    },
                    [drawing(name)],
                );
            const title = () => h('p', { class: 'flow-title' }, view.label);
            const sub = () => h('p', { class: 'flow-sub', style: shown(view.described) }, view.description);

            return h(
                'div',
                {
                    class: view.className,
                    'data-node-id': id,
                    'data-shape': view.shape,
                    'data-status': view.status ?? undefined,
                    style: view.style,
                    onPointerdown: (event: PointerEvent) => flow.onNodePointerDown(event, id),
                    onPointerenter: () => flow.traceNode(id),
                    onPointerleave: () => flow.traceNode(null),
                    onDblclick: () => flow.openNode(id),
                },
                [
                    port('in', 'target', 'in', words.input, shown(view.input)),
                    port('out is-top', 'source', 'ai', words.agent, shown(view.sub), 'ai'),
                    h('div', { class: 'flow-card' }, [
                        h('div', { class: 'flow-icon', style: shown(view.icon) }, [
                            h('img', { style: shown(view.image), src: view.image, alt: '', draggable: 'false' }),
                            h('span', { class: 'flow-glyph', style: shown(!view.image), innerHTML: view.glyph }),
                        ]),
                        h('div', { class: 'flow-meta', style: shown(view.inside) }, [
                            title(),
                            sub(),
                            h(
                                'div',
                                { class: 'flow-steps', style: shown(view.steps.length) },
                                view.steps.map((step, index) => h('span', { key: index, class: 'flow-step' }, step)),
                            ),
                        ]),
                        h(
                            'div',
                            { class: 'flow-rows', style: shown(view.table) },
                            view.rows.map((row) =>
                                h('div', { key: row.id, class: row.className, onPointerenter: () => flow.traceRow(id, row.id), onPointerleave: () => flow.traceNode(id) }, [
                                    h('span', { class: 'flow-row-key', 'aria-hidden': 'true' }, [
                                        h('svg', { ...KEY, style: shown(row.key === 'pk') }, [h('circle', { cx: '5.5', cy: '10.5', r: '3' }), h('path', { d: FLOW_PRIMARY_KEY })]),
                                        h('svg', { ...KEY, style: shown(row.key === 'fk') }, [h('path', { d: FLOW_FOREIGN_KEY })]),
                                    ]),
                                    h('span', { class: 'flow-row-label' }, row.label),
                                    h('span', { class: 'flow-row-type', style: shown(row.type) }, row.type ?? ''),
                                ]),
                            ),
                        ),
                        h('span', { class: 'flow-led', 'aria-hidden': 'true', style: shown(view.led) }),
                        h('span', { class: 'flow-badge', style: shown(view.badged), 'data-status': view.status ?? undefined }, view.badge),
                        h('div', { class: 'flow-note', style: shown(view.note) }, [
                            h('p', { class: 'flow-note-title', style: shown(view.titled) }, view.title),
                            h('p', { class: 'flow-note-text' }, view.text),
                        ]),
                        h('span', { class: 'flow-mark', 'aria-hidden': 'true', style: shown(view.mark) }, FLOW_MARKS.map(drawing)),
                    ]),
                    h('span', { class: 'flow-bolt', 'aria-hidden': 'true', style: shown(view.bolt) }, [drawing('bolt')]),
                    h('div', { class: 'flow-caption', style: shown(view.below) }, [title(), sub()]),
                    ...view.outputs.map((out) =>
                        port(
                            'out',
                            'source',
                            out.id,
                            out.title,
                            shown(view.connectable, out.place),
                            'main',
                            [h('span', { class: 'flow-port-plus', style: shown(out.plus), 'aria-hidden': 'true' }, '+'), h('span', { class: 'flow-port-label', style: shown(out.label) }, out.label)],
                            `out-${out.id}`,
                        ),
                    ),
                    ...view.rows.map((row) =>
                        h('span', { key: `row-${row.id}`, class: 'contents' }, [
                            port('in is-row', 'target', row.id, row.label, shown(view.connectable, row.place)),
                            port('out is-row', 'source', row.id, row.label, shown(view.connectable, row.place)),
                        ]),
                    ),
                    // An agent's sub-connectors only take: the script starts no link from a target.
                    ...view.inputs.map((input) => port(cx('in is-bottom', input.required && 'is-required'), 'target', input.id, input.label, input.place, 'ai', [h('span', { class: 'flow-port-label' }, input.text)], `ai-${input.id}`)),
                    h('div', { class: 'flow-actions', style: shown(view.actions), onPointerdown: (event: PointerEvent) => event.stopPropagation() }, [
                        action('run', words.run, () => flow.runNode(id)),
                        action('toggle', view.toggle, () => flow.toggleNode(id)),
                        action('remove', words.remove, () => flow.removeNode(id)),
                    ]),
                ],
            );
        };
    },
});

const flag = { type: Boolean as PropType<boolean | null>, default: undefined };
const word = { type: String as PropType<string | null>, default: undefined };
const number = { type: [Number, String] as PropType<number | string | null>, default: undefined };
const told = (detail: unknown) => typeof detail === 'object';

/**
 * <neura::flow> in Vue, drawn as its Blade view draws it and run by the same script
 * (shared/src/flow.ts): nodes dragged on a grid and linked port to port, a view panned and zoomed,
 * a selection, keys, a toolbar and a map. The diagram is v-model, or `default-value`; what a page
 * asks of the flow (`addNode()`, `fitView()`…) is on its template ref (FlowHandle). Each event of
 * the script is an emit, and still leaves the root as a DOM event (`flow-connect`…).
 */
export const Flow = defineComponent({
    name: 'NeuraFlow',
    inheritAttrs: false,
    props: {
        /** The nodes, the edges and, if the app holds it, the viewport (v-model). Taken when it changes. */
        modelValue: { type: Object as PropType<FlowValue | null>, default: undefined },
        /** The diagram to start with, without v-model. */
        defaultValue: { type: Object as PropType<FlowValue | null>, default: undefined },
        /** The icons a node's `data.icon` can name: name => component or vnode of any icon set. */
        icons: { type: Object as PropType<Record<string, Icon>>, default: undefined },
        /** The flow's height, any CSS length. */
        height: word,
        minZoom: number,
        maxZoom: number,
        /** The wheel moves the view, where it does not zoom. */
        panOnScroll: flag,
        panOnDrag: flag,
        /** The wheel zooms at the pointer. */
        zoomOnWheelScroll: flag,
        zoomOnPinch: flag,
        /** Another name for `fitViewOnInit`. */
        autoCenter: flag,
        fitViewOnInit: flag,
        /** The toolbar's corner: 'bottom left', 'top right'… */
        toolbarClasses: word,
        /** 'dots', 'grid' or 'none'. */
        backgroundClasses: word,
        /** Another name for `nodesConnectable`. */
        connectable: flag,
        direction: { type: String as PropType<'lr' | 'tb' | null>, default: undefined },
        snapToGrid: flag,
        gridSize: number,
        showMinimap: flag,
        showToolbar: flag,
        /** How a connection is drawn; the theme's without it. */
        edgeType: { type: String as PropType<'bezier' | 'smoothstep' | null>, default: undefined },
        defaultEdgeAnimated: flag,
        nodesDraggable: flag,
        nodesConnectable: flag,
        elementsSelectable: flag,
        /** The look of the whole flow: 'classic' or 'signal'. */
        theme: word,
        /** The shape of the nodes that name none: card, node, trigger, agent, sub, note, table. */
        shape: word,
        /** The card style of the nodes that name none: elevated, outline, soft, solid. */
        variant: word,
        /** Run, deactivate and delete over a hovered node. */
        nodeActions: flag,
        /** A hovered node, or table row, lights what it feeds and is fed by. */
        trace: flag,
    },
    emits: {
        'update:modelValue': (diagram: FlowSnapshot) => told(diagram),
        /** `flow-change`: the diagram after a move, a link, a deletion, a zoom… */
        change: (diagram: FlowSnapshot) => told(diagram),
        /** `flow-init`: the view is settled, once. */
        init: (detail: FlowEventDetails['flow-init']) => told(detail),
        connect: (detail: FlowEventDetails['flow-connect']) => told(detail),
        /** `flow-edge-update`: an end moved along its node, or to another one. */
        edgeUpdate: (detail: FlowEventDetails['flow-edge-update']) => told(detail),
        /** `flow-edge-insert`: the + of a connection, where a new step should go. */
        edgeInsert: (detail: FlowEventDetails['flow-edge-insert']) => told(detail),
        nodeAdd: (detail: FlowEventDetails['flow-node-add']) => told(detail),
        nodeSelect: (detail: FlowEventDetails['flow-node-select']) => told(detail),
        nodeRun: (detail: FlowEventDetails['flow-node-run']) => told(detail),
        nodeToggle: (detail: FlowEventDetails['flow-node-toggle']) => told(detail),
        /** `flow-node-open`: a double-click, to open the node's settings. */
        nodeOpen: (detail: FlowEventDetails['flow-node-open']) => told(detail),
        nodesDeleted: (detail: FlowEventDetails['flow-nodes-deleted']) => told(detail),
    },
    setup(props, { attrs, emit, expose }) {
        const kit = useNeuraKit();
        const root = shallowRef<HTMLElement | null>(null);
        const canvas = shallowRef<HTMLElement | null>(null);
        const edgeLayer = shallowRef<SVGGElement | null>(null);
        // In the page: the nodes are drawn from then on, as Alpine draws them.
        const live = ref(false);
        const markerId = flowMarkerId(useId() ?? '');
        const settings = computed(() => flowSettings(props, markerId, kit.value.config, kit.value.t));
        const engine = createFlow(
            settings.value.engine,
            {
                root: () => root.value,
                canvas: () => canvas.value,
                edgeLayer: () => edgeLayer.value,
                controlled: () => props.modelValue !== undefined,
                emitted(name, detail) {
                    if (name === 'flow-change') emit('update:modelValue', detail as FlowSnapshot);
                    (emit as (event: string, detail: unknown) => void)(FLOW_EVENTS[name], detail);
                },
                reactive: (state) => reactive(state) as typeof state,
            },
            props.modelValue ?? props.defaultValue,
        );
        const { flow } = engine;

        expose(engine.handle);
        onMounted(() => {
            engine.attach();
            live.value = true;
        });
        onBeforeUnmount(() => engine.detach());
        watch(
            () => JSON.stringify(settings.value.engine),
            () => engine.configure(settings.value.engine),
        );
        watch(
            () => props.icons,
            () => engine.readIcons(),
            { flush: 'post' },
        );
        // Deep: an app may write into the diagram it holds.
        watch(
            () => props.modelValue,
            (value) => value !== undefined && engine.receive(value),
            { deep: true },
        );

        const tool = (name: FlowIconName, title: string, onClick: () => void, more: { class?: string; disabled?: boolean } = {}) =>
            h('button', { type: 'button', onClick, title, ...more, class: cx('flow-btn', more.class) }, [drawing(name)]);

        return () => {
            const { className, height, words } = settings.value;
            const { class: theirs, style, ...others } = attrs;
            const map = flowMap(flow);

            return h(
                'div',
                {
                    'data-nk-flow': '',
                    ...others,
                    ref: root,
                    class: cx(className, theirs as string, flowRootClasses(flow)),
                    style: [{ height, minHeight: '200px' }, style] as StyleValue,
                },
                [
                    h(
                        'div',
                        {
                            ref: canvas,
                            class: cx('flow-canvas', flow.background),
                            tabindex: 0,
                            role: 'application',
                            'aria-label': words.editor,
                            style: flowBackground(flow),
                            onPointerdown: (event: PointerEvent) => flow.onCanvasPointerDown(event),
                        },
                        [
                            h('div', { class: 'flow-world', style: { transform: flow.transformStyle } }, [
                                h(
                                    'svg',
                                    {
                                        class: 'flow-edges',
                                        width: '5000',
                                        height: '5000',
                                        'aria-hidden': 'true',
                                        onPointerdown: (event: PointerEvent) => flow.onEdgesSvgPointerDown(event),
                                        onClick: (event: MouseEvent) => flow.onEdgesSvgClick(event),
                                    },
                                    [
                                        h(
                                            'defs',
                                            FLOW_MARKERS.map(([suffix, look]) =>
                                                h(
                                                    'marker',
                                                    { id: markerId + suffix, viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '10', markerHeight: '10', markerUnits: 'userSpaceOnUse', orient: 'auto' },
                                                    [h('path', { d: FLOW_ARROW, class: `flow-arrow${look}` })],
                                                ),
                                            ),
                                        ),
                                        // The script's: it draws the connections in it.
                                        h('g', { ref: edgeLayer }),
                                        h('path', { class: 'flow-preview', style: shown(flow.isConnecting), d: flow.connectionPreviewPath, fill: 'none', 'marker-end': `url(#${markerId}-on)` }),
                                    ],
                                ),
                                h('div', { class: 'flow-nodes' }, live.value ? flow.nodes.map((node) => h(FlowNodeBox, { key: node.id, flow, node, words })) : []),
                            ]),
                        ],
                    ),
                    h(
                        'div',
                        { hidden: true, 'data-flow-icons': '' },
                        flowIconNames(props.icons).map((name) => h('span', { key: name, 'data-flow-icon': name }, [slottedIcon(props.icons?.[name])])),
                    ),
                    h('div', { class: 'flow-empty', style: shown(live.value && !flow.nodes.length) }, [
                        h('span', { class: 'flow-empty-icon', 'aria-hidden': 'true' }, [
                            h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, [
                                ...FLOW_EMPTY.steps.map(([x, y]) => h('rect', { x, y, width: '7', height: '6', rx: '1.75' })),
                                h('path', { d: FLOW_EMPTY.line }),
                            ]),
                        ]),
                        h('strong', null, words.empty),
                        h('span', null, words.start),
                    ]),
                    h('div', { class: cx('flow-tools', flow.toolbarClass), style: shown(live.value && flow.showToolbar) }, [
                        h('div', { class: 'flow-bar', role: 'toolbar', 'aria-label': words.controls }, [
                            tool('zoomOut', words.zoomOut, () => flow.zoomOut()),
                            h('button', { type: 'button', class: 'flow-zoom', onClick: () => flow.zoomAtCenter(1), title: words.actualSize }, flowZoom(flow)),
                            tool('zoomIn', words.zoomIn, () => flow.zoomIn()),
                            h('span', { class: 'flow-sep', 'aria-hidden': 'true' }),
                            tool('fit', words.fit, () => flow.fitView()),
                            tool('removeSelection', words.removeSelection, () => flow.deleteSelection(), { class: 'is-delete', disabled: !flow.selectedNodeIds.length && !flow.selectedEdgeIds.length }),
                        ]),
                    ]),
                    h('div', { class: 'flow-map', style: shown(live.value && flow.showMinimap && flow.nodes.length), 'aria-hidden': 'true' }, [
                        h('div', { class: 'flow-map-canvas' }, [
                            ...(live.value ? map.nodes.map((node) => h('div', { key: node.id, class: node.className, style: node.place })) : []),
                            h('div', { class: 'flow-map-view', style: map.view }),
                        ]),
                    ]),
                ],
            );
        };
    },
});
