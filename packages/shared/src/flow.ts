import { flowShape, flowShapes, flowTheme, flowThemes, flowVariant, flowVariants, componentDefault, roundedClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import {
    createNeuraFlow,
    type FlowConfig,
    type FlowEdge,
    type FlowNode,
    type FlowNodeData,
    type FlowPoint,
    type FlowViewport,
} from '../../laravel/resources/js/features/flow/editor';
import { isIconName, type FlowShape, type FlowStatus, type FlowVariant } from '../../laravel/resources/js/features/flow/shapes';
import { cx, phpFloat, phpInt, phpTruthy } from './utils';

/**
 * <neura::flow> (packages/laravel/resources/views/neura/flow/index.blade.php) for the packages.
 *
 * The diagram's state and gestures are the kit's own script (packages/laravel/resources/js/features/flow/editor.ts),
 * not a copy: createFlow() runs it outside Alpine, and gives it the little it takes from Alpine
 * ($el, $refs, $nextTick, a state that tells of its writes) and the listeners the view binds. What
 * the view works out in PHP is in flowSettings(), what it binds on a node in flowNodeView(). The
 * script draws the connections itself, in the <g> the view leaves empty.
 *
 * Departures from Blade, each a fault of the script or the view:
 * - the script measures the connectors from the flow's root whatever was pressed or hovered. In
 *   Blade `$el` is the element the event was bound on: over a node the connectors are not found, and
 *   the lines move by up to half a pixel; and what is pressed on a page's second flow is remembered
 *   as the first one's zoom;
 * - its window and document listeners go with the component (the script waits for an event Alpine
 *   never sends, so a flow that is gone still takes Delete, Ctrl+A and Ctrl+0 from the page);
 * - the map's view follows the flow's size (the script measures it again at the next move only);
 * - a flow only looked at hides every connector (Blade shows those of a branching card taller than
 *   its shape: their new place is written over what hides them);
 * - the app's `style` adds to the flow's height (Blade writes two style attributes: the height goes).
 */

export type { FlowEdge, FlowNode, FlowNodeData, FlowPoint, FlowShape, FlowStatus, FlowVariant, FlowViewport };

/**
 * A step as the app gives it: a place left out is found for it, three to a row. A node that is
 * there already keeps what its new version leaves out (its place, its size, `draggable`…).
 */
export type FlowNodeInput = Partial<Omit<FlowNode, 'id'>> & { id: string };
/** A connection as the app gives it: out of `sourceHandle` ('out'), into `targetHandle` ('in'). */
export type FlowEdgeInput = Partial<Omit<FlowEdge, 'source' | 'target'>> & { source: string; target: string };

/** The diagram: the view's `nodes` and `edges`, and where it is looked at from (fitted in view without it). */
export interface FlowValue {
    nodes?: FlowNodeInput[];
    edges?: FlowEdgeInput[];
    viewport?: FlowViewport;
}

/** The diagram as the script gives it (`flow-change`, toObject()). */
export type FlowSnapshot = ReturnType<ReturnType<typeof createNeuraFlow>['toObject']>;

/** What each event of the script carries. */
export interface FlowEventDetails {
    'flow-init': { nodes: FlowNode[]; edges: FlowEdge[]; viewport: FlowViewport };
    'flow-change': FlowSnapshot;
    'flow-connect': { edge: FlowEdge };
    'flow-edge-update': { edge: FlowEdge };
    'flow-edge-insert': { edge: FlowEdge; position: FlowPoint | null };
    'flow-node-add': { node: FlowNode };
    'flow-node-select': { ids: string[] };
    'flow-node-run': { node: FlowNode };
    'flow-node-toggle': { node: FlowNode; disabled: boolean };
    'flow-node-open': { node: FlowNode };
    'flow-nodes-deleted': { ids: string[] };
}
export type FlowEventName = keyof FlowEventDetails;

/** Each event under the name the packages give it: `onConnect` in React, `@connect` in Vue. */
export const FLOW_EVENTS = {
    'flow-init': 'init',
    'flow-change': 'change',
    'flow-connect': 'connect',
    'flow-edge-update': 'edgeUpdate',
    'flow-edge-insert': 'edgeInsert',
    'flow-node-add': 'nodeAdd',
    'flow-node-select': 'nodeSelect',
    'flow-node-run': 'nodeRun',
    'flow-node-toggle': 'nodeToggle',
    'flow-node-open': 'nodeOpen',
    'flow-nodes-deleted': 'nodesDeleted',
} as const satisfies Record<FlowEventName, string>;

/** The view's @props, but its nodes, edges and icons. */
export interface FlowSettingsProps {
    /** The flow's height, any CSS length. */
    height?: string | null;
    minZoom?: number | string | null;
    maxZoom?: number | string | null;
    /** The wheel moves the view, where it does not zoom. */
    panOnScroll?: boolean | null;
    panOnDrag?: boolean | null;
    /** The wheel zooms at the pointer. */
    zoomOnWheelScroll?: boolean | null;
    zoomOnPinch?: boolean | null;
    /** Another name for `fitViewOnInit`. */
    autoCenter?: boolean | null;
    fitViewOnInit?: boolean | null;
    /** The toolbar's corner: 'bottom left', 'top right'… */
    toolbarClasses?: string | null;
    /** 'dots', 'grid' or 'none'. */
    backgroundClasses?: string | null;
    /** Another name for `nodesConnectable`. */
    connectable?: boolean | null;
    direction?: 'lr' | 'tb' | null;
    snapToGrid?: boolean | null;
    gridSize?: number | string | null;
    showMinimap?: boolean | null;
    showToolbar?: boolean | null;
    /** How a connection is drawn; the theme's without it. */
    edgeType?: 'bezier' | 'smoothstep' | null;
    defaultEdgeAnimated?: boolean | null;
    nodesDraggable?: boolean | null;
    nodesConnectable?: boolean | null;
    elementsSelectable?: boolean | null;
    /** The look of the whole flow: 'classic' or 'signal'. */
    theme?: string | null;
    /** The shape of the nodes that name none: card, node, trigger, agent, sub, note, table. */
    shape?: string | null;
    /** The card style of the nodes that name none: elevated, outline, soft, solid. */
    variant?: string | null;
    /** Run, deactivate and delete over a hovered node. */
    nodeActions?: boolean | null;
    /** A hovered node, or table row, lights what it feeds and is fed by. */
    trace?: boolean | null;
}

type Translate = (key: string, params?: Readonly<Record<string, string | number>>, otherwise?: string) => string;

export type FlowWords = ReturnType<typeof flowWords>;

/** The words the view asks of the app's translations, under their English text. */
function flowWords(t: Translate) {
    return {
        editor: t('Flow editor'),
        input: t('Input'),
        output: t('Output'),
        agent: t('Connect to an agent'),
        run: t('Run step'),
        activate: t('Activate'),
        deactivate: t('Deactivate'),
        remove: t('Delete'),
        empty: t('Empty flow'),
        start: t('Add nodes to start building your workflow.'),
        controls: t('Flow controls'),
        zoomIn: t('Zoom in'),
        zoomOut: t('Zoom out'),
        fit: t('Fit view'),
        removeSelection: t('Delete selection'),
    };
}

/** What the view works out in PHP: the root's look, the words, and the script's configuration. */
export function flowSettings(props: FlowSettingsProps, markerId: string, config: NeuraKitStyleConfig = {}, t: Translate = (key) => key) {
    const on = (value: unknown, otherwise: boolean) => phpTruthy(value ?? otherwise);
    const theme = flowTheme(props.theme, config);
    const look = flowThemes()[theme] ?? {};

    return {
        className: cx('flow', look.class ?? `flow-t-${theme}`, roundedClass(componentDefault('flow', 'rounded', config), config)),
        height: props.height ?? '500px',
        words: flowWords(t),
        engine: {
            minZoom: phpFloat(props.minZoom ?? 0.25),
            maxZoom: phpFloat(props.maxZoom ?? 2.5),
            panOnScroll: on(props.panOnScroll, true),
            panOnDrag: on(props.panOnDrag, true),
            zoomOnWheelScroll: on(props.zoomOnWheelScroll, true),
            zoomOnPinch: on(props.zoomOnPinch, true),
            fitViewOnInit: phpTruthy(props.fitViewOnInit ?? props.autoCenter ?? true),
            snapToGrid: on(props.snapToGrid, true),
            gridSize: phpInt(props.gridSize ?? 16),
            showMinimap: on(props.showMinimap, true),
            showToolbar: on(props.showToolbar, true),
            edgeType: props.edgeType ?? look.edgeType ?? 'bezier',
            defaultEdgeAnimated: on(props.defaultEdgeAnimated, false),
            nodesDraggable: on(props.nodesDraggable, true),
            nodesConnectable: phpTruthy(props.nodesConnectable ?? props.connectable ?? true),
            elementsSelectable: on(props.elementsSelectable, true),
            direction: props.direction ?? 'lr',
            toolbarPosition: props.toolbarClasses ?? 'bottom left',
            background: props.backgroundClasses ?? 'dots',
            markerId,
            shape: flowShape(props.shape ?? look.shape ?? null, config) as FlowShape,
            variant: flowVariant(props.variant, config) as FlowVariant,
            theme,
            shapes: { ...flowShapes(), ...look.shapes } as FlowConfig['shapes'],
            variants: flowVariants(),
            nodeActions: on(props.nodeActions, true),
            trace: on(props.trace, true),
        } satisfies FlowConfig,
    };
}

export type FlowSettings = ReturnType<typeof flowSettings>;

/** The view's id for its arrow heads (flow-arrow- and a uniqid()), made from a framework's stable id. */
export function flowMarkerId(stable: string): string {
    let hash = 0x811c9dc5;
    for (const char of stable) {
        hash ^= char.charCodeAt(0);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return `flow-arrow-${hash.toString(16).padStart(8, '0')}`;
}

/** The icons the view renders for the script: those a node can name. */
export const flowIconNames = (icons: Record<string, unknown> | null | undefined): string[] => Object.keys(icons ?? {}).filter(isIconName);

/* ------------------------------------------------------------- plain data */

/** An object literal or an array: neither an element, a class of the app's, nor a framework's node. */
function isPlain(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null || '$$typeof' in value || '__v_isVNode' in value) return false;
    const proto = Object.getPrototypeOf(value);

    return proto === Object.prototype || proto === null || Array.isArray(value);
}

/** A copy that shares nothing with the script's state, or the app's: plain data, whatever watches it. */
export function plain<T>(value: T): T {
    if (Array.isArray(value)) return value.map(plain) as T;
    if (!isPlain(value)) return value;

    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, plain(inner)])) as T;
}

