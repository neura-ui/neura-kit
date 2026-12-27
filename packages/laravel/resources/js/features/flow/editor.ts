/**
 * The flow editor's state and gestures, free of any framework: index.ts registers it with Alpine
 * for the Blade view, and the React and Vue packages run the same code (packages/shared/src/flow.ts).
 * What it takes from Alpine: `$el`, `$refs.canvas`, `$refs.edgeLayer`, `$nextTick` and being told of
 * each write.
 */
import {
    agentInputs,
    canConnect,
    cssColor,
    isIconName,
    labelPlacement,
    nodeLineage,
    particleCount,
    portsFor,
    resolveShape,
    resolveStatus,
    resolveVariant,
    rowLineage,
    rowPortTop,
    tableHeight,
    tableRows,
    verticalPath,
} from './shapes';
import type { FlowChannel, FlowShape, FlowVariant } from './shapes';
/**
 * NeuraKit Flow — native n8n-style node editor (no third-party graph libs).
 */

export type FlowPoint = { x: number; y: number };
export type FlowViewport = { x: number; y: number; zoom: number };

export type FlowNodeData = {
    label?: string;
    description?: string;
    icon?: string;
    color?: string;
    status?: string;
    outputs?: Array<{ id: string; label?: string }>;
    [key: string]: unknown;
};

export type FlowNode = {
    id: string;
    type?: string;
    position: FlowPoint;
    data?: FlowNodeData;
    width?: number;
    height?: number;
    selected?: boolean;
    draggable?: boolean;
    selectable?: boolean;
    connectable?: boolean;
};

export type FlowEdge = {
    id: string;
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
    /** Vertical px offset from the source port center (negative = up). */
    sourceOffset?: number;
    /** Vertical px offset from the target port center (negative = up). */
    targetOffset?: number;
    type?: 'bezier' | 'smoothstep';
    animated?: boolean;
    selected?: boolean;
    label?: string;
    /** Execution state of the connection: success, error, running (n8n colours it). */
    status?: string;
};

export type FlowConfig = {
    nodes?: FlowNode[];
    edges?: FlowEdge[];
    minZoom?: number;
    maxZoom?: number;
    panOnScroll?: boolean;
    panOnDrag?: boolean;
    zoomOnWheelScroll?: boolean;
    zoomOnPinch?: boolean;
    fitViewOnInit?: boolean;
    autoCenter?: boolean;
    snapToGrid?: boolean;
    gridSize?: number;
    showMinimap?: boolean;
    showToolbar?: boolean;
    edgeType?: 'bezier' | 'smoothstep';
    defaultEdgeAnimated?: boolean;
    nodesDraggable?: boolean;
    nodesConnectable?: boolean;
    elementsSelectable?: boolean;
    direction?: 'lr' | 'tb';
    toolbarPosition?: string;
    background?: string;
    nodeWidth?: number;
    nodeHeight?: number;
    markerId?: string;
    /** Look of the whole flow (Flow\\Theme pack): classic or signal. */
    theme?: string;
    /** Shape and card style of nodes that name none. */
    shape?: FlowShape;
    variant?: FlowVariant;
    /** Default size per shape, from the Flow\\Shape pack. */
    shapes?: Partial<Record<FlowShape, { width: number; height: number }>>;
    /** Card style => class on the node, from the Flow\\Variant pack. */
    variants?: Record<string, string>;
    /** Run, deactivate and delete buttons over a hovered node. */
    nodeActions?: boolean;
    /** Hovering a node or a table row lights its pipeline and dims the rest. */
    trace?: boolean;
};

type ConnectingState = {
    active: boolean;
    sourceId: string | null;
    sourceHandle: string | null;
    hoverTargetId: string | null;
    cursor: FlowPoint;
};

type ReconnectState = {
    active: boolean;
    edgeId: string | null;
    end: 'source' | 'target' | null;
    cursor: FlowPoint;
    hoverNodeId: string | null;
    /** True while sliding the attachment on the same node (live offset). */
    sliding: boolean;
};

type DragNodeState = {
    active: boolean;
    ids: string[];
    start: FlowPoint;
    origins: Record<string, FlowPoint>;
    moved: boolean;
};

type PanState = {
    active: boolean;
    start: FlowPoint;
    origin: FlowPoint;
};

type EdgeLabel = { group: SVGGElement; rect: SVGRectElement; text: SVGTextElement };

type DrawnEdge = {
    id: string;
    a: FlowPoint;
    b: FlowPoint;
    /** Chosen: its ends can be held. */
    held: boolean;
    path: SVGPathElement;
    label: EdgeLabel | null;
    tools: SVGGElement | null;
};

type PinchState = {
    active: boolean;
    startDistance: number;
    startZoom: number;
};

const DEFAULT_NODE_W = 208;
const DEFAULT_NODE_H = 64;
const SVG_NS = 'http://www.w3.org/2000/svg';
/** What a tile's name takes below it. */
const CAPTION_H = 52;
/** The map's width over its height (.flow-map). */
const MAP_RATIO = 1.6;
/** What the map takes of its corner, and the air around it. */
const MAP_ROOM = { x: 148, y: 100 };

function uid(prefix = 'e'): string {
    return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

function clamp(n: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, n));
}

/** A place, a size or a view of a saved diagram, which may be anything: it ends in a style attribute. */
function measure(value: unknown, otherwise: number): number {
    const number = value === null || value === '' ? NaN : Number(value);
    return Number.isFinite(number) ? number : otherwise;
}

function snap(value: number, size: number): number {
    return Math.round(value / size) * size;
}

function normalizeNode(
    raw: Partial<FlowNode> & { id: string },
    index: number,
    defaults: { w: number; h: number; colGap: number; rowGap: number; size?: (node: Partial<FlowNode>) => { width: number; height: number } | null },
): FlowNode {
    const size = defaults.size?.(raw) ?? null;
    const col = index % 3;
    const row = Math.floor(index / 3);

    return {
        id: String(raw.id),
        type: raw.type ?? 'step',
        position: { x: measure(raw.position?.x, 80 + col * defaults.colGap), y: measure(raw.position?.y, 80 + row * defaults.rowGap) },
        data: { ...(raw.data ?? {}) },
        width: measure(raw.width, size?.width ?? defaults.w),
        height: measure(raw.height, size?.height ?? defaults.h),
        selected: !!raw.selected,
        draggable: raw.draggable,
        selectable: raw.selectable,
        connectable: raw.connectable,
    };
}

function normalizeEdge(
    raw: Partial<FlowEdge> & { source: string; target: string },
    edgeType: 'bezier' | 'smoothstep',
): FlowEdge {
    return {
        id: raw.id ? String(raw.id) : uid('edge'),
        source: String(raw.source),
        target: String(raw.target),
        sourceHandle: raw.sourceHandle ?? 'out',
        targetHandle: raw.targetHandle ?? 'in',
        sourceOffset: typeof raw.sourceOffset === 'number' ? raw.sourceOffset : 0,
        targetOffset: typeof raw.targetOffset === 'number' ? raw.targetOffset : 0,
        type: raw.type ?? edgeType,
        animated: !!raw.animated,
        selected: !!raw.selected,
        label: raw.label,
        status: raw.status,
    };
}

/** Self-loop on one node: out → up → over → down → in (orthogonal). */
function selfLoopPath(sx: number, sy: number, tx: number, ty: number): string {
    const exit = 28;
    const r = 10;
    const lift = 52;
    const top = Math.min(sy, ty) - lift;
    return [
        `M ${sx} ${sy}`,
        `L ${sx + exit - r} ${sy}`,
        `Q ${sx + exit} ${sy} ${sx + exit} ${sy - r}`,
        `L ${sx + exit} ${top + r}`,
        `Q ${sx + exit} ${top} ${sx + exit - r} ${top}`,
        `L ${tx - exit + r} ${top}`,
        `Q ${tx - exit} ${top} ${tx - exit} ${top + r}`,
        `L ${tx - exit} ${ty - r}`,
        `Q ${tx - exit} ${ty} ${tx - exit + r} ${ty}`,
        `L ${tx} ${ty}`,
    ].join(' ');
}

function bezierPath(sx: number, sy: number, tx: number, ty: number): string {
    // Forward only — reverse edges use loopBackPath via edgePath().
    const dist = Math.abs(tx - sx);
    const c = Math.max(60, dist * 0.45);
    return `M ${sx} ${sy} C ${sx + c} ${sy}, ${tx - c} ${ty}, ${tx} ${ty}`;
}

/** Orthogonal U-turn under the nodes (n8n-style), shared by bezier + smoothstep. */
function loopBackPath(sx: number, sy: number, tx: number, ty: number): string {
    const exit = 40;
    const r = 10;
    const around = Math.max(sy, ty) + 56;
    // Right → down → left → up → into target (rounded corners)
    return [
        `M ${sx} ${sy}`,
        `L ${sx + exit - r} ${sy}`,
        `Q ${sx + exit} ${sy} ${sx + exit} ${sy + r}`,
        `L ${sx + exit} ${around - r}`,
        `Q ${sx + exit} ${around} ${sx + exit - r} ${around}`,
        `L ${tx - exit + r} ${around}`,
        `Q ${tx - exit} ${around} ${tx - exit} ${around - r}`,
        `L ${tx - exit} ${ty + r}`,
        `Q ${tx - exit} ${ty} ${tx - exit + r} ${ty}`,
        `L ${tx} ${ty}`,
    ].join(' ');
}

