import { forwardRef, memo, useId, useImperativeHandle, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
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
    same,
    type FlowEventDetails,
    type FlowEventName,
    type FlowHandle,
    type FlowIconName,
    type FlowNodeLook,
    type FlowSettingsProps,
    type FlowSnapshot,
    type FlowState,
    type FlowValue,
    type FlowWords,
} from '../../shared/src/flow';
import { slottedIcon } from './icon';
import { useNeuraKit } from './provider';
import { cx, useIsomorphicLayoutEffect } from './utils';
import { watched } from './watched';

/**
 * <neura::flow> in React, drawn as its Blade view draws it and run by the same script
 * (shared/src/flow.ts): nodes dragged on a grid and linked port to port, a view panned and zoomed,
 * a selection, keys, a toolbar and a map. The diagram is `value` (with `onChange`) or
 * `defaultValue`; what a page asks of the flow (`addNode()`, `fitView()`…) is on its ref. Each
 * event of the script is a prop, and still leaves the root as a DOM event (`flow-connect`…).
 */
export interface FlowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'defaultValue' | 'onChange'>, FlowSettingsProps {
    /** The nodes, the edges and, if the app holds it, the viewport. Taken when it changes; `onChange` sends each new one. */
    value?: FlowValue | null;
    defaultValue?: FlowValue | null;
    /** The icons a node's `data.icon` can name: name => element of any icon set. */
    icons?: Record<string, ReactNode>;
    /** `flow-change`: the diagram after a move, a link, a deletion, a zoom… */
    onChange?: (diagram: FlowSnapshot) => void;
    /** `flow-init`: the view is settled, once. */
    onInit?: (detail: FlowEventDetails['flow-init']) => void;
    onConnect?: (detail: FlowEventDetails['flow-connect']) => void;
    /** `flow-edge-update`: an end moved along its node, or to another one. */
    onEdgeUpdate?: (detail: FlowEventDetails['flow-edge-update']) => void;
    /** `flow-edge-insert`: the + of a connection, where a new step should go. */
    onEdgeInsert?: (detail: FlowEventDetails['flow-edge-insert']) => void;
    onNodeAdd?: (detail: FlowEventDetails['flow-node-add']) => void;
    onNodeSelect?: (detail: FlowEventDetails['flow-node-select']) => void;
    onNodeRun?: (detail: FlowEventDetails['flow-node-run']) => void;
    onNodeToggle?: (detail: FlowEventDetails['flow-node-toggle']) => void;
    /** `flow-node-open`: a double-click, to open the node's settings. */
    onNodeOpen?: (detail: FlowEventDetails['flow-node-open']) => void;
    onNodesDeleted?: (detail: FlowEventDetails['flow-nodes-deleted']) => void;
}

type Listener = (detail: FlowEventDetails[FlowEventName]) => void;

/** x-show */
const shown = (on: unknown, style?: CSSProperties): CSSProperties | undefined => (on ? style : { ...style, display: 'none' });

function Drawing({ name }: { name: FlowIconName }) {
    const { size, d, width, joined, className, hidden } = flowIcon(name);

    return (
        <svg className={className} viewBox={`0 0 ${size} ${size}`} fill={width ? 'none' : 'currentColor'} aria-hidden={hidden || undefined}>
            {width ? <path d={d} stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin={joined ? 'round' : undefined} /> : <path d={d} />}
        </svg>
    );
}