/** The same data; a key left undefined is a key left out. */
export function same(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (!isPlain(a) || !isPlain(b) || Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a) && a.length !== (b as unknown as unknown[]).length) return false;
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[key], b[key])) return false;

    return true;
}

/* ------------------------------------------------------------- the script */

type NeuraFlow = ReturnType<typeof createNeuraFlow>;

/** What the script is given in Alpine's place. */
export interface FlowHost {
    root(): HTMLElement | null;
    canvas(): HTMLElement | null;
    /** The <g> the script draws the connections in. */
    edgeLayer(): SVGGElement | null;
    /** The state, told of its writes (Alpine.reactive): the page is drawn anew on a microtask after one. */
    reactive<T extends object>(state: T): T;
    /** Whether the app holds the diagram, and gives back each one it is sent. */
    controlled(): boolean;
    /** An event of the script, once sent from the root. */
    emitted<K extends FlowEventName>(name: K, detail: FlowEventDetails[K]): void;
}

/** What an app can ask of a flow: the methods a Blade page calls on it. */
export interface FlowHandle {
    /** The flow's root. */
    readonly element: HTMLElement | null;
    /** The diagram, as `onChange` gives it. */
    toObject(): FlowSnapshot;
    /** The live node: what is written to it (`node.data = {…}`) is drawn. */
    getNode(id: string): FlowNode | undefined;
    addNode(node: Partial<FlowNode>): FlowNode;
    removeNodes(ids: string[]): void;
    /** Deactivates a node, or activates it again. */
    toggleNode(id: string): void;
    /** Null when the two are connected already. */
    addEdge(edge: FlowEdgeInput): FlowEdge | null;
    updateEdge(id: string, patch: Partial<Omit<FlowEdge, 'id'>>): FlowEdge | null;
    removeEdges(ids: string[]): void;
    selectNodes(ids: string[], options?: { additive?: boolean }): void;
    selectEdge(id: string, options?: { additive?: boolean }): void;
    clearSelection(): void;
    deleteSelection(): void;
    fitView(options?: { padding?: number }): void;
    setViewport(viewport: Partial<FlowViewport>): void;
    zoomIn(factor?: number): void;
    zoomOut(factor?: number): void;
    /** A point of the window as a place in the diagram, to drop a new node there. */
    screenToFlow(clientX: number, clientY: number): FlowPoint;
    /** Draws the connections anew, after a live node was moved by hand. */
    refreshEdges(): void;
}