function smoothstepPath(sx: number, sy: number, tx: number, ty: number): string {
    const r = 8;
    const mid = sx + (tx - sx) / 2;
    if (Math.abs(ty - sy) < r * 2) {
        return `M ${sx} ${sy} L ${tx} ${ty}`;
    }
    const dir = ty > sy ? 1 : -1;
    return [
        `M ${sx} ${sy}`,
        `L ${mid - r} ${sy}`,
        `Q ${mid} ${sy} ${mid} ${sy + dir * r}`,
        `L ${mid} ${ty - dir * r}`,
        `Q ${mid} ${ty} ${mid + r} ${ty}`,
        `L ${tx} ${ty}`,
    ].join(' ');
}

/**
 * Where a connection's hover tools (44 × 20) go: off its middle, square to the way it runs there
 * and over it (right of a vertical one), clear of the line and of its label. A press on the line
 * never falls on them.
 */
function besideLine({ middle, before, after }: Record<'middle' | 'before' | 'after', FlowPoint>, labelHalf: number): FlowPoint {
    const run = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    let nx = (after.y - before.y) / run;
    let ny = -(after.x - before.x) / run;
    if (ny > 0.05 || (Math.abs(ny) <= 0.05 && nx < 0)) [nx, ny] = [-nx, -ny];
    const reach = (halfWidth: number, halfHeight: number) => Math.abs(nx) * halfWidth + Math.abs(ny) * halfHeight;
    const off = reach(22, 10) + (labelHalf ? reach(labelHalf, 9) + 4 : 8);
    return { x: middle.x + nx * off, y: middle.y + ny * off };
}

/** One flow per page keeps its zoom across wire:navigate remounts. */
function flowMemoryKey(el: HTMLElement): string {
    const nodes = Array.from(document.querySelectorAll('[data-nk-flow]'));
    const index = Math.max(0, nodes.indexOf(el));
    return `nk-flow-viewport:${location.pathname}:${index}`;
}

function readViewport(key: string): FlowViewport | null {
    try {
        const raw = sessionStorage.getItem(key);
        if (!raw) return null;
        const data = JSON.parse(raw) as Partial<FlowViewport>;
        if (typeof data.x !== 'number' || typeof data.y !== 'number' || typeof data.zoom !== 'number') {
            return null;
        }
        if (![data.x, data.y, data.zoom].every(Number.isFinite)) return null;
        return { x: data.x, y: data.y, zoom: data.zoom };
    } catch {
        return null;
    }
}

function edgePath(
    type: 'bezier' | 'smoothstep',
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    options: { self?: boolean } = {},
): string {
    if (options.self) return selfLoopPath(sx, sy, tx, ty);
    // Reverse connections between different nodes: clean U-turn below.
    if (tx < sx + 16) return loopBackPath(sx, sy, tx, ty);
    return type === 'smoothstep' ? smoothstepPath(sx, sy, tx, ty) : bezierPath(sx, sy, tx, ty);
}

