import { forwardRef, useImperativeHandle, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import {
    createMap,
    mapData,
    mapSettings,
    mapState,
    type MapDataProps,
    type MapDetail,
    type MapDrilled,
    type MapEngine,
    type MapEventName,
    type MapEvents,
    type MapGeoData,
    type MapHandle,
    type MapMarker,
    type MapSettingsProps,
    type MapSource,
    type MapState,
    type MapTerritory,
    type MapView,
} from '../../shared/src/map';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { useIsomorphicLayoutEffect } from './utils';

export type { MapDetail, MapDrilled, MapEvents, MapGeoData, MapHandle, MapMarker, MapSource, MapTerritory, MapView };

/** What the map tells the app: the payload of the DOM event of the same name (`map-click`…), which leaves the root too. */
export interface MapListeners {
    onMapBusy?: (detail: MapEvents['busy']) => void;
    onMapError?: (detail: MapEvents['error']) => void;
    onMapMove?: (detail: MapEvents['move']) => void;
    onMapClick?: (detail: MapEvents['click']) => void;
    onMapMarkerClick?: (detail: MapEvents['marker-click']) => void;
    onMapCityClick?: (detail: MapEvents['city-click']) => void;
    onMapFeatureClick?: (detail: MapEvents['feature-click']) => void;
    onMapDivisionClick?: (detail: MapEvents['division-click']) => void;
    onMapDrill?: (detail: MapEvents['drill']) => void;
    onMapUndrill?: (detail: MapEvents['undrill']) => void;
    onMapStyle?: (detail: MapEvents['style']) => void;
    onMapTerritories?: (detail: MapEvents['territories']) => void;
}

/**
 * <neura::map> in React: a map drawn from open data, in the kit's own looks, by the kit's own class
 * (shared/src/map.ts). It pans, zooms and is coloured by `values`; new data is painted in place.
 */
export interface MapProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>, MapSettingsProps, MapDataProps, MapListeners {}

/** `map-feature-click` is onMapFeatureClick. */
const listener = (name: MapEventName) => `onMap${name.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase())}` as keyof MapListeners;

// Named NeuraMap here, so that nothing in the package stands before the language's own Map.
// Its name is given in the same call, marked pure: on a line of its own, it would keep the map in every app.
export const NeuraMap = /*#__PURE__*/ Object.assign(/*#__PURE__*/ forwardRef<MapHandle, MapProps>(function NeuraMap(
    {
        center, zoom, minZoom, maxZoom, mapStyle, mapStyles, land, lakes, graticule, labels, geojson, country, cities, zones, territories, valueKey, nameKey, fit, scrollZoom,
        controls, height, variant, label, divisions, drillDown, labelKey, divisionsUrl, drillDownUrl, highlight,
        values, cityValues, colors, details, selected, markers,
        onMapBusy, onMapError, onMapMove, onMapClick, onMapMarkerClick, onMapCityClick, onMapFeatureClick, onMapDivisionClick, onMapDrill, onMapUndrill, onMapStyle, onMapTerritories,
        className, style, ...rest
    },
    ref,
) {
    const kit = useNeuraKit();
    const settings = mapSettings(
        {
            center, zoom, minZoom, maxZoom, mapStyle, mapStyles, land, lakes, graticule, labels, geojson, country, cities, zones, territories, valueKey, nameKey, fit, scrollZoom,
            controls, height, variant, label, divisions, drillDown, labelKey, divisionsUrl, drillDownUrl, highlight,
        },
        kit,
    );
    const root = useRef<HTMLDivElement>(null);
    const viewport = useRef<HTMLDivElement>(null);
    const engine = useRef<MapEngine | null>(null);
    const listeners = useRef<MapListeners>({});
    const given = { engine: settings.engine, data: mapData({ values, cityValues, colors, details, selected, markers }) };
    const latest = useRef(given);
    const [state, setState] = useState<MapState>(() => mapState(settings.engine));

    useIsomorphicLayoutEffect(() => {
        listeners.current = { onMapBusy, onMapError, onMapMove, onMapClick, onMapMarkerClick, onMapCityClick, onMapFeatureClick, onMapDivisionClick, onMapDrill, onMapUndrill, onMapStyle, onMapTerritories };
        latest.current = given;
    });

    useIsomorphicLayoutEffect(() => {
        if (!viewport.current) return;
        const made = createMap(viewport.current, latest.current, {
            emit(name, detail) {
                root.current?.dispatchEvent(new CustomEvent(`map-${name}`, { detail, bubbles: true, composed: true, cancelable: true }));
                (listeners.current[listener(name)] as ((payload: unknown) => void) | undefined)?.(detail);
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
            get style() {
                return now().style;
            },
            get loading() {
                return now().loading;
            },
            get failed() {
                return now().failed;
            },
            get drilled() {
                return now().drilled;
            },
            get distant() {
                return now().distant;
            },
            get near() {
                return now().near;
            },
            zoomIn: () => engine.current?.zoomIn(),
            zoomOut: () => engine.current?.zoomOut(),
            fit: () => engine.current?.fit(),
            back: () => engine.current?.back(),
            useStyle: (name) => engine.current?.useStyle(name),
            toggleTerritories: (near) => engine.current?.toggleTerritories(near),
        };
    }, []);

    return (
        <div {...rest} ref={root} data-nk-map="" className={cx(settings.className, className)} style={{ ...settings.style, ...style } as CSSProperties}>
            <div ref={viewport} className="nk-map-viewport" tabIndex={0} role="region" aria-roledescription="map" aria-label={settings.label} />
            {settings.controls && (
                <div className="nk-map-controls">
                    <button type="button" className="nk-map-control" aria-label={settings.zoomIn} onClick={() => engine.current?.zoomIn()}>
                        <OutlineIcon name="plus" data-slot="icon" className="size-4" />
                    </button>
                    <button type="button" className="nk-map-control" aria-label={settings.zoomOut} onClick={() => engine.current?.zoomOut()}>
                        <OutlineIcon name="minus" data-slot="icon" className="size-4" />
                    </button>
                    {settings.territories && (
                        <button
                            type="button"
                            className={cx('nk-map-control', state.near && 'is-active')}
                            style={state.distant ? undefined : { display: 'none' }}
                            aria-pressed={state.near}
                            aria-label={settings.territoriesLabel}
                            title={settings.territoriesLabel}
                            onClick={() => engine.current?.toggleTerritories()}
                        >
                            <OutlineIcon name="arrows-pointing-in" data-slot="icon" className="size-4" />
                        </button>
                    )}
                </div>
            )}
            {settings.drills && (
                <button type="button" className="nk-map-back" style={state.drilled ? undefined : { display: 'none' }} onClick={() => engine.current?.back()}>
                    <OutlineIcon name="arrow-left" data-slot="icon" className="size-4" />
                    <span>{state.drilled?.name}</span>
                </button>
            )}
            {settings.offered.length > 0 && (
                <div className="nk-map-styles" role="radiogroup" aria-label={settings.stylesLabel}>
                    {settings.offered.map(({ name, label: text }) => (
                        <button
                            key={name}
                            type="button"
                            role="radio"
                            className={cx('nk-map-style', state.style === name && 'is-active')}
                            aria-checked={state.style === name}
                            onClick={() => engine.current?.useStyle(name)}
                        >
                            {text}
                        </button>
                    ))}
                </div>
            )}
            <div className="nk-map-status" style={state.loading ? undefined : { display: 'none' }}>
                <Spinner variant="ring" size="sm" color="current" />
            </div>
        </div>
    );
}), { displayName: 'Map' });