/** Snapshots an app has yet to give back; past that many it is not giving them back. */
const SENT = 60;

export function createFlow(settings: FlowConfig, host: FlowHost, initial: FlowValue | null | undefined) {
    let config = settings;
    let given: FlowValue = plain(initial ?? {});
    const sent: FlowSnapshot[] = [];
    const made = createNeuraFlow({ ...config, nodes: list(given.nodes) as FlowNode[], edges: list(given.edges) as FlowEdge[], ...(given.viewport ? { fitViewOnInit: false } : {}) });
    const emit = made.emit;
    const boot = made.bootViewport;
    const ticks = new Set<ReturnType<typeof setTimeout>>();
    const refs = {
        get canvas() {
            return host.canvas() ?? undefined;
        },
        get edgeLayer() {
            return host.edgeLayer() ?? undefined;
        },
    };

    Object.defineProperties(made, {
        $el: { configurable: true, get: () => host.root() ?? undefined },
        $refs: { configurable: true, get: () => refs },
        // Alpine's: once the page is drawn, a task later.
        $nextTick: {
            configurable: true,
            get: () => (fn: () => void) => {
                const tick = setTimeout(() => {
                    ticks.delete(tick);
                    fn();
                });
                ticks.add(tick);
            },
        },
    });
    const flow = host.reactive(
        Object.assign(made, {
            /** The canvas's size, last seen: the map's view hangs on it. */
            _size: '',
            // Sent from the root as the script sends it, and handed to the app: as plain data.
            emit(name: string, detail: unknown = {}) {
                const payload = plain(detail);
                emit.call(flow, name, payload);
                if (name === 'flow-change' && host.controlled()) {
                    sent.push(plain(payload) as FlowSnapshot);
                    if (sent.length > SENT) sent.shift();
                }
                host.emitted(name as FlowEventName, payload as never);
            },
            // The app's own viewport before the one remembered for the page.
            bootViewport() {
                const waiting = !flow._viewportReady;
                boot.call(flow);
                if (waiting && flow._viewportReady && given.viewport) flow.setViewport(given.viewport, { emit: false });
            },
        }),
    );

    let attached: Array<() => void> = [];
    const listen = (target: EventTarget, type: string, run: (event: any) => void) => {
        target.addEventListener(type, run, { passive: false });
        attached.push(() => target.removeEventListener(type, run));
    };
    // The connections, once what was just written is drawn (a microtask, asked for before this one).
    const redrawEdges = () => queueMicrotask(() => attached.length && flow.refreshEdges());

    /** Each node's own size, where it is not its shape's: the script writes the measure over both. */
    const ownSizes = () => {
        const shaped = createNeuraFlow({ ...config, nodes: flow.nodes.map(({ id, type, data }) => ({ id, type, data }) as FlowNode), edges: [] }).nodes;

        return new Map(flow.nodes.map(({ id, width, height }, index) => [id, { ...(width === shaped[index].width ? {} : { width }), ...(height === shaped[index].height ? {} : { height }) }]));
    };

    return {
        flow,
        /** The same state, not watched: quicker to read, for a page drawn whole at each write. */
        state: made as FlowState,

        /** In the page: the script's init(), and the listeners the view binds that a framework cannot. */
        attach() {
            const root = host.root();
            const canvas = host.canvas();
            if (!root || !canvas) return;
            flow.init();
            // The script lets its own listeners go on this event, which nothing in Alpine sends.
            attached.push(() => root.dispatchEvent(new Event('alpine:destroying')));
            listen(canvas, 'wheel', (event: WheelEvent) => {
                event.preventDefault();
                flow.onWheel(event);
            });
            listen(canvas, 'touchstart', (event: TouchEvent) => flow.onTouchStart(event));
            listen(canvas, 'touchmove', (event: TouchEvent) => flow.onTouchMove(event));
            listen(canvas, 'touchend', () => flow.onTouchEnd());
            listen(canvas, 'touchcancel', () => flow.onTouchEnd());
            listen(window, 'pointermove', (event: PointerEvent) => flow.onCanvasPointerMove(event));
            listen(window, 'pointerup', (event: PointerEvent) => flow.onCanvasPointerUp(event));
            listen(window, 'pointercancel', (event: PointerEvent) => flow.onCanvasPointerUp(event));
            const measure = () => {
                flow._size = `${canvas.clientWidth} ${canvas.clientHeight}`;
            };
            measure();
            const watch = new ResizeObserver(measure);
            watch.observe(canvas);
            attached.push(() => watch.disconnect());
        },

        /** Out of the page: nothing listens any more, and nothing is left to run. */
        detach() {
            for (const undo of attached.splice(0)) undo();
            for (const tick of ticks) clearTimeout(tick);
            ticks.clear();
            cancelAnimationFrame(flow._raf);
            flow._raf = 0;
        },

        /** The icons drawn for the script anew: it reads them once, at init(). */
        readIcons() {
            const drawn = host.root()?.querySelectorAll<HTMLElement>(':scope > [data-flow-icons] > [data-flow-icon]') ?? [];
            const icons = Object.fromEntries([...drawn].map((el) => [el.dataset.flowIcon, el.innerHTML.trim()]));
            if (!same(icons, plain(flow._icons))) flow._icons = icons;
        },

        /**
         * The app's diagram, when it changes: only what it changed is drawn. One of the script's
         * own snapshots coming back changes nothing, even once a later one has been sent. What a
         * snapshot does not hold (a node's own size, `draggable`…) stays until the app says otherwise.
         */
        receive(value: FlowValue | null | undefined) {
            const next = plain(value ?? {});
            if (same(next, given)) return;
            const before = given;
            given = next;
            const echo = sent.findIndex((one) => same(next.nodes, one.nodes) && same(next.edges, one.edges) && (!next.viewport || same(next.viewport, one.viewport)));
            if (echo >= 0) {
                sent.splice(0, echo + 1);
                return;
            }
            // The app's own: what it was sent before is out of date.
            sent.length = 0;

            if (!same(next.nodes, before.nodes)) {
                const sizes = ownSizes();
                const nodes = createNeuraFlow({
                    ...config,
                    edges: [],
                    nodes: list(next.nodes).map((raw) => {
                        const node = flow.getNode(String(raw.id));
                        if (!node) return raw;
                        const { draggable, selectable, connectable } = node;

                        return { position: { ...node.position }, ...sizes.get(node.id), draggable, selectable, connectable, ...raw, selected: flow.isNodeSelected(node.id) };
                    }) as FlowNode[],
                }).nodes;
                const ids = new Set(nodes.map((node) => node.id));
                if (!same(nodes, plain(flow.nodes))) flow.nodes = nodes;
                if (flow.selectedNodeIds.some((id) => !ids.has(id))) flow.selectedNodeIds = flow.selectedNodeIds.filter((id) => ids.has(id));
            }
            if (!same(next.edges, before.edges)) {
                const ends = (edge: FlowEdgeInput) => [edge.source, edge.target, edge.sourceHandle ?? 'out', edge.targetHandle ?? 'in'].join('\n');
                const edges = createNeuraFlow({
                    ...config,
                    nodes: [],
                    // A connection without an id keeps the one the script gave it.
                    edges: list(next.edges).map((raw) => {
                        const edge = flow.edges.find((one) => (raw.id ? one.id === String(raw.id) : ends(one) === ends(raw)));

                        return edge ? { ...raw, id: edge.id, selected: flow.isEdgeSelected(edge.id) } : raw;
                    }) as FlowEdge[],
                }).edges;
                const ids = new Set(edges.map((edge) => edge.id));
                if (!same(edges, plain(flow.edges))) flow.edges = edges;
                if (flow.selectedEdgeIds.some((id) => !ids.has(id))) flow.selectedEdgeIds = flow.selectedEdgeIds.filter((id) => ids.has(id));
            }
            if (next.viewport && !same(next.viewport, before.viewport)) flow.setViewport(next.viewport, { emit: false });
            redrawEdges();
        },

        /**
         * New props. The script reads its look once, as it is made: a flow made with the new one
         * lends its functions, its settings that changed, the size of the nodes that had their
         * shape's and the drawing of the connections that had the look's.
         */
        configure(next: FlowConfig) {
            if (same(next, config)) return;
            const old = createNeuraFlow(config) as any;
            const fresh = createNeuraFlow(next) as any;
            const sizes = ownSizes();
            const sized = createNeuraFlow({ ...next, nodes: flow.nodes.map(({ id, type, data }) => ({ id, type, data, ...sizes.get(id) }) as FlowNode), edges: [] }).nodes;
            config = next;
            for (const [key, field] of Object.entries(Object.getOwnPropertyDescriptors(fresh))) {
                const { value } = field as PropertyDescriptor;
                // Neither the getters, which read the flow they are on, nor the state.
                if (value === undefined || typeof value === 'object') continue;
                if (typeof value === 'function' ? !OURS.has(key) : old[key] !== value) (flow as any)[key] = value;
            }
            flow.nodes.forEach((node, index) => {
                node.width = sized[index].width;
                node.height = sized[index].height;
            });
            if (old.edgeType !== fresh.edgeType) {
                for (const edge of flow.edges) if (edge.type === old.edgeType) edge.type = fresh.edgeType;
            }
            redrawEdges();
        },

        handle: {
            get element() {
                return host.root();
            },
            toObject: () => plain(flow.toObject()),
            getNode: (id) => flow.getNode(String(id)),
            addNode: (node) => flow.getNode(flow.addNode(plain(node)).id)!,
            removeNodes: (ids) => flow.removeNodes(ids),
            toggleNode: (id) => flow.toggleNode(id),
            addEdge: (edge) => plain(flow.addEdge(plain(edge))),
            updateEdge: (id, patch) => plain(flow.updateEdge(id, plain(patch))),
            removeEdges: (ids) => flow.removeEdges(ids),
            selectNodes: (ids, options) => flow.selectNodes(ids, options),
            selectEdge: (id, options) => flow.selectEdge(id, options),
            clearSelection: () => flow.clearSelection(),
            deleteSelection: () => flow.deleteSelection(),
            fitView: (options) => flow.fitView(options),
            setViewport: (viewport) => flow.setViewport(viewport),
            zoomIn: (factor) => flow.zoomIn(factor),
            zoomOut: (factor) => flow.zoomOut(factor),
            screenToFlow: (clientX, clientY) => flow.screenToFlow(clientX, clientY),
            refreshEdges: () => flow.refreshEdges(),
        } satisfies FlowHandle as FlowHandle,
    };
}

