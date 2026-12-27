import { componentDefault, mapCredit, mapDataset, mapDivisionLevels, mapStyleName, mapStyles, roundedClass, shadowClass, type MapDivisionLevel, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { NativeMap, type Levels, type MapDetail as NativeDetail, type MapDivisions, type MapMarker, type MapStyle } from '../../laravel/resources/js/features/data/map/NativeMap';
import { territoriesOf, type Territory } from '../../laravel/resources/js/features/data/map/territories';
import { sameData } from './same-data';
import { cx, phpFloat, phpTruthy } from './utils';

/**
 * <neura::map> (packages/laravel/resources/views/neura/map/index.blade.php) for the packages.
 *
 * The map is drawn by the kit's own class (packages/laravel/resources/js/features/data/map/NativeMap.ts), the same
 * file, in the viewport the view leaves empty. Here is what stands around it: what the view works
 * out in PHP (mapSettings(), mapData()), and what its Alpine adapter does (createMap()): the data
 * handed over and handed again when it changes, the look, the state, the events.
 */

export type { MapDivisionLevel, MapMarker };

/** GeoJSON or TopoJSON, already in hand. Replaced to be drawn anew, not changed in place. */
export type MapGeoData = Record<string, unknown>;
/** A dataset of the config (`countries`), a URL, or the data itself. */
export type MapSource = string | MapGeoData;
/** The tooltip of a shape: a line, lines, or a title over lines. */
export type MapDetail = string | readonly string[] | { title?: string; lines?: readonly string[] };
/** A figure by code or name; null, none. */
export type MapValues = Readonly<Record<string, number | string | null | undefined>>;

/** A far part of a country, by its name and the box it lies in: west, south, east, north. */
export interface MapTerritory {
    name?: string;
    /** A west greater than its east crosses the antimeridian. */
    box: readonly [number, number, number, number];
}

export interface MapSettingsProps {
    /** Latitude, longitude. */
    center?: readonly [number, number] | { lat: number; lng: number } | null;
    zoom?: number | string | null;
    minZoom?: number | string | null;
    /** 7, or 11 with `drillDown`. */
    maxZoom?: number | string | null;
    /** The look: standard, dark, atlas, blueprint, paper, dots, or one of the app's config. */
    mapStyle?: string | null;
    /** The looks a visitor may switch between: shown from two on. */
    mapStyles?: readonly string[] | string | null;
    land?: MapSource | false | null;
    lakes?: MapSource | false | null;
    graticule?: boolean;
    labels?: boolean;
    /** Shapes drawn over the land. */
    geojson?: MapSource | false | null;
    /** The ISO code of the one country to draw. */
    country?: string | null;
    /** True for the config's `places`; those of `country` by default. */
    cities?: MapSource | boolean | null;
    /** Split `country` into the zones of its cities. */
    zones?: boolean;
    /**
     * The far parts of `country` (Réunion, Hawaii, the Canary Islands…) beside it, each in a frame
     * at its own scale, with a button to put them back: true, `apart` to start with them at their
     * own place, or a list of your own.
     */
    territories?: boolean | 'apart' | (string & {}) | readonly MapTerritory[] | null;
    /** The shape properties that join it to its value, in order of preference. */
    valueKey?: string | readonly string[] | null;
    /** The shape properties that name it, in order of preference. */
    nameKey?: string | readonly string[] | null;
    /** Frame the data at first. */
    fit?: boolean;
    /** False: the wheel scrolls the page, a pinch still zooms. */
    scrollZoom?: boolean;
    controls?: boolean;
    height?: string | number | null;
    /** card, or minimal: no frame. */
    variant?: string | null;
    /** The viewport's name to assistive technology: Map. */
    label?: string | null;
    /** The subdivisions of `country`: states, or adm1 to adm5. */
    divisions?: MapDivisionLevel | (string & {}) | null;
    /** The finer ones a click opens. */
    drillDown?: MapDivisionLevel | (string & {}) | null;
    /** What a division's label shows: code, name, or false. */
    labelKey?: 'code' | 'name' | false | (string & {}) | null;
    /**
     * Where the subdivisions come from, `{country}` and `{level}` in it filled in: the kit's own
     * Laravel route by default.
     */
    divisionsUrl?: string | null;
    /** The same for those inside one division, with `{of}` (its level) and `{within}` (its key) too. */
    drillDownUrl?: string | null;
    /** A hovered or selected division: a palette name (orange, warning-600) or any CSS colour. */
    highlight?: string | null;
}

export interface MapDataProps {
    /** By code (FR), or by what `valueKey` names. */
    values?: MapValues | null;
    /** By city name. */
    cityValues?: MapValues | null;
    /** By code or name: a palette name (success, red-500) or any CSS colour. */
    colors?: Readonly<Record<string, string | null | undefined>> | null;
    /** By code or name: what the tooltip says. */
    details?: Readonly<Record<string, MapDetail | null | undefined>> | null;
    /** The codes or names drawn as selected. */
    selected?: ReadonlyArray<string | number> | string | null;
    markers?: readonly MapMarker[] | null;
}

/** The kit's route for a country's subdivisions (GET, `neura-kit.map.divisions`), and those within one. */
export const MAP_DIVISIONS_URL = '/neura-kit/map/divisions/{country}/{level}';

const VALUE_KEYS = ['ISO_A2_EH', 'ISO_A2', 'iso_a2', 'ISO', 'iso', 'code', 'id'];

/** The view's $levels: a source in its resolutions. */
function levels(source: MapSource | boolean | null | undefined, config: NeuraKitStyleConfig): Levels | null {
    if (source === null || source === undefined || source === false || source === '') return null;
    if (typeof source === 'object') return [{ source, from: 0 }];

    return mapDataset(String(source), config).map(({ url, from }) => ({ source: url, from }));
}

const known = (level: unknown): level is MapDivisionLevel => (mapDivisionLevels as readonly unknown[]).includes(level);
const list = (value: string | readonly string[]): string[] => (typeof value === 'string' ? [value] : [...value]);
const address = (template: string, parts: Record<string, string>) => template.replace(/\{(\w+)\}/g, (whole, name: string) => parts[name] ?? whole);

/** The view's $divisionConfig. NativeMap fills `__KEY__` with the key of the division opened. */
function divisionConfig(props: MapSettingsProps, country: string, level: string, drill: string | null): MapDivisions {
    const template = props.divisionsUrl || MAP_DIVISIONS_URL;
    const inside = props.drillDownUrl || `${template}${template.includes('?') ? '&' : '?'}of={of}&within={within}`;
    const labels = props.labelKey === undefined ? 'code' : props.labelKey;

    return {
        url: address(template, { country, level }),
        level,
        drill: drill ? address(inside, { country, level: drill, of: level, within: '__KEY__' }) : null,
        labels: labels === 'code' ? 'code' : labels === 'name' ? 'name' : false,
    };
}

/** The view's $highlightValue: a palette name as its theme colour. */
function highlighted(color: string): string {
    const match = /^([a-z]+)(?:-(\d{2,3}))?$/.exec(color);
    if (!match) return color;

    return match[2] ? `var(--color-${match[1]}-${match[2]})` : `var(--color-${match[1]}-500, var(--color-${match[1]}))`;
}

/** Str::studly() and Str::headline() of a look's name. */
const words = (name: string) => name.replace(/([a-z\d])([A-Z])/g, '$1 $2').split(/[\s_-]+/).filter(Boolean);
const studly = (name: string) => name.split(/[\s_-]+/).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('');
const headline = (name: string) => words(name).map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');

const numeric = (value: unknown) => (typeof value === 'number' ? Number.isFinite(value) : typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)));

