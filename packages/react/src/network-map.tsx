import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import {
    NETWORK_FIT_PATH,
    NETWORK_STATE,
    chooseZoom,
    createNetwork,
    networkData,
    networkSettings,
    type NetworkCompany,
    type NetworkContact,
    type NetworkDataProps,
    type NetworkEngine,
    type NetworkEvents,
    type NetworkMapHandle,
    type NetworkScale,
    type NetworkSettingsProps,
    type NetworkState,
    type NetworkTeamMember,
} from '../../shared/src/network-map';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { useIsomorphicLayoutEffect } from './utils';

export type { NetworkCompany, NetworkContact, NetworkEvents, NetworkMapHandle, NetworkScale, NetworkTeamMember };

/** What the map tells the app: the payload of the DOM event of the same name (`network-select`…), which leaves the root too. */
export interface NetworkMapListeners {
    /** A node was pressed: a member, a group or a person. */
    onNetworkSelect?: (detail: NetworkEvents['select']) => void;
    /** One group is shown alone. */
    onNetworkFocus?: (detail: NetworkEvents['focus']) => void;
    /** Everyone is shown again. */
    onNetworkUnfocus?: (detail: NetworkEvents['unfocus']) => void;
}

/**
 * <neura::network-map> in React: who knows whom. The `team` stands in the middle, the `groups` around
 * it with their people, and a line goes from each member to everyone they are in touch with.
 */
export interface NetworkMapProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>, NetworkSettingsProps, NetworkDataProps, NetworkMapListeners {}

export const NetworkMap = /*#__PURE__*/ forwardRef<NetworkMapHandle, NetworkMapProps>(function NetworkMap(
    {
        team, groups, focused, strengths, minZoom, maxZoom, scrollZoom, controls, legend, teamLabel, height, variant, label,
        onNetworkSelect, onNetworkFocus, onNetworkUnfocus,
        className, style, ...rest
    },
    ref,
) {
    const kit = useNeuraKit();
    const settings = networkSettings({ strengths, minZoom, maxZoom, scrollZoom, controls, legend, teamLabel, height, variant, label }, kit);
    const data = useMemo(() => networkData({ team, groups, focused }), [team, groups, focused]);
    const root = useRef<HTMLDivElement>(null);
    const viewport = useRef<HTMLDivElement>(null);
    const engine = useRef<NetworkEngine | null>(null);
    const listeners = useRef<NetworkMapListeners>({});
    const given = { engine: settings.engine, data };
    const latest = useRef(given);
    const [state, setState] = useState<NetworkState>(NETWORK_STATE);

    useIsomorphicLayoutEffect(() => {
        listeners.current = { onNetworkSelect, onNetworkFocus, onNetworkUnfocus };
        latest.current = given;
    });

    useIsomorphicLayoutEffect(() => {
        if (!viewport.current) return;
        const made = createNetwork(viewport.current, latest.current, {
            emit(name, detail) {
                root.current?.dispatchEvent(new CustomEvent(`network-${name}`, { detail, bubbles: true, composed: true, cancelable: true }));
                const { onNetworkSelect: select, onNetworkFocus: focus, onNetworkUnfocus: unfocus } = listeners.current;
                ({ select, focus, unfocus }[name] as ((payload: unknown) => void) | undefined)?.(detail);
            },
            changed: setState,
        });
        engine.current = made;

        return () => {
            engine.current = null;
            made.destroy();
        };
    }, []);

    // New props: what they change, when they change something.
    useIsomorphicLayoutEffect(() => engine.current?.configure(latest.current));

    const shown = useRef(state);
    shown.current = state;
    useImperativeHandle(ref, () => {
        const now = () => engine.current?.state ?? shown.current;

        return {
            get element() {
                return root.current;
            },
            get zoom() {
                return now().zoom;
            },
            get focused() {
                return now().focused;
            },
            zoomIn: () => engine.current?.zoomIn(),
            zoomOut: () => engine.current?.zoomOut(),
            zoomTo: (zoom) => engine.current?.zoomTo(zoom),
            fit: () => engine.current?.fit(),
            focusOn: (id) => engine.current?.focusOn(id),
            showAll: () => engine.current?.showAll(),
        };
    }, []);

    return (
        <div {...rest} ref={root} data-nk-network="" className={cx(settings.className, className)} style={{ ...settings.style, ...style }}>
            <div ref={viewport} className="nk-network-viewport" tabIndex={0} role="region" aria-label={settings.label} />
            <div className="nk-network-focus" role="status">
                <button type="button" className="nk-network-back" style={state.focused ? undefined : { display: 'none' }} onClick={() => engine.current?.leave()}>
                    <span className="nk-network-back-name">{state.focused?.name}</span>{' '}
                    <span className="nk-network-back-hint">{settings.showAll}</span>
                    <OutlineIcon name="x-mark" data-slot="icon" className="size-4" />
                </button>
            </div>
            {settings.legend && (
                <ul className="nk-network-legend" aria-label={settings.legendLabel}>
                    {settings.dots.map((dot) => (
                        <li key={dot.id}>
                            <span className="nk-network-dot" style={dot.style as CSSProperties} />
                            {dot.label}
                        </li>
                    ))}
                    <li className="nk-network-legend-team">
                        <span className="nk-network-dot" />
                        {settings.teamLabel}
                    </li>
                </ul>
            )}
            {settings.controls && (
                <div className="nk-network-controls">
                    <button type="button" className="nk-network-control" aria-label={settings.zoomOut} onClick={() => engine.current?.zoomOut()}>
                        <OutlineIcon name="minus" data-slot="icon" className="size-4" />
                    </button>
                    <span className="nk-network-zoom">
                        <select aria-label={settings.zoom} onChange={(event) => chooseZoom(event.currentTarget, engine.current)}>
                            <option value="" hidden>{`${Math.round(state.zoom * 100)}%`}</option>
                            {settings.zooms.map((zoom) => (
                                <option key={zoom} value={zoom}>{`${zoom * 100}%`}</option>
                            ))}
                        </select>
                        <OutlineIcon name="chevron-down" data-slot="icon" className="size-3" />
                    </span>
                    <button type="button" className="nk-network-control" aria-label={settings.zoomIn} onClick={() => engine.current?.zoomIn()}>
                        <OutlineIcon name="plus" data-slot="icon" className="size-4" />
                    </button>
                    <button type="button" className="nk-network-control" aria-label={settings.fit} onClick={() => engine.current?.fit()}>
                        <svg viewBox="0 0 20 20" fill="none" className="size-4" aria-hidden="true">
                            <path d={NETWORK_FIT_PATH} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
});