/** A row's key: both are in the page, the script measures nothing in them. */
const KEY = { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: '1.6', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/**
 * A node, or a table's row, that tells when the pointer comes over it and leaves it: from the page's
 * own events, as Alpine hears them. React's come together, and twice when what the pointer left is
 * gone (the script draws the connections anew), and the connections would not fade as they do.
 */
function Lit({ over, out, ...rest }: HTMLAttributes<HTMLDivElement> & { over: () => void; out: () => void }) {
    const box = useRef<HTMLDivElement>(null);
    const now = useRef({ over, out });
    now.current = { over, out };
    useIsomorphicLayoutEffect(() => {
        const el = box.current!;
        const enter = () => now.current.over();
        const leave = () => now.current.out();
        el.addEventListener('pointerenter', enter);
        el.addEventListener('pointerleave', leave);

        return () => {
            el.removeEventListener('pointerenter', enter);
            el.removeEventListener('pointerleave', leave);
        };
    }, []);

    return <div {...rest} ref={box} />;
}

const FlowNodeBox = memo(
    function FlowNodeBox({ flow, view, words }: { flow: FlowState; view: FlowNodeLook; words: FlowWords }) {
        const { id } = view;
        /** A connector: what is pressed stays in it. */
        const link = (handle: string, kind: 'source' | 'target') => (event: React.PointerEvent) => {
            event.stopPropagation();
            event.preventDefault();
            flow.onHandlePointerDown(event as unknown as PointerEvent, id, handle, kind);
        };
        const act = (run: () => void) => (event: React.MouseEvent) => {
            event.stopPropagation();
            run();
        };
        const sub = (
            <p className="flow-sub" style={shown(view.described)}>
                {view.description}
            </p>
        );

        return (
            <Lit
                over={() => flow.traceNode(id)}
                out={() => flow.traceNode(null)}
                className={view.className}
                data-node-id={id}
                data-shape={view.shape}
                data-status={view.status ?? undefined}
                style={view.style as CSSProperties}
                onPointerDown={(event) => flow.onNodePointerDown(event as unknown as PointerEvent, id)}
                onDoubleClick={() => flow.openNode(id)}
            >
                <button type="button" className="flow-port in" data-handle="target" data-handle-id="in" data-channel="main" title={words.input} style={shown(view.input)} onPointerDown={link('in', 'target')} />
                <button type="button" className="flow-port out is-top" data-handle="source" data-handle-id="ai" data-channel="ai" title={words.agent} style={shown(view.sub)} onPointerDown={link('ai', 'source')} />
                <div className="flow-card">
                    <div className="flow-icon" style={shown(view.icon)}>
                        {/* Without an image Blade leaves src="", which React does not write. */}
                        <img style={shown(view.image)} src={view.image || undefined} alt="" draggable={false} />
                        <span className="flow-glyph" style={shown(!view.image)} dangerouslySetInnerHTML={{ __html: view.glyph }} />
                    </div>
                    <div className="flow-meta" style={shown(view.inside)}>
                        <p className="flow-title">{view.label}</p>
                        {sub}
                        <div className="flow-steps" style={shown(view.steps.length)}>
                            {view.steps.map((step, index) => (
                                <span key={index} className="flow-step">
                                    {step}
                                </span>
                            ))}
                        </div>
                    </div>
                    <div className="flow-rows" style={shown(view.table)}>
                        {view.rows.map((row) => (
                            <Lit key={row.id} over={() => flow.traceRow(id, row.id)} out={() => flow.traceNode(id)} className={row.className}>
                                <span className="flow-row-key" aria-hidden="true">
                                    <svg {...KEY} style={shown(row.key === 'pk')}>
                                        <circle cx="5.5" cy="10.5" r="3" />
                                        <path d={FLOW_PRIMARY_KEY} />
                                    </svg>
                                    <svg {...KEY} style={shown(row.key === 'fk')}>
                                        <path d={FLOW_FOREIGN_KEY} />
                                    </svg>
                                </span>
                                <span className="flow-row-label">{row.label}</span>
                                <span className="flow-row-type" style={shown(row.type)}>
                                    {row.type}
                                </span>
                            </Lit>
                        ))}
                    </div>
                    <span className="flow-led" aria-hidden="true" style={shown(view.led)} />
                    <span className="flow-badge" style={shown(view.badged)} data-status={view.status ?? undefined}>
                        {view.badge}
                    </span>
                    <div className="flow-note" style={shown(view.note)}>
                        <p className="flow-note-title" style={shown(view.titled)}>
                            {view.title}
                        </p>
                        <p className="flow-note-text">{view.text}</p>
                    </div>
                    <span className="flow-mark" aria-hidden="true" style={shown(view.mark)}>
                        {FLOW_MARKS.map((name) => (
                            <Drawing key={name} name={name} />
                        ))}
                    </span>
                </div>
                <span className="flow-bolt" aria-hidden="true" style={shown(view.bolt)}>
                    <Drawing name="bolt" />
                </span>
                <div className="flow-caption" style={shown(view.below)}>
                    <p className="flow-title">{view.label}</p>
                    {sub}
                </div>
                {view.outputs.map((out) => (
                    <button key={out.id} type="button" className="flow-port out" data-handle="source" data-channel="main" data-handle-id={out.id} title={out.title} style={shown(view.connectable, out.place)} onPointerDown={link(out.id, 'source')}>
                        <span className="flow-port-plus" style={shown(out.plus)} aria-hidden="true">
                            +
                        </span>
                        <span className="flow-port-label" style={shown(out.label)}>
                            {out.label}
                        </span>
                    </button>
                ))}
                {view.rows.map((row) => (
                    <span key={`row-${row.id}`} className="contents">
                        <button type="button" className="flow-port in is-row" data-handle="target" data-channel="main" data-handle-id={row.id} title={row.label} style={shown(view.connectable, row.place)} onPointerDown={link(row.id, 'target')} />
                        <button type="button" className="flow-port out is-row" data-handle="source" data-channel="main" data-handle-id={row.id} title={row.label} style={shown(view.connectable, row.place)} onPointerDown={link(row.id, 'source')} />
                    </span>
                ))}
                {view.inputs.map((input) => (
                    <button
                        key={input.id}
                        type="button"
                        className={cx('flow-port in is-bottom', input.required && 'is-required')}
                        data-handle="target"
                        data-channel="ai"
                        data-handle-id={input.id}
                        title={input.label}
                        style={input.place}
                        onPointerDown={(event) => {
                            event.stopPropagation();
                            event.preventDefault();
                        }}
                    >
                        <span className="flow-port-label">{input.text}</span>
                    </button>
                ))}
                <div className="flow-actions" style={shown(view.actions)} onPointerDown={(event) => event.stopPropagation()}>
                    <button type="button" className="flow-action" title={words.run} onClick={act(() => flow.runNode(id))}>
                        <Drawing name="run" />
                    </button>
                    <button type="button" className="flow-action" title={view.toggle} onClick={act(() => flow.toggleNode(id))}>
                        <Drawing name="toggle" />
                    </button>
                    <button type="button" className="flow-action" title={words.remove} onClick={act(() => flow.removeNode(id))}>
                        <Drawing name="remove" />
                    </button>
                </div>
            </Lit>
        );
    },
    (before, after) => before.flow === after.flow && same(before.view, after.view) && same(before.words, after.words),
);

export const Flow = forwardRef<FlowHandle, FlowProps>(function Flow(
    {
        value,
        defaultValue,
        icons,
        height,
        minZoom,
        maxZoom,
        panOnScroll,
        panOnDrag,
        zoomOnWheelScroll,
        zoomOnPinch,
        autoCenter,
        fitViewOnInit,
        toolbarClasses,
        backgroundClasses,
        connectable,
        direction,
        snapToGrid,
        gridSize,
        showMinimap,
        showToolbar,
        edgeType,
        defaultEdgeAnimated,
        nodesDraggable,
        nodesConnectable,
        elementsSelectable,
        theme,
        shape,
        variant,
        nodeActions,
        trace,
        onChange,
        onInit,
        onConnect,
        onEdgeUpdate,
        onEdgeInsert,
        onNodeAdd,
        onNodeSelect,
        onNodeRun,
        onNodeToggle,
        onNodeOpen,
        onNodesDeleted,
        className,
        style,
        ...rest
    },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const root = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLDivElement>(null);
    const edgeLayer = useRef<SVGGElement>(null);
    // In the page: the nodes are drawn from then on, as Alpine draws them.
    const [live, setLive] = useState(false);
    const attached = useRef(false);
    const markerId = flowMarkerId(useId());
    const settings = flowSettings(
        {
            height, minZoom, maxZoom, panOnScroll, panOnDrag, zoomOnWheelScroll, zoomOnPinch, autoCenter, fitViewOnInit, toolbarClasses, backgroundClasses, connectable, direction, snapToGrid, gridSize,
            showMinimap, showToolbar, edgeType, defaultEdgeAnimated, nodesDraggable, nodesConnectable, elementsSelectable, theme, shape, variant, nodeActions, trace,
        },
        markerId,
        config,
        t,
    );
    const now = useRef({ controlled: false, on: {} as Record<string, unknown> });
    now.current = {
        controlled: value !== undefined,
        on: {
            change: onChange,
            init: onInit,
            connect: onConnect,
            edgeUpdate: onEdgeUpdate,
            edgeInsert: onEdgeInsert,
            nodeAdd: onNodeAdd,
            nodeSelect: onNodeSelect,
            nodeRun: onNodeRun,
            nodeToggle: onNodeToggle,
            nodeOpen: onNodeOpen,
            nodesDeleted: onNodesDeleted,
        } satisfies Record<(typeof FLOW_EVENTS)[FlowEventName], unknown>,
    };
    const [engine] = useState(() => {
        let waiting = false;

        return createFlow(
            settings.engine,
            {
                root: () => root.current,
                canvas: () => canvas.current,
                edgeLayer: () => edgeLayer.current,
                controlled: () => now.current.controlled,
                emitted: (name, detail) => (now.current.on[FLOW_EVENTS[name]] as Listener | undefined)?.(detail),
                // Drawn at once on the next microtask, as Alpine draws: the script measures the page after it.
                reactive: (state) =>
                    watched(state, () => {
                        if (waiting || !attached.current) return;
                        waiting = true;
                        queueMicrotask(() => {
                            waiting = false;
                            if (attached.current) flushSync(redraw);
                        });
                    }),
            },
            value ?? defaultValue,
        );
    });
    const { flow, state } = engine;

    useImperativeHandle(ref, () => engine.handle, [engine]);
    useIsomorphicLayoutEffect(() => {
        attached.current = true;
        engine.attach();
        setLive(true);

        return () => {
            attached.current = false;
            engine.detach();
        };
    }, []);
    useIsomorphicLayoutEffect(() => engine.configure(settings.engine), [JSON.stringify(settings.engine)]);
    useIsomorphicLayoutEffect(() => engine.readIcons(), [icons]);
    useIsomorphicLayoutEffect(() => {
        if (value !== undefined) engine.receive(value);
    }, [value]);

    const { words } = settings;
    const map = flowMap(state);

    return (
        <div
            data-nk-flow=""
            {...rest}
            ref={root}
            className={cx(settings.className, className, flowRootClasses(state))}
            style={{ height: settings.height, minHeight: '200px', ...style }}
        >
            <div
                ref={canvas}
                className={cx('flow-canvas', state.background)}
                tabIndex={0}
                role="application"
                aria-label={words.editor}
                style={flowBackground(state)}
                onPointerDown={(event) => flow.onCanvasPointerDown(event as unknown as PointerEvent)}
            >
                <div className="flow-world" style={{ transform: state.transformStyle }}>
                    <svg
                        className="flow-edges"
                        width="5000"
                        height="5000"
                        aria-hidden="true"
                        onPointerDown={(event) => flow.onEdgesSvgPointerDown(event as unknown as PointerEvent)}
                        onClick={(event) => flow.onEdgesSvgClick(event as unknown as MouseEvent)}
                    >
                        <defs>
                            {FLOW_MARKERS.map(([suffix, look]) => (
                                <marker key={suffix} id={markerId + suffix} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
                                    <path d={FLOW_ARROW} className={`flow-arrow${look}`} />
                                </marker>
                            ))}
                        </defs>
                        {/* The script's: it draws the connections in it. */}
                        <g ref={edgeLayer} />
                        <path className="flow-preview" style={shown(state.isConnecting)} d={state.connectionPreviewPath} fill="none" markerEnd={`url(#${markerId}-on)`} />
                    </svg>
                    <div className="flow-nodes">{live ? state.nodes.map((node) => <FlowNodeBox key={node.id} flow={flow} view={flowNodeView(state, node, words)} words={words} />) : null}</div>
                </div>
            </div>
            <div hidden data-flow-icons="">
                {flowIconNames(icons).map((name) => (
                    <span key={name} data-flow-icon={name}>
                        {slottedIcon(icons?.[name])}
                    </span>
                ))}
            </div>
            <div className="flow-empty" style={shown(live && !state.nodes.length)}>
                <span className="flow-empty-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        {FLOW_EMPTY.steps.map(([x, y]) => (
                            <rect key={x} x={x} y={y} width="7" height="6" rx="1.75" />
                        ))}
                        <path d={FLOW_EMPTY.line} />
                    </svg>
                </span>
                <strong>{words.empty}</strong>
                <span>{words.start}</span>
            </div>
            <div className={cx('flow-tools', state.toolbarClass)} style={shown(live && state.showToolbar)}>
                <div className="flow-bar" role="toolbar" aria-label={words.controls}>
                    <button type="button" className="flow-btn" onClick={() => flow.zoomOut()} title={words.zoomOut}>
                        <Drawing name="zoomOut" />
                    </button>
                    <button type="button" className="flow-zoom" onClick={() => flow.zoomAtCenter(1)} title={words.actualSize}>
                        {flowZoom(state)}
                    </button>
                    <button type="button" className="flow-btn" onClick={() => flow.zoomIn()} title={words.zoomIn}>
                        <Drawing name="zoomIn" />
                    </button>
                    <span className="flow-sep" aria-hidden="true" />
                    <button type="button" className="flow-btn" onClick={() => flow.fitView()} title={words.fit}>
                        <Drawing name="fit" />
                    </button>
                    <button type="button" className="flow-btn is-delete" onClick={() => flow.deleteSelection()} title={words.removeSelection} disabled={!state.selectedNodeIds.length && !state.selectedEdgeIds.length}>
                        <Drawing name="removeSelection" />
                    </button>
                </div>
            </div>
            <div className="flow-map" style={shown(live && state.showMinimap && state.nodes.length)} aria-hidden="true">
                <div className="flow-map-canvas">
                    {live ? map.nodes.map((node) => <div key={node.id} className={node.className} style={node.place} />) : null}
                    <div className="flow-map-view" style={map.view} />
                </div>
            </div>
        </div>
    );
});