/** The view's $territoryConfig: null for a map that brings none near, a null list for those the kit knows. */
function territoryConfig(territories: MapSettingsProps['territories'], country: string | null): { near: boolean; list: Territory[] | null } | null {
    if (!country || !phpTruthy(territories)) return null;
    if (!Array.isArray(territories)) return { near: territories !== 'apart', list: null };

    const list = (territories as readonly (MapTerritory | null)[])
        .filter((territory): territory is MapTerritory => Array.isArray(territory?.box) && territory.box.filter(numeric).length === 4)
        .map(({ name, box }) => ({ name: name ?? '', box: box.map(phpFloat) as Territory['box'] }));

    return list.length > 0 ? { near: true, list } : null;
}

/** The far territories a map may bring near: those of the list, or those known of the country. */
const territoriesIn = ({ territories, country }: { territories?: { list: Territory[] | null } | null; country: string | null }): Territory[] =>
    territories ? territories.list ?? territoriesOf(country) : [];

export interface MapContext {
    config: NeuraKitStyleConfig;
    locale: string;
    t: (key: string, params?: Record<string, string | number>, otherwise?: string) => string;
}

/** What the view works out in PHP. `engine` is its $config, the script's own. */
export function mapSettings(props: MapSettingsProps, { config, locale, t }: MapContext) {
    const country = phpTruthy(props.country) ? String(props.country).toUpperCase() : null;
    const divisions = country && known(props.divisions) ? props.divisions : null;
    const drillDown = divisions && known(props.drillDown) && props.drillDown !== divisions ? props.drillDown : null;
    const cities = props.cities ?? (country && !divisions ? 'places' : false);
    const land = props.land === undefined ? 'countries' : props.land;
    const lakes = props.lakes === undefined ? 'lakes' : props.lakes;

    const looks = mapStyles(config);
    const current = mapStyleName(props.mapStyle, config);
    const offered = (props.mapStyles ? list(props.mapStyles) : []).filter((name) => Object.prototype.hasOwnProperty.call(looks, name));
    const styles = Object.fromEntries(
        [...new Set([current, ...offered])].map((name): [string, MapStyle] => {
            const look = looks[name];

            return [name, {
                water: look.water ?? 'transparent',
                land: look.land ?? 'transparent',
                dot: look.dot ?? null,
                border: look.border ?? 'transparent',
                graticule: look.graticule ?? null,
                label: look.label ?? 'currentColor',
                ink: look.ink ?? look.label ?? 'currentColor',
                halo: look.halo ?? 'transparent',
                theme: look.theme ?? 'auto',
            }];
        }),
    );

    const tag = locale.replace(/_/g, '-');
    const language = tag.split('-')[0].toUpperCase();
    const center = props.center ?? [20, 0];
    const height = props.height ?? '420px';
    const territories = territoryConfig(props.territories, country);
    const boundaries = String(divisions ?? '').startsWith('adm') || String(drillDown ?? '').startsWith('adm');

    return {
        className: cx('nk-map', props.variant !== 'minimal' && cx('border border-edge', roundedClass(componentDefault('map', 'rounded', config), config), shadowClass(componentDefault('map', 'shadow', config), config))),
        style: {
            height: typeof height === 'number' ? `${height}px` : height,
            ...(props.highlight ? { '--nk-map-highlight': highlighted(props.highlight) } : {}),
        } as Record<string, string>,
        label: props.label ?? t('map'),
        zoomIn: t('zoomIn'),
        zoomOut: t('zoomOut'),
        controls: props.controls ?? true,
        drills: drillDown !== null,
        territories: territories !== null,
        territoriesLabel: t('mapTerritories'),
        stylesLabel: t('mapStyle'),
        offered: offered.length > 1 ? offered.map((name) => ({ name, label: t(`mapStyle${studly(name)}`, {}, headline(name)) })) : [],
        engine: {
            center: ('lat' in center ? [center.lat, center.lng] : [center[0], center[1]]) as [number, number],
            zoom: phpFloat(props.zoom ?? 2),
            minZoom: phpFloat(props.minZoom ?? 1),
            maxZoom: phpFloat(props.maxZoom ?? (drillDown ? 11 : 7)),
            style: current,
            styles,
            land: levels(land, config),
            lakes: levels(lakes, config),
            overlay: levels(props.geojson, config),
            divisions: country && divisions ? divisionConfig(props, country, divisions, drillDown) : null,
            country,
            cities: levels(cities === true ? 'places' : cities, config),
            zones: (props.zones ?? true) && !divisions && country !== null,
            graticule: props.graticule ?? true,
            labels: props.labels ?? true,
            fit: props.fit ?? false,
            scrollZoom: props.scrollZoom ?? true,
            valueKeys: props.valueKey?.length ? list(props.valueKey) : VALUE_KEYS,
            // In English, Natural Earth's NAME is the common name; NAME_EN is the formal one.
            nameKeys: props.nameKey?.length ? list(props.nameKey) : [...(language === 'EN' ? [] : [`NAME_${language}`]), 'NAME', 'name', 'ADMIN'],
            locale: tag,
            noData: t('noData'),
            credit: land || lakes ? mapCredit(boundaries, config) : null,
            ...(territories ? { territories } : {}),
            ...(country && present(props.maxZoom) ? { zoomLimit: true } : {}),
        },
    };
}