/** What a flow keeps of its own when it takes another's functions: ours, and those the script bound at init(). */
const OURS = new Set(['emit', 'bootViewport', '_onKeyDown', '_onKeyUp', '_onNavigated']);

/** `is_array($nodes) ? $nodes : []` */
const list = <T>(value: T[] | null | undefined): T[] => (Array.isArray(value) ? value : []);

export type FlowEngine = ReturnType<typeof createFlow>;
export type FlowState = NeuraFlow & { _size: string };

/* --------------------------------------------------- what the view binds */

/** x-text: nothing for null and undefined. */
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** A style the script writes as text, as React and Vue take it. */
function styles(css: string): Record<string, string> {
    const pairs = css.split(';').filter((part) => part.includes(':'));

    return Object.fromEntries(
        pairs.map((part) => {
            const at = part.indexOf(':');
            const name = part.slice(0, at).trim();

            return [name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()), part.slice(at + 1).trim()];
        }),
    );
}

/** A node as the view binds it: every x-show, :class, :style, :title and x-text of its template. */
export function flowNodeView(flow: FlowState, node: FlowNode, words: FlowWords) {
    const data = node.data ?? {};
    const shape = flow.shapeOf(node);
    const ports = flow.portsOf(node);
    const status = flow.statusOf(node);
    const note = shape === 'note';

    return {
        id: node.id,
        shape,
        status,
        className: cx('flow-node', ...flow.nodeClasses(node)),
        style: styles(flow.nodeStyle(node)),
        connectable: flow.nodesConnectable,
        input: flow.nodesConnectable && ports.mainIn,
        sub: ports.aiOut,
        icon: !note,
        image: data.image ? String(data.image) : '',
        /** HTML: an icon the page drew, or a glyph the script escaped. */
        glyph: flow.iconHtml(node),
        inside: flow.labelInside(node),
        below: flow.labelBelow(node),
        label: flow.nodeLabel(node),
        described: Boolean(data.description),
        description: text(data.description),
        steps: flow.nodeSteps(node),
        table: shape === 'table',
        rows: flow.tableRows(node).map((row, index) => ({ ...row, className: cx('flow-row', ...flow.rowClasses(node, row)), place: styles(flow.rowPortStyle(index)) })),
        led: !note && shape !== 'sub',
        badged: shape === 'card' && Boolean(data.status),
        badge: text(data.status),
        note,
        titled: Boolean(data.label),
        title: text(data.label),
        text: text(data.text || data.description || ''),
        mark: Boolean(status) && shape !== 'card' && !note,
        bolt: flow.isTrigger(node) && (shape === 'trigger' || shape === 'card'),
        outputs: flow.mainOutputs(node).map((out) => ({ id: out.id, label: text(out.label), title: out.label || words.output, place: styles(flow.handleSourceStyle(node, out.id)), plus: !flow.hasOutgoing(node.id, out.id) })),
        inputs: flow.aiInputs(node).map((input, index) => ({ ...input, text: input.label + (input.required ? ' *' : ''), place: styles(flow.aiInputStyle(node, index)) })),
        actions: flow.hasActions(node),
        toggle: flow.isDisabled(node) ? words.activate : words.deactivate,
    };
}