function createNeuraFlow(config: FlowConfig = {}) {
    const nodeW = config.nodeWidth ?? DEFAULT_NODE_W;
    const nodeH = config.nodeHeight ?? DEFAULT_NODE_H;
    const edgeType = config.edgeType ?? 'bezier';
    const fitOnInit = config.fitViewOnInit ?? config.autoCenter ?? true;

    const theme = config.theme ?? 'classic';
    const defaultShape: FlowShape = config.shape ?? 'node';
    const defaultVariant: FlowVariant = config.variant ?? 'elevated';
    const variantClasses = config.variants ?? {};
    // A shape's own size (pack), unless the flow sets one size for every node.
    const sizeFor = (node: Partial<FlowNode>) => {
        if (config.nodeWidth || config.nodeHeight) return null;
        const shape = resolveShape(node, defaultShape);
        const size = config.shapes?.[shape] ?? null;
        // A table grows with its rows.
        if (shape === 'table') return { width: size?.width ?? 240, height: tableHeight(tableRows(node).length) };
        return size;
    };

    const initialNodes = (config.nodes ?? []).map((n, i) =>
        normalizeNode(n, i, { w: nodeW, h: nodeH, colGap: 288, rowGap: 120, size: sizeFor }),
    );
    const initialEdges = (config.edges ?? []).map((e) => normalizeEdge(e as any, edgeType));

    return {
        nodes: initialNodes as FlowNode[],
        edges: initialEdges as FlowEdge[],
        viewport: { x: 0, y: 0, zoom: 1 } as FlowViewport,

        minZoom: config.minZoom ?? 0.25,
        maxZoom: config.maxZoom ?? 2.5,
        panOnScroll: config.panOnScroll ?? true,
        panOnDrag: config.panOnDrag ?? true,
        zoomOnWheelScroll: config.zoomOnWheelScroll ?? true,
        zoomOnPinch: config.zoomOnPinch ?? true,
        snapToGrid: config.snapToGrid ?? true,
        gridSize: config.gridSize ?? 16,
        showMinimap: config.showMinimap ?? true,
        showToolbar: config.showToolbar ?? true,
        edgeType,
        defaultEdgeAnimated: config.defaultEdgeAnimated ?? false,
        nodesDraggable: config.nodesDraggable ?? true,
        nodesConnectable: config.nodesConnectable ?? true,
        elementsSelectable: config.elementsSelectable ?? true,
        direction: config.direction ?? 'lr',
        toolbarPosition: config.toolbarPosition ?? 'bottom left',
        background: config.background ?? 'dots',
        defaultNodeWidth: nodeW,
        defaultNodeHeight: nodeH,
        fitViewOnInit: fitOnInit,
        _viewportReady: false,
        _resize: null as ResizeObserver | null,
        /** The canvas's size, last seen: the map's view hangs on it. */
        _size: '',
        // The flow's own element, held from init(): in a handler Alpine's `$el` is what was pressed.
        // On the flow, as all it holds: the packages lend it the functions of another when its settings change.
        _root: null as HTMLElement | null,
        _watch: null as ResizeObserver | null,
        _onNavigated: () => {},
        markerId: config.markerId || `flow-arrow-${Math.random().toString(36).slice(2, 9)}`,
        nodeActions: config.nodeActions !== false,
        traceEnabled: config.trace !== false,
        /** The node or row being hovered and everything it feeds or is fed by. */
        tracing: null as { nodes: string[]; rows: string[]; edges: string[] } | null,
        _icons: {} as Record<string, string>,

        selectedNodeIds: [] as string[],
        selectedEdgeIds: [] as string[],
        edgesSvg: '',

        connecting: {
            active: false,
            sourceId: null,
            sourceHandle: null,
            hoverTargetId: null,
            cursor: { x: 0, y: 0 },
        } as ConnectingState,

        _reconnect: {
            active: false,
            edgeId: null,
            end: null,
            cursor: { x: 0, y: 0 },
            hoverNodeId: null,
            sliding: false,
        } as ReconnectState,

        _drag: { active: false, ids: [], start: { x: 0, y: 0 }, origins: {}, moved: false } as DragNodeState,
        _pan: { active: false, start: { x: 0, y: 0 }, origin: { x: 0, y: 0 } } as PanState,
        _pinch: { active: false, startDistance: 0, startZoom: 1 } as PinchState,
        _spaceDown: false,
        _raf: 0 as number,
        _ready: false,
        _pointerId: null as number | null,

        get transformStyle(): string {
            const { x, y, zoom } = this.viewport;
            return `translate(${x}px, ${y}px) scale(${zoom})`;
        },

        get backgroundStyle(): string {
            const { x, y, zoom } = this.viewport;
            let size = (this.background === 'grid' ? 24 : 18) * zoom;
            // Seen from afar, every other dot: the canvas never turns to a grey mesh.
            while (size > 0 && size < 12) size *= 2;

            if (this.background === 'dots') {
                // Layer 1 = edge fade (fixed), layer 2 = dots (parallax)
                return [
                    `background-size: auto, ${size}px ${size}px`,
                    `background-position: center, ${x}px ${y}px`,
                ].join(';');
            }

            if (this.background === 'grid') {
                // Layer 1 = fade, layers 2–3 = grid lines
                return [
                    `background-size: auto, ${size}px ${size}px, ${size}px ${size}px`,
                    `background-position: center, ${x}px ${y}px, ${x}px ${y}px`,
                ].join(';');
            }

            return '';
        },

        get isConnecting(): boolean {
            return this.connecting.active || this._reconnect.active;
        },

        get connectionPreviewPath(): string {
            // Live slide keeps the real edge — no dashed preview
            if (this._reconnect.active && this._reconnect.sliding) return '';

            if (this._reconnect.active && this._reconnect.edgeId) {
                const edge = this.edges.find((e) => e.id === this._reconnect.edgeId);
                if (!edge) return '';
                const fixedEnd = this._reconnect.end === 'target' ? 'source' : 'target';
                const fixedNode = this.getNode(fixedEnd === 'source' ? edge.source : edge.target);
                if (!fixedNode) return '';
                const fixed = this.edgePortPoint(
                    fixedNode,
                    fixedEnd === 'source' ? (edge.sourceHandle ?? 'out') : (edge.targetHandle ?? 'in'),
                    fixedEnd,
                    fixedEnd === 'source' ? (edge.sourceOffset ?? 0) : (edge.targetOffset ?? 0),
                );
                const cur = this._reconnect.cursor;
                if (this._reconnect.end === 'target') {
                    const self = this._reconnect.hoverNodeId === edge.source;
                    if (self) {
                        const b = this.edgePortPoint(fixedNode, 'in', 'target', 0);
                        return edgePath(edge.type ?? this.edgeType, fixed.x, fixed.y, b.x, b.y, {
                            self: true,
                        });
                    }
                    return edgePath(edge.type ?? this.edgeType, fixed.x, fixed.y, cur.x, cur.y);
                }
                const self = this._reconnect.hoverNodeId === edge.target;
                if (self) {
                    const a = this.edgePortPoint(fixedNode, 'out', 'source', 0);
                    return edgePath(edge.type ?? this.edgeType, a.x, a.y, fixed.x, fixed.y, {
                        self: true,
                    });
                }
                return edgePath(edge.type ?? this.edgeType, cur.x, cur.y, fixed.x, fixed.y);
            }

            if (!this.connecting.active || !this.connecting.sourceId) return '';
            const src = this.getNode(this.connecting.sourceId);
            if (!src) return '';
            const p = this.handlePoint(src, this.connecting.sourceHandle ?? 'out', 'source');
            if (this.connecting.sourceHandle === 'ai') {
                return verticalPath(p.x, p.y, this.connecting.cursor.x, this.connecting.cursor.y);
            }
            const self = this.connecting.hoverTargetId === this.connecting.sourceId;
            if (self) {
                const b = this.handlePoint(src, 'in', 'target');
                return edgePath(this.edgeType, p.x, p.y, b.x, b.y, { self: true });
            }
            return edgePath(this.edgeType, p.x, p.y, this.connecting.cursor.x, this.connecting.cursor.y);
        },

        get bounds() {
            if (!this.nodes.length) {
                return { minX: 0, minY: 0, maxX: 400, maxY: 300, width: 400, height: 300 };
            }
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            for (const n of this.nodes) {
                const w = n.width ?? this.defaultNodeWidth;
                // A tile, and its name below
                const h = (n.height ?? this.defaultNodeHeight) + (this.labelBelow(n) ? CAPTION_H : 0);
                minX = Math.min(minX, n.position.x);
                minY = Math.min(minY, n.position.y);
                maxX = Math.max(maxX, n.position.x + w);
                maxY = Math.max(maxY, n.position.y + h);
            }
            return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
        },

        /** The canvas's own size, without asking the page to lay itself out again. */
        get canvasSize(): { width: number; height: number } {
            const [width, height] = this._size.split(' ').map(Number);
            if (width > 0 && height > 0) return { width, height };
            const el = (this as any).$refs?.canvas as HTMLElement | undefined;
            return { width: el?.clientWidth ?? 0, height: el?.clientHeight ?? 0 };
        },

        /** What the map shows: every step and what is in view, in the map's own proportions. */
        get mapArea(): { x: number; y: number; w: number; h: number } {
            const b = this.bounds;
            const { zoom, x, y } = this.viewport;
            const { width, height } = this.canvasSize;
            const left = Math.min(b.minX, -x / zoom);
            const top = Math.min(b.minY, -y / zoom);
            const right = Math.max(b.maxX, (width - x) / zoom);
            const bottom = Math.max(b.maxY, (height - y) / zoom);
            const w = Math.max((right - left) * 1.08, (bottom - top) * 1.08 * MAP_RATIO, 1);
            const h = w / MAP_RATIO;
            return { x: (left + right - w) / 2, y: (top + bottom - h) / 2, w, h };
        },

        get minimapNodes() {
            const area = this.mapArea;
            return this.nodes.map((n) => ({
                id: n.id,
                x: ((n.position.x - area.x) / area.w) * 100,
                y: ((n.position.y - area.y) / area.h) * 100,
                w: Math.max(((n.width ?? this.defaultNodeWidth) / area.w) * 100, 3),
                h: Math.max(((n.height ?? this.defaultNodeHeight) / area.h) * 100, 3),
                accent: this.nodeAccent(n),
                selected: this.selectedNodeIds.includes(n.id),
            }));
        },

        get minimapViewport() {
            const area = this.mapArea;
            const { zoom, x, y } = this.viewport;
            const { width, height } = this.canvasSize;
            return {
                x: ((-x / zoom - area.x) / area.w) * 100,
                y: ((-y / zoom - area.y) / area.h) * 100,
                w: (width / zoom / area.w) * 100,
                h: (height / zoom / area.h) * 100,
            };
        },

        get toolbarClass(): string {
            const pos = this.toolbarPosition || 'bottom left';
            const parts: string[] = [];
            if (pos.includes('top')) parts.push('is-top');
            else parts.push('is-bottom');
            if (pos.includes('right')) parts.push('is-right');
            else parts.push('is-left');
            return parts.join(' ');
        },

        init() {
            this._onKeyDown = this._onKeyDown.bind(this);
            this._onKeyUp = this._onKeyUp.bind(this);
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);

            this._root = (this as any).$el as HTMLElement;

            // Icons the nodes name, rendered once by the kit in a hidden container.
            this._root?.querySelectorAll<HTMLElement>('[data-flow-icon]').forEach((el) => {
                if (el.dataset.flowIcon) this._icons[el.dataset.flowIcon] = el.innerHTML.trim();
            });

            // wire:navigate mounts the page before it is painted. A requestAnimationFrame
            // queued here is held until the first click, and that click then runs fitView
            // (~70%). Settle as soon as the canvas has a size instead.
            this._onNavigated = () => {
                if (this._viewportReady) this.refreshEdges();
            };
            document.addEventListener('livewire:navigated', this._onNavigated);

            const canvas = (this as any).$refs?.canvas as HTMLElement | undefined;
            if (canvas) {
                const measure = () => {
                    this._size = `${canvas.clientWidth} ${canvas.clientHeight}`;
                };
                measure();
                this._watch = new ResizeObserver(measure);
                this._watch.observe(canvas);
            }
            (this as any).$nextTick(() => this.bootViewport());
        },

        /** Off the page: it no longer hears the page's keys, nor measures anything. */
        destroy() {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
            document.removeEventListener('livewire:navigated', this._onNavigated);
            this._resize?.disconnect();
            this._resize = null;
            this._watch?.disconnect();
            this._watch = null;
            cancelAnimationFrame(this._raf);
            this._raf = 0;
        },

        bootViewport() {
            const el = (this as any).$refs?.canvas as HTMLElement | undefined;
            if (!el) return;

            if (el.clientWidth === 0 || el.clientHeight === 0) {
                if (this._resize) return;
                this._resize = new ResizeObserver(() => {
                    if (el.clientWidth === 0 || el.clientHeight === 0) return;
                    this._resize?.disconnect();
                    this._resize = null;
                    this.bootViewport();
                });
                this._resize.observe(el);
                return;
            }

            if (this._viewportReady) {
                this.refreshEdges();
                return;
            }

            this._viewportReady = true;
            const saved = this._root ? readViewport(flowMemoryKey(this._root)) : null;
            if (saved) {
                this.setViewport(saved, { emit: false, persist: false });
            } else if (this.fitViewOnInit) {
                this.fitView();
            }

            (this as any).$nextTick(() => {
                this.refreshEdges();
                this._ready = true;
                this.emit('flow-init', {
                    nodes: this.nodes,
                    edges: this.edges,
                    viewport: this.viewport,
                });
            });
        },

        /**
         * SVG namespace paths — innerHTML on <g> creates non-rendering HTML nodes.
         * Everything is measured before the first line is drawn, and what hangs on the drawn
         * lines (their middle, their labels' width) once after the last: a held step follows.
         */
        refreshEdges() {
            const layer = (this as any).$refs?.edgeLayer as SVGGElement | undefined;
            if (!layer) return;

            this.syncNodeSizes();

            const lines: Array<{ edge: FlowEdge; a: FlowPoint; b: FlowPoint }> = [];
            for (const edge of this.edges) {
                // Hide only while reconnecting to another node (not while sliding)
                if (
                    this._reconnect.active &&
                    this._reconnect.edgeId === edge.id &&
                    !this._reconnect.sliding
                ) {
                    continue;
                }

                const src = this.getNode(edge.source);
                const tgt = this.getNode(edge.target);
                if (!src || !tgt) continue;

                lines.push({
                    edge,
                    a: this.edgePortPoint(src, edge.sourceHandle ?? 'out', 'source', edge.sourceOffset ?? 0),
                    b: this.edgePortPoint(tgt, edge.targetHandle ?? 'in', 'target', edge.targetOffset ?? 0),
                });
            }

            const drawing = document.createDocumentFragment();
            const drawn: DrawnEdge[] = [];
            const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

            for (const { edge, a, b } of lines) {
                const sub = this.edgeChannel(edge) === 'ai';
                const isSelf = edge.source === edge.target;
                let d: string;
                if (sub) {
                    d = verticalPath(a.x, a.y, b.x, b.y);
                } else {
                    // Out of the connector's ring, and up to the step: level with both.
                    d = edgePath(edge.type ?? this.edgeType, a.x + (isSelf ? 0 : 4), a.y, b.x - 2, b.y, {
                        self: isSelf,
                    });
                }
                const selected = this.selectedEdgeIds.includes(edge.id);
                const dragging =
                    this._reconnect.active &&
                    this._reconnect.edgeId === edge.id &&
                    this._reconnect.sliding;
                const status = resolveStatus(edge.status);

                const group = document.createElementNS(SVG_NS, 'g');
                group.setAttribute('class', 'flow-edge-group');
                group.setAttribute('data-edge-id', edge.id);
                drawing.appendChild(group);

                const hit = document.createElementNS(SVG_NS, 'path');
                hit.setAttribute('class', 'flow-edge-hit');
                hit.setAttribute('d', d);
                hit.setAttribute('data-edge-id', edge.id);
                hit.setAttribute('fill', 'none');
                group.appendChild(hit);

                const path = document.createElementNS(SVG_NS, 'path');
                const cls = ['flow-edge'];
                if (selected || dragging) cls.push('is-on');
                if (edge.animated || status === 'running') cls.push('is-run');
                if (sub) cls.push('is-sub');
                if (status) cls.push(`is-${status}`);
                if (this.tracing?.edges.includes(edge.id)) cls.push('is-traced');
                path.setAttribute('class', cls.join(' '));
                path.setAttribute('d', d);
                path.setAttribute('data-edge-id', edge.id);
                path.setAttribute('fill', 'none');
                if (!sub) {
                    const marker = selected || dragging ? 'on' : status === 'success' || status === 'error' ? status : '';
                    path.setAttribute('marker-end', `url(#${this.markerId}${marker ? `-${marker}` : ''})`);
                }
                group.appendChild(path);

                // Signal: data dots travelling along a connection that is running.
                const dots = still ? 0 : particleCount(theme, edge);
                for (let i = 0; i < dots; i++) {
                    const dot = document.createElementNS(SVG_NS, 'circle');
                    dot.setAttribute('class', 'flow-particle');
                    dot.setAttribute('r', '3');
                    const motion = document.createElementNS(SVG_NS, 'animateMotion');
                    motion.setAttribute('dur', '1.3s');
                    motion.setAttribute('repeatCount', 'indefinite');
                    motion.setAttribute('path', d);
                    motion.setAttribute('begin', `${(-1.3 * i) / dots}s`);
                    dot.appendChild(motion);
                    group.appendChild(dot);
                }

                drawn.push({
                    id: edge.id,
                    a,
                    b,
                    held: (selected || dragging) && this.nodesConnectable && !sub,
                    path,
                    label: edge.label ? this.appendEdgeLabel(group, edge.id, edge.label, status) : null,
                    tools: this.nodesConnectable ? this.appendEdgeTools(group, edge.id) : null,
                });
            }

            layer.replaceChildren(drawing);

            // The middle of each drawn path, for its label and its hover tools, and where a chosen
            // one is held: on the line, clear of the connectors its ends are under.
            const placed = drawn.map(({ path, a, b, label }) => {
                // Not laid out yet: the straight line and a rough width will do.
                let width = (label?.text.textContent ?? '').length * 6.2;
                let points = { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, before: a, after: b, source: a, target: b };
                try {
                    const length = path.getTotalLength();
                    const at = (along: number) => {
                        const { x, y } = path.getPointAtLength(along);
                        return { x, y };
                    };
                    points = {
                        middle: at(length / 2),
                        before: at(length / 2 - 2),
                        after: at(length / 2 + 2),
                        source: at(Math.min(18, length / 4)),
                        target: at(length - Math.min(12, length / 4)),
                    };
                    if (label) width = label.text.getComputedTextLength() || width;
                } catch {
                    // As above.
                }
                return { ...points, width };
            });

            drawn.forEach(({ id, held, label, tools }, index) => {
                const { middle, source, target, width } = placed[index];
                if (label) {
                    label.group.setAttribute('transform', `translate(${middle.x}, ${middle.y})`);
                    label.rect.setAttribute('x', String(-(width / 2) - 6));
                    label.rect.setAttribute('width', String(width + 12));
                }
                if (tools) {
                    const { x, y } = besideLine(placed[index], label ? width / 2 + 6 : 0);
                    tools.setAttribute('transform', `translate(${x}, ${y})`);
                }
                if (held) {
                    this.appendEdgeEndpoint(layer, id, 'source', source.x, source.y);
                    this.appendEdgeEndpoint(layer, id, 'target', target.x, target.y);
                }
            });
        },

        /** n8n's "1 item". It is put on the connection's middle, and its frame fitted, once both are measured. */
        appendEdgeLabel(group: SVGGElement, edgeId: string, label: string, status: string | null): EdgeLabel {
            const g = document.createElementNS(SVG_NS, 'g');
            g.setAttribute('class', `flow-edge-label${status ? ` is-${status}` : ''}`);

            const rect = document.createElementNS(SVG_NS, 'rect');
            rect.setAttribute('data-edge-id', edgeId);
            rect.setAttribute('y', '-9');
            rect.setAttribute('height', '18');
            rect.setAttribute('rx', '5');
            const text = document.createElementNS(SVG_NS, 'text');
            text.textContent = label;
            text.setAttribute('text-anchor', 'middle');
            text.setAttribute('dominant-baseline', 'central');
            g.appendChild(rect);
            g.appendChild(text);
            group.appendChild(g);

            return { group: g, rect, text };
        },

        /** Hover tools on a connection: insert a step, or delete it. Put in place once the line is drawn. */
        appendEdgeTools(group: SVGGElement, edgeId: string): SVGGElement {
            const tools = document.createElementNS(SVG_NS, 'g');
            tools.setAttribute('class', 'flow-edge-tools');

            // The way from the line to its tools: leaving it does not put them away.
            const way = document.createElementNS(SVG_NS, 'rect');
            way.setAttribute('class', 'flow-edge-tools-way');
            way.setAttribute('data-edge-id', edgeId);
            way.setAttribute('x', '-26');
            way.setAttribute('y', '-14');
            way.setAttribute('width', '52');
            way.setAttribute('height', '28');
            tools.appendChild(way);

            const button = (action: 'insert' | 'delete', dx: number, icon: string) => {
                const g = document.createElementNS(SVG_NS, 'g');
                g.setAttribute('class', `flow-edge-tool is-${action}`);
                g.setAttribute('data-edge-action', action);
                g.setAttribute('data-edge-id', edgeId);
                g.setAttribute('transform', `translate(${dx}, 0)`);
                const circle = document.createElementNS(SVG_NS, 'rect');
                circle.setAttribute('x', '-10');
                circle.setAttribute('y', '-10');
                circle.setAttribute('width', '20');
                circle.setAttribute('height', '20');
                circle.setAttribute('rx', '6');
                const glyph = document.createElementNS(SVG_NS, 'path');
                glyph.setAttribute('d', icon);
                g.appendChild(circle);
                g.appendChild(glyph);
                tools.appendChild(g);
            };

            button('insert', -11, 'M 0 -4.5 V 4.5 M -4.5 0 H 4.5');
            button('delete', 11, 'M -4 -3.5 H 4 M -2 -3.5 V -5 H 2 V -3.5 M -3 -3.5 L -2.5 4.5 H 2.5 L 3 -3.5');
            group.appendChild(tools);

            return tools;
        },

        /** The page decides what to insert (n8n opens its node picker): it gets the edge and the spot. */
        insertOnEdge(id: string) {
            const edge = this.edges.find((e) => e.id === id);
            const layer = (this as any).$refs?.edgeLayer as SVGGElement | undefined;
            const path = layer?.querySelector(`path.flow-edge[data-edge-id="${CSS.escape(id)}"]`) as SVGPathElement | null;
            if (!edge) return;
            let position: FlowPoint | null = null;
            try {
                const point = path?.getPointAtLength(path.getTotalLength() / 2);
                if (point) position = { x: point.x, y: point.y };
            } catch {
                position = null;
            }
            this.emit('flow-edge-insert', { edge, position });
        },

        appendEdgeEndpoint(
            layer: SVGGElement,
            edgeId: string,
            end: 'source' | 'target',
            x: number,
            y: number,
        ) {
            const g = document.createElementNS(SVG_NS, 'g');
            g.setAttribute('class', 'flow-edge-end');
            g.setAttribute('data-edge-id', edgeId);
            g.setAttribute('data-edge-end', end);
            g.setAttribute('transform', `translate(${x}, ${y})`);

            const hit = document.createElementNS(SVG_NS, 'circle');
            hit.setAttribute('r', '10');
            hit.setAttribute('class', 'flow-edge-end-hit');
            hit.setAttribute('data-edge-id', edgeId);
            hit.setAttribute('data-edge-end', end);
            g.appendChild(hit);

            const dot = document.createElementNS(SVG_NS, 'circle');
            dot.setAttribute('r', '4.5');
            dot.setAttribute('class', 'flow-edge-end-dot');
            dot.setAttribute('data-edge-id', edgeId);
            dot.setAttribute('data-edge-end', end);
            g.appendChild(dot);

            layer.appendChild(g);
        },

        /** Port point + vertical offset for an edge endpoint. */
        edgePortPoint(
            node: FlowNode,
            handleId: string,
            kind: 'source' | 'target',
            offset = 0,
        ): FlowPoint {
            const p = this.portPoint(node, handleId, kind);
            if (!offset || (kind === 'source' ? handleId === 'ai' : handleId !== 'in')) return p;
            const h = node.height ?? this.defaultNodeHeight;
            return {
                x: p.x,
                y: clamp(p.y + offset, node.position.y + 8, node.position.y + h - 8),
            };
        },

        /** Keep card size in sync (labels sit outside the connection box). */
        syncNodeSizes() {
            if (!this._root) return;
            for (const node of this.nodes) {
                const el = this._root.querySelector(
                    `.flow-node[data-node-id="${CSS.escape(node.id)}"] .flow-card`,
                ) as HTMLElement | null;
                if (!el) continue;
                node.width = el.offsetWidth;
                node.height = el.offsetHeight;
            }
        },

        /**
         * Port center in flow space using layout offsets (not getBoundingClientRect).
         * Avoids racing Alpine's CSS transform after fitView — that was why arrows
         * floated above nodes until the first drag refreshed them.
         */
        portPoint(node: FlowNode, handleId: string, kind: 'source' | 'target'): FlowPoint {
            const nodeEl = this._root?.querySelector(
                `.flow-node[data-node-id="${CSS.escape(node.id)}"]`,
            ) as HTMLElement | null;

            if (nodeEl) {
                const side = kind === 'target' ? 'in' : 'out';
                const port =
                    (nodeEl.querySelector(
                        `.flow-port.${side}[data-handle-id="${CSS.escape(handleId)}"]`,
                    ) as HTMLElement | null) ??
                    (nodeEl.querySelector(`.flow-port.${side}`) as HTMLElement | null);

                // A hidden port (a trigger's input, say) has no layout to measure.
                if (port && port.offsetParent !== null && (port.classList.contains('is-top') || port.classList.contains('is-bottom'))) {
                    // Centred with translateX(-50%) on the node's top or bottom edge.
                    return {
                        x: node.position.x + port.offsetLeft,
                        y: node.position.y + port.offsetTop + port.offsetHeight / 2,
                    };
                }

                if (port && port.offsetParent !== null) {
                    // Ports use transform: translateY(-50%), so visual center Y ≈ offsetTop.
                    return {
                        x: node.position.x + port.offsetLeft + port.offsetWidth / 2,
                        y: node.position.y + port.offsetTop,
                    };
                }
            }

            return this.handlePoint(node, handleId, kind);
        },

        scheduleEdgeRefresh() {
            if (this._raf) return;
            this._raf = requestAnimationFrame(() => {
                this._raf = 0;
                this.refreshEdges();
            }) as unknown as number;
        },

        emit(name: string, detail: unknown = {}) {
            this._root?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
        },

        emitChange() {
            this.emit('flow-change', this.toObject());
        },

        getNode(id: string): FlowNode | undefined {
            return this.nodes.find((n) => n.id === id);
        },

        nodeOutputs(node: FlowNode): Array<{ id: string; label?: string }> {
            const outs = node.data?.outputs;
            if (Array.isArray(outs) && outs.length) {
                return outs.map((o) =>
                    typeof o === 'string'
                        ? { id: o, label: o }
                        : { id: String(o.id), label: o.label ?? String(o.id) },
                );
            }
            return [{ id: 'out', label: '' }];
        },

        handleSourceStyle(node: FlowNode, handleId: string): string {
            const outputs = this.nodeOutputs(node);
            if (outputs.length <= 1) return '';
            const idx = Math.max(0, outputs.findIndex((o) => o.id === handleId));
            const cardH = node.height || this.defaultNodeHeight;
            const top = (cardH / (outputs.length + 1)) * (idx + 1);
            // Alpine writes the whole attribute, over what x-show hides.
            return `top: ${top}px; transform: translateY(-50%);${this.nodesConnectable ? '' : ' display: none;'}`;
        },

        nodeStyle(node: FlowNode): string {
            const w = node.width ?? this.defaultNodeWidth;
            const h = node.height ?? this.defaultNodeHeight;
            return [
                `transform: translate3d(${node.position.x}px, ${node.position.y}px, 0)`,
                `width:${w}px`,
                `height:${h}px`,
                `--flow-accent: ${this.nodeAccent(node)}`,
            ].join(';');
        },

        nodeIcon(node: FlowNode): string {
            if (node.data?.icon) return String(node.data.icon);
            return String(node.data?.label || node.type || 'S').slice(0, 1).toUpperCase();
        },

        /** A kit icon when the node names one the page rendered, else its glyph or initial as text. */
        iconHtml(node: FlowNode): string {
            const icon = node.data?.icon;
            if (isIconName(icon) && this._icons[icon]) return this._icons[icon];
            return escapeHtml(isIconName(icon) ? this.nodeLabel(node).slice(0, 1).toUpperCase() : this.nodeIcon(node));
        },

        nodeAccent(node: FlowNode): string {
            return cssColor(node.data?.color) ?? 'var(--color-primary-500)';
        },

        nodeLabel(node: FlowNode): string {
            return String(node.data?.label || node.type || 'Step');
        },

        shapeOf(node: FlowNode): FlowShape {
            return resolveShape(node, defaultShape);
        },

        portsOf(node: FlowNode) {
            return portsFor(this.shapeOf(node));
        },

        statusOf(node: FlowNode): string | null {
            return resolveStatus(node.data?.status);
        },

        isDisabled(node: FlowNode): boolean {
            return node.data?.disabled === true;
        },

        nodeClasses(node: FlowNode): string[] {
            const variant = resolveVariant(node, defaultVariant, Object.keys(variantClasses));
            const classes = [variantClasses[variant] ?? `flow-v-${variant}`];
            if (this.isNodeSelected(node.id)) classes.push('is-on');
            if (this.isSourceActive(node.id)) classes.push('is-from');
            if (this.isDropTarget(node.id)) classes.push('is-drop');
            if (this._drag.moved && this._drag.ids.includes(node.id)) classes.push('is-held');
            if (this.isDisabled(node)) classes.push('is-disabled');
            if (this.tracing && !this.tracing.nodes.includes(node.id)) classes.push('is-dim');
            if (this.isTrigger(node)) classes.push('is-trigger');
            return classes;
        },

        /** Inside agents and cards (and Signal's capsules), below tiles and sub-nodes. */
        labelInside(node: FlowNode): boolean {
            return labelPlacement(this.shapeOf(node), theme) === 'inside';
        },

        labelBelow(node: FlowNode): boolean {
            return labelPlacement(this.shapeOf(node), theme) === 'below';
        },

        tableRows(node: FlowNode) {
            return this.shapeOf(node) === 'table' ? tableRows(node) : [];
        },

        rowPortStyle(index: number): string {
            return `top: ${rowPortTop(index)}px`;
        },

        /** Not while a node is dragged, a connection drawn or the canvas panned. */
        canTrace(): boolean {
            return this.traceEnabled && !this._drag.active && !this.connecting.active && !this._reconnect.active && !this._pan.active;
        },

        setTracing(next: { nodes: string[]; rows: string[]; edges: string[] } | null) {
            if (!next && !this.tracing) return;
            this.tracing = next;
            this.refreshEdges();
        },

        /** Hovering a node lights its pipeline, upstream and downstream, and dims the rest. */
        traceNode(nodeId: string | null) {
            if (!nodeId || !this.canTrace() || !this.edges.length) {
                this.setTracing(null);
                return;
            }
            const lineage = nodeLineage(this.edges, nodeId);
            this.setTracing({ nodes: [...lineage.nodes], rows: [], edges: [...lineage.edges] });
        },

        /** Hovering a table row lights its lineage, row to row. */
        traceRow(nodeId: string | null, rowId?: string) {
            if (!nodeId || !rowId || !this.canTrace()) {
                this.setTracing(null);
                return;
            }
            const lineage = rowLineage(this.edges, nodeId, rowId);
            const rows = [...lineage.rows];
            const nodes = [...new Set(rows.map((key) => key.slice(0, key.lastIndexOf(':'))))];
            this.setTracing({ nodes, rows, edges: [...lineage.edges] });
        },

        rowClasses(node: FlowNode, row: { id: string; key: string | null }): string[] {
            const classes: string[] = [];
            if (row.key) classes.push(`is-${row.key}`);
            if (this.tracing?.rows.includes(`${node.id}:${row.id}`)) classes.push('is-traced');
            return classes;
        },

        /** An agent's steps (`data.steps`), shown as chips. */
        nodeSteps(node: FlowNode): string[] {
            const steps = node.data?.steps;
            return Array.isArray(steps) ? steps.map(String).slice(0, 4) : [];
        },

        mainOutputs(node: FlowNode): Array<{ id: string; label?: string }> {
            return this.portsOf(node).mainOut ? this.nodeOutputs(node) : [];
        },

        aiInputs(node: FlowNode) {
            return this.portsOf(node).aiIn ? agentInputs(node) : [];
        },

        aiInputStyle(node: FlowNode, index: number): string {
            const count = this.aiInputs(node).length;
            return `left: ${((index + 1) / (count + 1)) * 100}%`;
        },

        /** Sub-connections (sub-node into agent) run vertically, without arrows or offsets. */
        edgeChannel(edge: FlowEdge): FlowChannel {
            return edge.sourceHandle === 'ai' ? 'ai' : 'main';
        },

        hasActions(node: FlowNode): boolean {
            return this.nodeActions && (this.nodesDraggable || this.nodesConnectable) && this.shapeOf(node) !== 'note';
        },

        runNode(id: string) {
            const node = this.getNode(id);
            if (node) this.emit('flow-node-run', { node });
        },

        toggleNode(id: string) {
            const node = this.getNode(id);
            if (!node) return;
            const disabled = !this.isDisabled(node);
            node.data = { ...(node.data ?? {}), disabled };
            this.emit('flow-node-toggle', { node, disabled });
            this.emitChange();
        },

        removeNode(id: string) {
            this.removeNodes([id]);
        },

        /** Double-click: the page opens its own settings for the node. */
        openNode(id: string) {
            const node = this.getNode(id);
            if (node) this.emit('flow-node-open', { node });
        },

        isTrigger(node: FlowNode): boolean {
            return (
                node.type === 'trigger' ||
                !!(node.data && (node.data.trigger === true || node.data.kind === 'trigger'))
            );
        },

        hasOutgoing(nodeId: string, handleId: string): boolean {
            return this.edges.some(
                (e) => e.source === nodeId && (e.sourceHandle ?? 'out') === handleId,
            );
        },

        handlePoint(node: FlowNode, handleId: string, kind: 'source' | 'target'): FlowPoint {
            const w = node.width ?? this.defaultNodeWidth;
            const h = node.height ?? this.defaultNodeHeight;
            const outputs = this.nodeOutputs(node);

            // A table row's connectors sit at the row's middle, on either side.
            if (handleId !== 'in' && handleId !== 'out' && this.shapeOf(node) === 'table') {
                const rowIndex = tableRows(node).findIndex((row) => row.id === handleId);
                if (rowIndex >= 0) {
                    return { x: node.position.x + (kind === 'source' ? w : 0), y: node.position.y + rowPortTop(rowIndex) };
                }
            }

            // A sub-node's connector sits on its top edge, an agent's on its bottom edge.
            if (kind === 'source' && handleId === 'ai') {
                return { x: node.position.x + w / 2, y: node.position.y };
            }
            if (kind === 'target' && handleId !== 'in') {
                const inputs = agentInputs(node);
                const idx = inputs.findIndex((input) => input.id === handleId);
                if (idx >= 0) {
                    return { x: node.position.x + (w * (idx + 1)) / (inputs.length + 1), y: node.position.y + h };
                }
            }

            if (kind === 'target' || handleId === 'in') {
                return { x: node.position.x, y: node.position.y + h / 2 };
            }

            const idx = Math.max(0, outputs.findIndex((o) => o.id === handleId));
            const count = outputs.length;
            const y =
                count === 1
                    ? node.position.y + h / 2
                    : node.position.y + (h / (count + 1)) * (idx + 1);

            return { x: node.position.x + w, y };
        },

        screenToFlow(clientX: number, clientY: number): FlowPoint {
            const el = (this as any).$refs?.canvas as HTMLElement;
            const rect = el.getBoundingClientRect();
            const { x, y, zoom } = this.viewport;
            return {
                x: (clientX - rect.left - x) / zoom,
                y: (clientY - rect.top - y) / zoom,
            };
        },

        setViewport(
            viewport: Partial<FlowViewport>,
            options: { emit?: boolean; persist?: boolean } = {},
        ) {
            this.viewport = {
                x: measure(viewport.x, this.viewport.x),
                y: measure(viewport.y, this.viewport.y),
                zoom: clamp(measure(viewport.zoom, this.viewport.zoom), this.minZoom, this.maxZoom),
            };
            if (options.persist !== false) {
                if (this._root) {
                    try {
                        sessionStorage.setItem(flowMemoryKey(this._root), JSON.stringify(this.viewport));
                    } catch {
                        // Private mode or a full store: the zoom simply is not remembered.
                    }
                }
            }
            if (options.emit !== false) this.emitChange();
        },

        zoomIn(factor = 1.15) {
            this.zoomAtCenter(this.viewport.zoom * factor);
        },

        zoomOut(factor = 1.15) {
            this.zoomAtCenter(this.viewport.zoom / factor);
        },

        zoomAtCenter(nextZoom: number) {
            const el = (this as any).$refs?.canvas as HTMLElement | undefined;
            if (!el) {
                this.setViewport({ zoom: nextZoom });
                return;
            }
            this.zoomAt(el.clientWidth / 2, el.clientHeight / 2, nextZoom);
        },

        zoomAt(localX: number, localY: number, nextZoom: number) {
            const z0 = this.viewport.zoom;
            const z1 = clamp(nextZoom, this.minZoom, this.maxZoom);
            if (z0 === z1) return;
            const wx = (localX - this.viewport.x) / z0;
            const wy = (localY - this.viewport.y) / z0;
            this.setViewport({
                zoom: z1,
                x: localX - wx * z1,
                y: localY - wy * z1,
            });
        },

        /** Every step in view: clear of the controls, and never larger than life. A `padding` (a share of each side) is taken as given. */
        fitView(options: { padding?: number } = {}) {
            const el = (this as any).$refs?.canvas as HTMLElement | undefined;
            if (!el) return;
            const width = el.clientWidth;
            const height = el.clientHeight;
            const b = this.bounds;
            const room = { x: 0, top: 0, bottom: 0 };
            let largest = this.maxZoom;
            if (options.padding === undefined) {
                const bar = this.showToolbar ? 24 : 0;
                const above = this.toolbarPosition.includes('top');
                room.x = clamp(width * 0.05, 16, 48);
                room.top = 32 + (above ? bar : 0);
                room.bottom = 32 + (above ? 0 : bar);
                largest = Math.min(1, this.maxZoom);
            } else {
                room.x = width * options.padding;
                room.top = room.bottom = height * options.padding;
            }
            const fit = (bottom: number) => {
                const zoom = clamp(
                    Math.min(
                        (width - room.x * 2) / Math.max(b.width, 1),
                        (height - room.top - bottom) / Math.max(b.height, 1),
                    ),
                    this.minZoom,
                    largest,
                );
                return {
                    zoom,
                    x: width / 2 - (b.minX + b.width / 2) * zoom,
                    y: (height + room.top - bottom) / 2 - (b.minY + b.height / 2) * zoom,
                };
            };
            let view = fit(room.bottom);
            // No step behind the map, in its corner: they all go above it.
            if (options.padding === undefined && this.showMinimap && this.nodes.some((n) =>
                (n.position.x + (n.width ?? this.defaultNodeWidth)) * view.zoom + view.x > width - MAP_ROOM.x
                && (n.position.y + (n.height ?? this.defaultNodeHeight) + (this.labelBelow(n) ? CAPTION_H : 0)) * view.zoom + view.y > height - MAP_ROOM.y)) {
                view = fit(MAP_ROOM.y);
            }
            this.setViewport(view);
        },

        addNode(input: Partial<FlowNode> & { id?: string; data?: FlowNodeData }) {
            const id = String(input.id ?? uid('node'));
            if (this.getNode(id)) return this.getNode(id)!;
            const node = normalizeNode(
                { ...input, id, position: input.position ?? { x: 120, y: 120 } },
                this.nodes.length,
                { w: this.defaultNodeWidth, h: this.defaultNodeHeight, colGap: 300, rowGap: 120, size: sizeFor },
            );
            this.nodes.push(node);
            this.emit('flow-node-add', { node });
            this.emitChange();
            this.scheduleEdgeRefresh();
            return node;
        },

        removeNodes(ids: string[]) {
            if (!ids.length) return;
            const idSet = new Set(ids.map(String));
            this.nodes = this.nodes.filter((n) => !idSet.has(n.id));
            this.edges = this.edges.filter((e) => !idSet.has(e.source) && !idSet.has(e.target));
            this.selectedNodeIds = this.selectedNodeIds.filter((id) => !idSet.has(id));
            this.emit('flow-nodes-deleted', { ids: [...idSet] });
            this.emitChange();
            this.refreshEdges();
        },

        addEdge(input: Partial<FlowEdge> & { source: string; target: string }) {
            const sourceHandle = input.sourceHandle ?? 'out';
            const targetHandle = input.targetHandle ?? 'in';
            const exists = this.edges.some(
                (e) =>
                    e.source === input.source &&
                    e.target === input.target &&
                    (e.sourceHandle ?? 'out') === sourceHandle &&
                    (e.targetHandle ?? 'in') === targetHandle,
            );
            if (exists) return null;
            const edge = normalizeEdge(
                {
                    ...input,
                    sourceHandle,
                    targetHandle,
                    animated: input.animated ?? this.defaultEdgeAnimated,
                },
                this.edgeType,
            );
            this.edges.push(edge);
            this.emit('flow-connect', { edge });
            this.emitChange();
            this.refreshEdges();
            return edge;
        },

        removeEdges(ids: string[]) {
            const idSet = new Set(ids.map(String));
            this.edges = this.edges.filter((e) => !idSet.has(e.id));
            this.selectedEdgeIds = this.selectedEdgeIds.filter((id) => !idSet.has(id));
            this.emitChange();
            this.refreshEdges();
        },

        updateEdge(id: string, patch: Partial<Omit<FlowEdge, 'id'>>) {
            const edge = this.edges.find((e) => e.id === id);
            if (!edge) return null;
            if (patch.source !== undefined) edge.source = String(patch.source);
            if (patch.target !== undefined) edge.target = String(patch.target);
            if (patch.sourceHandle !== undefined) edge.sourceHandle = patch.sourceHandle;
            if (patch.targetHandle !== undefined) edge.targetHandle = patch.targetHandle;
            if (typeof patch.sourceOffset === 'number') edge.sourceOffset = patch.sourceOffset;
            if (typeof patch.targetOffset === 'number') edge.targetOffset = patch.targetOffset;
            if (patch.type !== undefined) edge.type = patch.type;
            if (patch.animated !== undefined) edge.animated = !!patch.animated;
            if (patch.label !== undefined) edge.label = patch.label;
            this.emit('flow-edge-update', { edge });
            this.emitChange();
            this.refreshEdges();
            return edge;
        },

        selectNodes(ids: string[], options: { additive?: boolean } = {}) {
            if (!this.elementsSelectable) return;
            const next = options.additive
                ? Array.from(new Set([...this.selectedNodeIds, ...ids]))
                : [...ids];
            this.selectedNodeIds = next;
            this.nodes.forEach((n) => {
                n.selected = next.includes(n.id);
            });
            if (!options.additive) {
                this.selectedEdgeIds = [];
                this.edges.forEach((e) => {
                    e.selected = false;
                });
                this.refreshEdges();
            }
            this.emit('flow-node-select', { ids: next });
        },

        selectEdge(id: string, options: { additive?: boolean } = {}) {
            if (!this.elementsSelectable) return;
            const next = options.additive
                ? Array.from(new Set([...this.selectedEdgeIds, id]))
                : [id];
            this.selectedEdgeIds = next;
            this.edges.forEach((e) => {
                e.selected = next.includes(e.id);
            });
            if (!options.additive) {
                this.selectedNodeIds = [];
                this.nodes.forEach((n) => {
                    n.selected = false;
                });
            }
            this.refreshEdges();
        },

        clearSelection() {
            this.selectedNodeIds = [];
            this.selectedEdgeIds = [];
            this.nodes.forEach((n) => {
                n.selected = false;
            });
            this.edges.forEach((e) => {
                e.selected = false;
            });
            this.refreshEdges();
            this.emit('flow-node-select', { ids: [] });
        },

        deleteSelection() {
            if (this.selectedNodeIds.length) this.removeNodes([...this.selectedNodeIds]);
            if (this.selectedEdgeIds.length) this.removeEdges([...this.selectedEdgeIds]);
        },

        toObject() {
            return {
                nodes: this.nodes.map((n) => ({
                    id: n.id,
                    type: n.type,
                    position: { ...n.position },
                    data: { ...(n.data ?? {}) },
                })),
                edges: this.edges.map((e) => ({
                    id: e.id,
                    source: e.source,
                    target: e.target,
                    sourceHandle: e.sourceHandle,
                    targetHandle: e.targetHandle,
                    sourceOffset: e.sourceOffset ?? 0,
                    targetOffset: e.targetOffset ?? 0,
                    type: e.type,
                    animated: e.animated,
                    label: e.label,
                    status: e.status,
                })),
                viewport: { ...this.viewport },
            };
        },

        onWheel(e: WheelEvent) {
            const el = (this as any).$refs?.canvas as HTMLElement;
            if (!el) return;

            if (this.zoomOnWheelScroll || e.ctrlKey || e.metaKey) {
                e.preventDefault();
                const rect = el.getBoundingClientRect();
                this.zoomAt(
                    e.clientX - rect.left,
                    e.clientY - rect.top,
                    this.viewport.zoom * Math.exp(-e.deltaY * 0.0015),
                );
                return;
            }

            if (this.panOnScroll) {
                e.preventDefault();
                this.setViewport(
                    {
                        x: this.viewport.x - e.deltaX,
                        y: this.viewport.y - e.deltaY,
                    },
                    { emit: false },
                );
            }
        },

        onCanvasPointerDown(e: PointerEvent) {
            const target = e.target as HTMLElement;
            if (
                target.closest('.flow-node') ||
                target.closest('.flow-port') ||
                target.closest('.flow-edge-group') ||
                target.closest('.flow-edge-end')
            ) {
                return;
            }

            if (this.connecting.active) this.cancelConnection();
            if (this._reconnect.active) this.cancelReconnect();
            if (!e.shiftKey) this.clearSelection();

            if (!(this.panOnDrag && (e.button === 1 || e.button === 0 || this._spaceDown))) return;

            e.preventDefault();
            this._pointerId = e.pointerId;
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
            this._pan = {
                active: true,
                start: { x: e.clientX, y: e.clientY },
                origin: { x: this.viewport.x, y: this.viewport.y },
            };
        },

        onCanvasPointerMove(e: PointerEvent) {
            if (this._pan.active) {
                this.setViewport(
                    {
                        x: this._pan.origin.x + (e.clientX - this._pan.start.x),
                        y: this._pan.origin.y + (e.clientY - this._pan.start.y),
                    },
                    { emit: false },
                );
                return;
            }

            if (this._drag.active) {
                const flow = this.screenToFlow(e.clientX, e.clientY);
                const dx = flow.x - this._drag.start.x;
                const dy = flow.y - this._drag.start.y;
                if (!this._drag.moved && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
                    this._drag.moved = true;
                }
                if (!this._drag.moved) return;

                for (const id of this._drag.ids) {
                    const node = this.getNode(id);
                    const origin = this._drag.origins[id];
                    if (!node || !origin) continue;
                    let x = origin.x + dx;
                    let y = origin.y + dy;
                    if (this.snapToGrid) {
                        x = snap(x, this.gridSize);
                        y = snap(y, this.gridSize);
                    }
                    node.position.x = x;
                    node.position.y = y;
                }
                this.scheduleEdgeRefresh();
                return;
            }

            if (this._reconnect.active) {
                this._reconnect.cursor = this.screenToFlow(e.clientX, e.clientY);
                this.applyReconnectDrag(e.clientX, e.clientY);
                return;
            }

            if (this.connecting.active) {
                this.connecting.cursor = this.screenToFlow(e.clientX, e.clientY);
                const hit = this.hitConnectTarget(e.clientX, e.clientY);
                // Self-loop only when hovering the input port of the same node
                if (!hit) {
                    this.connecting.hoverTargetId = null;
                } else if (hit.nodeId === this.connecting.sourceId) {
                    this.connecting.hoverTargetId = hit.viaPort ? hit.nodeId : null;
                } else {
                    this.connecting.hoverTargetId = hit.nodeId;
                }
            }
        },

        onCanvasPointerUp(e: PointerEvent) {
            if (this._pan.active) {
                this._pan.active = false;
                this.emitChange();
            }

            if (this._drag.active) {
                const moved = this._drag.moved;
                this._drag.active = false;
                this._drag.ids = [];
                if (moved) {
                    this.refreshEdges();
                    this.emitChange();
                }
            }

            if (this._reconnect.active) {
                this.finishReconnect(e.clientX, e.clientY);
            }

            if (this.connecting.active) {
                const hit = this.hitConnectTarget(e.clientX, e.clientY);
                const canConnect =
                    hit &&
                    (hit.nodeId !== this.connecting.sourceId || hit.viaPort);
                if (canConnect && hit) {
                    this.addEdge({
                        source: this.connecting.sourceId!,
                        target: hit.nodeId,
                        sourceHandle: this.connecting.sourceHandle,
                        targetHandle: hit.handleId,
                    });
                }
                this.cancelConnection();
            }

            this._pointerId = null;
        },

        /** Resolve drop target under cursor (ignores SVG edge hit-areas). */
        hitConnectTarget(
            clientX: number,
            clientY: number,
        ): { nodeId: string; handleId: string; viaPort: boolean } | null {
            const stack =
                typeof document.elementsFromPoint === 'function'
                    ? (document.elementsFromPoint(clientX, clientY) as Element[])
                    : ([document.elementFromPoint(clientX, clientY)].filter(Boolean) as Element[]);

            // Main outputs join main inputs; a sub-node's connector joins an agent's.
            const channel: FlowChannel = this.connecting.sourceHandle === 'ai' ? 'ai' : 'main';

            for (const el of stack) {
                if (!(el instanceof Element)) continue;
                if (el.closest?.('.flow-edge-hit') || el.closest?.('.flow-edge-end') || el.closest?.('.flow-edge-tools')) continue;
                const port = el.closest?.('.flow-port.in') as HTMLElement | null;
                const nodeEl = (port?.closest('.flow-node') || el.closest?.('.flow-node')) as HTMLElement | null;
                const nodeId = nodeEl?.dataset?.nodeId;
                if (!nodeId) continue;
                const node = this.getNode(nodeId);
                if (!node) return null;

                if (port) {
                    const portChannel = (port.dataset.channel as FlowChannel | undefined) ?? 'main';
                    if (!canConnect(channel, portChannel)) return null;
                    return { nodeId, handleId: port.dataset.handleId ?? 'in', viaPort: true };
                }

                // Dropped on the node itself: its main input, or an agent's first free sub-connector.
                const ports = this.portsOf(node);
                if (channel === 'main') {
                    return ports.mainIn ? { nodeId, handleId: 'in', viaPort: false } : null;
                }
                if (!ports.aiIn) return null;
                const inputs = agentInputs(node);
                const free = inputs.find((input) => !this.edges.some((e) => e.target === nodeId && e.targetHandle === input.id));
                return { nodeId, handleId: (free ?? inputs[0]).id, viaPort: false };
            }
            return null;
        },

        hitReconnectTarget(
            clientX: number,
            clientY: number,
            end: 'source' | 'target',
        ): { nodeId: string; handleId: string; viaPort: boolean; offset: number } | null {
            const stack =
                typeof document.elementsFromPoint === 'function'
                    ? (document.elementsFromPoint(clientX, clientY) as Element[])
                    : ([document.elementFromPoint(clientX, clientY)].filter(Boolean) as Element[]);

            const portSel = end === 'source' ? '.flow-port.out' : '.flow-port.in';
            const flow = this.screenToFlow(clientX, clientY);

            for (const el of stack) {
                if (!(el instanceof Element)) continue;
                if (el.closest?.('.flow-edge-hit') || el.closest?.('.flow-edge-end')) continue;
                const port = el.closest?.(portSel) as HTMLElement | null;
                const nodeEl = (port?.closest('.flow-node') || el.closest?.('.flow-node')) as HTMLElement | null;
                const nodeId = nodeEl?.dataset?.nodeId;
                if (!nodeId) continue;
                const node = this.getNode(nodeId);
                if (!node) continue;
                const handleId =
                    port?.dataset?.handleId ?? (end === 'source' ? 'out' : 'in');
                return {
                    nodeId,
                    handleId,
                    viaPort: !!port,
                    offset: this.offsetAlongPort(node, handleId, end, flow.y),
                };
            }
            return null;
        },

        /** Vertical offset from the natural port center for this Y in flow space. */
        offsetAlongPort(
            node: FlowNode,
            handleId: string,
            kind: 'source' | 'target',
            flowY: number,
        ): number {
            const base = this.portPoint(node, handleId, kind);
            const h = node.height ?? this.defaultNodeHeight;
            return clamp(flowY - base.y, -(h / 2 - 8), h / 2 - 8);
        },

        /**
         * While dragging an endpoint: slide offset on the same node (live),
         * or preview a reconnect to another node.
         */
        applyReconnectDrag(clientX: number, clientY: number) {
            const { edgeId, end } = this._reconnect;
            if (!edgeId || !end) return;
            const edge = this.edges.find((e) => e.id === edgeId);
            if (!edge) return;

            const originalId = end === 'source' ? edge.source : edge.target;
            const handleId =
                end === 'source' ? (edge.sourceHandle ?? 'out') : (edge.targetHandle ?? 'in');
            const slide = this.hitSlideOnNode(clientX, clientY, originalId, handleId, end);
            const hit = slide ?? this.hitReconnectTarget(clientX, clientY, end);

            if (slide || (hit && hit.nodeId === originalId)) {
                const offset = (slide ?? hit)!.offset;
                const wasSliding = this._reconnect.sliding;
                this._reconnect.sliding = true;
                this._reconnect.hoverNodeId = originalId;
                if (end === 'source') edge.sourceOffset = offset;
                else edge.targetOffset = offset;
                this.scheduleEdgeRefresh();
                if (!wasSliding) this.refreshEdges();
                return;
            }

            const wasSliding = this._reconnect.sliding;
            this._reconnect.sliding = false;
            this._reconnect.hoverNodeId = hit?.nodeId ?? null;
            if (wasSliding) this.refreshEdges();
        },

        /** Cursor near the left/right side of a node → treat as sliding that attachment. */
        hitSlideOnNode(
            clientX: number,
            clientY: number,
            nodeId: string,
            handleId: string,
            end: 'source' | 'target',
        ): { nodeId: string; handleId: string; viaPort: boolean; offset: number } | null {
            const node = this.getNode(nodeId);
            if (!node) return null;
            const flow = this.screenToFlow(clientX, clientY);
            const w = node.width ?? this.defaultNodeWidth;
            const h = node.height ?? this.defaultNodeHeight;
            const sideX = end === 'source' ? node.position.x + w : node.position.x;
            const pad = 56;
            if (Math.abs(flow.x - sideX) > pad) return null;
            if (flow.y < node.position.y - 24 || flow.y > node.position.y + h + 24) return null;
            return {
                nodeId,
                handleId,
                viaPort: true,
                offset: this.offsetAlongPort(node, handleId, end, flow.y),
            };
        },

        startReconnect(edgeId: string, end: 'source' | 'target', e: PointerEvent) {
            if (!this.nodesConnectable) return;
            const edge = this.edges.find((ed) => ed.id === edgeId);
            if (!edge) return;
            e.stopPropagation();
            e.preventDefault();
            this.selectEdge(edgeId);
            const cursor = this.screenToFlow(e.clientX, e.clientY);
            this._reconnect = {
                active: true,
                edgeId,
                end,
                cursor,
                hoverNodeId: end === 'source' ? edge.source : edge.target,
                sliding: true,
            };
            this._pointerId = e.pointerId;
            (this as any).$refs?.canvas?.setPointerCapture?.(e.pointerId);
            this.applyReconnectDrag(e.clientX, e.clientY);
        },

        finishReconnect(clientX: number, clientY: number) {
            const { edgeId, end, sliding } = this._reconnect;
            if (!edgeId || !end) {
                this.cancelReconnect();
                return;
            }
            const edge = this.edges.find((e) => e.id === edgeId);
            if (!edge) {
                this.cancelReconnect();
                return;
            }

            if (sliding) {
                this.emit('flow-edge-update', { edge });
                this.emitChange();
                this.cancelReconnect();
                return;
            }

            const hit = this.hitReconnectTarget(clientX, clientY, end);
            if (hit) {
                const otherId = end === 'source' ? edge.target : edge.source;
                const isSelf = hit.nodeId === otherId;
                if (!isSelf || hit.viaPort) {
                    if (end === 'source') {
                        this.updateEdge(edgeId, {
                            source: hit.nodeId,
                            sourceHandle: hit.handleId,
                            sourceOffset: hit.offset,
                        });
                    } else {
                        this.updateEdge(edgeId, {
                            target: hit.nodeId,
                            targetHandle: hit.handleId,
                            targetOffset: hit.offset,
                        });
                    }
                }
            }
            this.cancelReconnect();
        },

        cancelReconnect() {
            this._reconnect = {
                active: false,
                edgeId: null,
                end: null,
                cursor: { x: 0, y: 0 },
                hoverNodeId: null,
                sliding: false,
            };
            this.refreshEdges();
        },

        onNodePointerDown(e: PointerEvent, nodeId: string) {
            if (e.button !== 0) return;
            if ((e.target as HTMLElement).closest('.flow-port')) return;

            // Moving a node: the pipeline lights up again on the next hover.
            this.setTracing(null);
            e.stopPropagation();
            const node = this.getNode(nodeId);
            if (!node) return;

            const additive = e.shiftKey;
            if (!this.selectedNodeIds.includes(nodeId)) {
                this.selectNodes([nodeId], { additive });
            } else if (additive) {
                this.selectNodes(this.selectedNodeIds.filter((id) => id !== nodeId));
                return;
            }

            if (!(node.draggable ?? this.nodesDraggable)) return;

            const flow = this.screenToFlow(e.clientX, e.clientY);
            const ids = this.selectedNodeIds.includes(nodeId) ? [...this.selectedNodeIds] : [nodeId];
            const origins: Record<string, FlowPoint> = {};
            for (const id of ids) {
                const n = this.getNode(id);
                if (n) origins[id] = { ...n.position };
            }

            this._drag = { active: true, ids, start: flow, origins, moved: false };
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        },

        onHandlePointerDown(e: PointerEvent, nodeId: string, handleId: string, kind: 'source' | 'target') {
            if (!this.nodesConnectable || e.button !== 0 || kind !== 'source') return;
            e.stopPropagation();
            e.preventDefault();

            const node = this.getNode(nodeId);
            if (!node || node.connectable === false) return;

            const point = this.handlePoint(node, handleId, 'source');
            this.connecting = {
                active: true,
                sourceId: nodeId,
                sourceHandle: handleId,
                hoverTargetId: null,
                cursor: { ...point },
            };
            this._pointerId = e.pointerId;
            (this as any).$refs?.canvas?.setPointerCapture?.(e.pointerId);
        },

        onEdgesSvgPointerDown(e: PointerEvent) {
            const el = e.target as Element | null;
            // Hover tools act on click; the canvas must not start a pan under them.
            if (el?.closest?.('[data-edge-action]')) {
                e.stopPropagation();
                return;
            }
            const end = el?.getAttribute?.('data-edge-end') as 'source' | 'target' | null;
            const id = el?.getAttribute?.('data-edge-id');
            if (end && id && (end === 'source' || end === 'target')) {
                this.startReconnect(id, end, e);
            }
        },

        onEdgesSvgClick(e: MouseEvent) {
            const el = e.target as Element | null;
            const tool = el?.closest?.('[data-edge-action]');
            if (tool) {
                e.stopPropagation();
                const id = tool.getAttribute('data-edge-id');
                if (!id) return;
                if (tool.getAttribute('data-edge-action') === 'delete') this.removeEdges([id]);
                else this.insertOnEdge(id);
                return;
            }
            if (el?.getAttribute?.('data-edge-end')) return;
            const id = el?.getAttribute?.('data-edge-id');
            if (!id) return;
            e.stopPropagation();
            this.selectEdge(id, { additive: e.shiftKey });
        },

        cancelConnection() {
            this.connecting = {
                active: false,
                sourceId: null,
                sourceHandle: null,
                hoverTargetId: null,
                cursor: { x: 0, y: 0 },
            };
        },

        onTouchStart(e: TouchEvent) {
            if (!this.zoomOnPinch || e.touches.length !== 2) return;
            const [a, b] = [e.touches[0], e.touches[1]];
            this._pinch = {
                active: true,
                startDistance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
                startZoom: this.viewport.zoom,
            };
        },

        onTouchMove(e: TouchEvent) {
            if (!this._pinch.active || e.touches.length !== 2) return;
            e.preventDefault();
            const [a, b] = [e.touches[0], e.touches[1]];
            const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
            this.zoomAtCenter(this._pinch.startZoom * (dist / Math.max(this._pinch.startDistance, 1)));
        },

        onTouchEnd() {
            this._pinch.active = false;
        },

        _onKeyDown(e: KeyboardEvent) {
            const tag = (e.target as HTMLElement)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) return;

            if (e.code === 'Space') this._spaceDown = true;

            if (
                (e.key === 'Delete' || e.key === 'Backspace') &&
                (this.selectedNodeIds.length || this.selectedEdgeIds.length)
            ) {
                e.preventDefault();
                this.deleteSelection();
            }

            if (e.key === 'Escape') {
                if (this.connecting.active) this.cancelConnection();
                else if (this._reconnect.active) this.cancelReconnect();
                else this.clearSelection();
            }

            if ((e.metaKey || e.ctrlKey) && e.key === 'a') {
                e.preventDefault();
                this.selectNodes(this.nodes.map((n) => n.id));
            }
            if ((e.metaKey || e.ctrlKey) && (e.key === '=' || e.key === '+')) {
                e.preventDefault();
                this.zoomIn();
            }
            if ((e.metaKey || e.ctrlKey) && e.key === '-') {
                e.preventDefault();
                this.zoomOut();
            }
            if ((e.metaKey || e.ctrlKey) && e.key === '0') {
                e.preventDefault();
                this.fitView();
            }
        },

        _onKeyUp(e: KeyboardEvent) {
            if (e.code === 'Space') this._spaceDown = false;
        },

        isNodeSelected(id: string): boolean {
            return this.selectedNodeIds.includes(id);
        },

        isEdgeSelected(id: string): boolean {
            return this.selectedEdgeIds.includes(id);
        },

        isSourceActive(id: string): boolean {
            return this.connecting.active && this.connecting.sourceId === id;
        },

        isDropTarget(id: string): boolean {
            if (this.connecting.active && this.connecting.hoverTargetId === id) return true;
            if (this._reconnect.active && this._reconnect.hoverNodeId === id) return true;
            return false;
        },
    };
}

export type NeuraFlowInstance = ReturnType<typeof createNeuraFlow>;

export { createNeuraFlow };