export type MapSettings = ReturnType<typeof mapSettings>;
export type MapEngineConfig = MapSettings['engine'];

const present = (value: unknown) => value !== null && value !== undefined && value !== '';
const record = <T>(given: Readonly<Record<string, unknown>> | null | undefined, read: (value: unknown) => T): Record<string, T> =>
    Object.fromEntries(Object.entries(given ?? {}).filter(([, value]) => present(value)).map(([key, value]) => [key, read(value)]));

/** The view's $data, copied: what the app changes in place is other data. */
export function mapData(props: MapDataProps) {
    const selected = props.selected ?? [];

    return {
        values: record(props.values, Number),
        cityValues: record(props.cityValues, Number),
        colors: record(props.colors, String),
        details: record(props.details, (detail) =>
            Array.isArray(detail) ? [...detail] : typeof detail === 'object' ? { ...(detail as object), lines: [...((detail as { lines?: string[] }).lines ?? [])] } : String(detail),
        ) as Record<string, NativeDetail>,
        selected: (typeof selected === 'string' ? [selected] : [...selected]).map(String),
        markers: [...(props.markers ?? [])].filter((marker) => marker && present(marker.lat) && present(marker.lng)).map((marker) => ({ ...marker })),
    };
}

export type MapData = ReturnType<typeof mapData>;