export type FlowNodeLook = ReturnType<typeof flowNodeView>;

/** The map in the corner: a mark a node, and what the canvas shows of them. */
export function flowMap(flow: FlowState) {
    // Measured from the canvas, which tells of no change itself.
    void flow._size;
    const { x, y, w, h } = flow.minimapViewport;
    const box = (at: { x: number; y: number; w: number; h: number }) => ({ left: `${at.x}%`, top: `${at.y}%`, width: `${at.w}%`, height: `${at.h}%` });

    return { nodes: flow.minimapNodes.map((node) => ({ id: node.id, className: cx('flow-map-node', node.selected && 'is-on'), place: box(node) })), view: box({ x, y, w, h }) };
}

/** The root's :class. */
export const flowRootClasses = (flow: FlowState): string => cx(flow.isConnecting && 'is-connecting', (flow._pan.active || flow._spaceDown) && 'is-panning', flow.tracing && 'is-tracing');

/** The zoom as the toolbar writes it. */
export const flowZoom = (flow: FlowState): string => `${Math.round(flow.viewport.zoom * 100)}%`;

/** The arrow heads' markers, by what each ends its id and its class with. */
export const FLOW_MARKERS = [
    ['', ''],
    ['-on', ' is-on'],
    ['-success', ' is-success'],
    ['-error', ' is-error'],
] as const;