/** What each event of the map carries. */
export interface MapEvents {
    /** The map asks for data, or has all it asked for. */
    busy: { busy: boolean };
    error: { layer: string; message: string };
    /** The map has come to rest elsewhere. */
    move: MapView;
    /** Anywhere but on a marker or a city. */
    click: { lat: number; lng: number };
    'marker-click': MapMarker;
    'city-click': { name: string; value: number | null; population: number; region: string | null; lat: number; lng: number; properties: Record<string, unknown> };
    /** A shape: of the land, the overlay (`geojson`) or the divisions. */
    'feature-click': { layer: 'land' | 'overlay' | 'divisions' | 'children'; key: string | null; name: string | null; value: number | null; properties: Record<string, unknown> };
    'division-click': { key: string | null; code: string | null; name: string | null; level: string | null; parent: string | null; value: number | null; properties: Record<string, unknown> };
    /** A division opened on its own divisions, then closed. */
    drill: MapDrilled;
    undrill: Record<string, never>;
    /** A visitor chose another look. */
    style: { style: string };
    /** The country's far territories were brought beside it, or put back at their own place. */
    territories: { near: boolean };
}
export interface MapView {
    lat: number;
    lng: number;
    zoom: number;
}
export interface MapDrilled {
    key: string;
    name: string | null;
}
export type MapEventName = keyof MapEvents;
/** The events by name: the DOM's are `map-` and the name, bubbling from the root as Blade's do. */
export const MAP_EVENTS = ['busy', 'error', 'move', 'click', 'marker-click', 'city-click', 'feature-click', 'division-click', 'drill', 'undrill', 'style', 'territories'] as const satisfies readonly MapEventName[];

/** The state of the view's Alpine component. */
export interface MapState {
    style: string;
    loading: boolean;
    failed: boolean;
    /** The division opened by a click, while its own divisions are shown. */
    drilled: MapDrilled | null;
    /** The country has far territories to bring near… */
    distant: boolean;
    /** …and they are. */
    near: boolean;
}