/** The canvas's pattern, which moves and grows with the view. */
export const flowBackground = (flow: FlowState) => styles(flow.backgroundStyle);

/** The view's drawings: filled, or stroked at a width with round ends (`joined`: and round joins). */
export interface FlowIcon {
    size: 16 | 20;
    d: string;
    width?: string;
    joined?: boolean;
    className?: string;
    /** Marked aria-hidden itself (in a mark, what holds it is). */
    hidden?: boolean;
}

const FLOW_ICONS = {
    success: { size: 16, d: 'M4 8.5l2.5 2.5L12 5.5', width: '2', joined: true, className: 'flow-mark-success' },
    error: { size: 16, d: 'M8 4.5v4M8 11.2v.1', width: '2', className: 'flow-mark-error' },
    running: { size: 16, d: 'M13.5 8A5.5 5.5 0 1 1 8 2.5', width: '2', className: 'flow-mark-running' },
    waiting: { size: 16, d: 'M8 4.5V8l2.2 1.6', width: '1.8', joined: true, className: 'flow-mark-waiting' },
    bolt: { size: 16, d: 'M9.2 1.5 3.5 9h3.8l-.9 5.5L12.5 7H8.6l.6-5.5Z' },
    run: { size: 16, d: 'M5 3.6v8.8a.6.6 0 0 0 .9.5l7-4.4a.6.6 0 0 0 0-1L5.9 3.1a.6.6 0 0 0-.9.5Z', hidden: true },
    toggle: { size: 16, d: 'M8 2.5v5M4.6 4.4a5 5 0 1 0 6.8 0', width: '1.6', hidden: true },
    remove: { size: 16, d: 'M3.5 4.5h9M6.5 4.5V3h3v1.5M5 4.5l.5 8h5l.5-8', width: '1.5', joined: true, hidden: true },
    zoomIn: { size: 20, d: 'M10 4v12M4 10h12', width: '1.75', hidden: true },
    zoomOut: { size: 20, d: 'M4 10h12', width: '1.75', hidden: true },
    fit: { size: 20, d: 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4', width: '1.75', joined: true, hidden: true },
    removeSelection: { size: 20, d: 'M5 6h10M8 6V4h4v2M7 6v9a1 1 0 001 1h4a1 1 0 001-1V6', width: '1.75', joined: true, hidden: true },
} satisfies Record<string, FlowIcon>;
export type FlowIconName = keyof typeof FLOW_ICONS;
export const flowIcon = (name: FlowIconName): FlowIcon => FLOW_ICONS[name];

/** The execution state's four marks: the CSS shows the one of the node's status. */
export const FLOW_MARKS = ['success', 'error', 'running', 'waiting'] as const;

/** An arrow head, and a table row's keys. */
export const FLOW_ARROW = 'M 0 1.2 L 8 5 L 0 8.8 Z';
export const FLOW_PRIMARY_KEY = 'm7.6 8.4 5.9-5.9M11.5 4.5l1.5 1.5';
export const FLOW_FOREIGN_KEY = 'M6.5 9.5 9.5 6.5M7 4.5l1-1a2.8 2.8 0 0 1 4 4l-1 1M9 11.5l-1 1a2.8 2.8 0 0 1-4-4l1-1';