/** The state a map starts in: the server's too. */
export function mapState(engine: MapEngineConfig): MapState {
    const distant = territoriesIn(engine).length > 0;

    return { style: engine.style, loading: false, failed: false, drilled: null, distant, near: distant && engine.territories?.near === true };
}

/** What an app can ask of a map: what a Blade page reads and calls on it. */
export interface MapHandle extends Readonly<MapState> {
    /** The map's root. */
    readonly element: HTMLDivElement | null;
    zoomIn(): void;
    zoomOut(): void;
    /** Frame the data: the country, the shapes with a value and the markers. */
    fit(): void;
    /** Leave the division a click opened. */
    back(): void;
    /** Another of the looks offered. */
    useStyle(name: string): void;
    /** The far territories beside the country, or at their own place: the other way round without a word. */
    toggleTerritories(near?: boolean): void;
}

/** What the adapter needs of the class beyond its public methods: see press(), hush() and configure(). */
interface MapInternals {
    click(target: EventTarget | null, at: { x: number; y: number }): void;
    render(): void;
    setShapes(): void;
    setCities(): void;
    /** The map has yet to be framed on data still on its way. */
    fitWhenReady: boolean;
    /** The view fit() left: a country is framed again as its room changes until the visitor moves the map. */
    framed: string;
}

export interface MapHost {
    emit<Name extends MapEventName>(name: Name, detail: MapEvents[Name]): void;
    changed(state: MapState): void;
}

/** The adapter's init(), its methods and destroy(), for one viewport. */
export function createMap(viewport: HTMLElement, settings: { engine: MapEngineConfig; data: MapData }, host: MapHost) {
    let config = settings.engine;
    let data = settings.data;
    let state = mapState(config);
    let map: NativeMap | null = null;
    /** Which of the maps drawn here is speaking: one replaced, or taken away, is not heard. */
    let turn = 0;
    /** The app moves its own territories: it is not told so. */
    let quiet = false;

    const set = (next: Partial<MapState>) => {
        state = { ...state, ...next };
        host.changed(state);
    };

    const start = (from?: MapView, framed = '') => {
        const mine = ++turn;
        const made = new NativeMap(
            viewport,
            {
                center: from ? { lat: from.lat, lng: from.lng } : { lat: Number(config.center[0]), lng: Number(config.center[1]) },
                zoom: from ? from.zoom : config.zoom,
                minZoom: config.minZoom,
                maxZoom: config.maxZoom,
                zoomLimit: Boolean(config.zoomLimit),
                style: config.styles[state.style],
                land: config.land,
                lakes: config.lakes,
                overlay: config.overlay,
                divisions: config.divisions,
                country: config.country,
                cities: config.cities,
                zones: config.zones,
                graticule: config.graticule,
                labels: config.labels,
                scrollZoom: config.scrollZoom,
                valueKeys: config.valueKeys,
                nameKeys: config.nameKeys,
                locale: config.locale,
                noData: config.noData,
                credit: config.credit,
                territories: config.territories ? { near: state.near, list: territoriesIn(config) } : null,
            },
            (event, detail) => {
                if (mine !== turn) return;
                if (event === 'busy') set({ loading: Boolean(detail.busy) });
                else if (event === 'error') set({ failed: true });
                else if (event === 'drill') set({ drilled: { key: String(detail.key), name: (detail.name as string | null) ?? null } });
                else if (event === 'undrill') set({ drilled: null });
                else if (event === 'territories') {
                    set({ near: Boolean(detail.near) });
                    if (quiet) return;
                }
                host.emit(event as MapEventName, detail as never);
            },
        );
        map = made;
        made.setValues(data.values);
        made.setCityValues(data.cityValues);
        made.setColors(data.colors);
        made.setDetails(data.details);
        made.setSelected(data.selected);
        made.setMarkers(data.markers);

        // A focused country is framed, with the islands close to it, once its shape has loaded.
        if (!from && (config.fit || config.country)) made.fit();
        else if (from) (made as unknown as MapInternals).framed = framed;
    };

    const stop = () => {
        turn++;
        if (map) {
            map.destroy();
            hush(map);
        }
        map = null;
    };

    /**
     * Enter or Space on a marker or a city: the browser makes a click of it that no pointer went
     * before (`detail` is 0), which the class, listening to pointers, does not hear.
     */
    const press = (event: MouseEvent) => {
        const button = event.detail === 0 ? (event.target as Element | null)?.closest?.('.nk-map-marker, .nk-map-city') : null;
        if (!button || !map) return;
        const [box, frame] = [button.getBoundingClientRect(), viewport.getBoundingClientRect()];
        (map as unknown as MapInternals).click(button, { x: box.left + box.width / 2 - frame.left, y: box.top + box.height / 2 - frame.top });
    };
    viewport.addEventListener('click', press);
    start();

    return {
        get state() {
            return state;
        },
        zoomIn: () => map?.zoomIn(),
        zoomOut: () => map?.zoomOut(),
        fit: () => map?.fit(),
        back: () => map?.back(),
        useStyle(name: string) {
            if (!Object.prototype.hasOwnProperty.call(config.styles, name) || name === state.style) return;
            set({ style: name });
            map?.setStyle(config.styles[name]);
            host.emit('style', { style: name });
        },
        toggleTerritories: (near?: boolean) => map?.setTerritories(near ?? !state.near),
        /**
         * New props. Other data is handed over, each kind for itself, another look painted; anything
         * else is another map, from where the visitor had taken this one if it still shows the same place.
         */
        configure(next: { engine: MapEngineConfig; data: MapData }) {
            const before = config;
            const old = data;
            config = next.engine;
            data = next.data;

            const { style, styles, territories, ...rest } = next.engine;
            const { style: styleBefore, styles: stylesBefore, territories: territoriesBefore, ...restBefore } = before;
            const look = style !== styleBefore || !Object.prototype.hasOwnProperty.call(styles, state.style) ? style : state.style;
            const repaint = look !== state.style || !sameData(styles[look], stylesBefore[state.style]);

            // The same territories stay where the visitor put them, until the app says otherwise.
            const parts = (one: MapEngineConfig) => [one.country, one.territories ? { list: one.territories.list } : null];
            const same = sameData(parts(config), parts(before));
            const fresh = mapState(config);
            const near = same && territories?.near === territoriesBefore?.near ? state.near : fresh.near;

            if (!map || !same || !sameData(rest, restBefore)) {
                const place = (one: MapEngineConfig) => [one.center, one.zoom, one.country, one.fit, one.divisions];
                const last = map as unknown as MapInternals | null;
                const settled = map && !state.drilled && !last?.fitWhenReady && same && near === state.near;
                const from = map && settled && sameData(place(config), place(before)) ? map.view() : undefined;
                const framed = last?.framed;
                stop();
                set({ ...fresh, style: look, near });
                start(from, framed);
                return;
            }

            if (repaint) {
                if (look !== state.style) set({ style: look });
                map.setStyle(styles[look]);
            }
            if (near !== state.near) {
                quiet = true;
                map.setTerritories(near);
                quiet = false;
            }
            if (!sameData(old.values, data.values)) map.setValues(data.values);
            if (!sameData(old.cityValues, data.cityValues)) map.setCityValues(data.cityValues);
            if (!sameData(old.colors, data.colors)) map.setColors(data.colors);
            if (!sameData(old.details, data.details)) map.setDetails(data.details);
            if (!sameData(old.selected, data.selected)) map.setSelected(data.selected);
            if (!sameData(old.markers, data.markers)) map.setMarkers(data.markers);
        },
        destroy() {
            viewport.removeEventListener('click', press);
            stop();
        },
    };
}

/** A destroyed map draws again when a dataset it had asked for comes in, and asks for the next: no more. */
function hush(map: NativeMap): void {
    const off = map as unknown as MapInternals;
    off.render = off.setShapes = off.setCities = () => {};
}

export type MapEngine = ReturnType<typeof createMap>;
