import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, toRaw, watch, type PropType } from 'vue';
import {
    MAP_EVENTS,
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
import { sameData } from '../../shared/src/same-data';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';

export type { MapDetail, MapDrilled, MapEvents, MapGeoData, MapHandle, MapMarker, MapSource, MapTerritory, MapView };

type Settings = MapSettingsProps;
type Data = MapDataProps;

/** A dataset as the app holds it, not through Vue's proxies: it is large, and replaced rather than changed. */
const raw = <T>(source: T): T => (typeof source === 'object' && source !== null ? toRaw(source) : source);

/**
 * <neura::map> in Vue: a map drawn from open data, in the kit's own looks, by the kit's own class
 * (shared/src/map.ts). It pans, zooms and is coloured by `values`; new data, changed in place or not,
 * is painted in place. A template ref has what a Blade page calls: `zoomIn()`, `fit()`, `back()`…
 *
 * Named NeuraMap here, so that nothing in the package stands before the language's own Map.
 */
export const NeuraMap = defineComponent({
    name: 'NeuraMap',
    props: {
        /** Latitude, longitude. */
        center: { type: [Array, Object] as PropType<Settings['center']>, default: undefined },
        zoom: { type: [Number, String] as PropType<Settings['zoom']>, default: undefined },
        minZoom: { type: [Number, String] as PropType<Settings['minZoom']>, default: undefined },
        /** 7, or 11 with `drillDown`. */
        maxZoom: { type: [Number, String] as PropType<Settings['maxZoom']>, default: undefined },
        /** The look: standard, dark, atlas, blueprint, paper, dots, or one of the app's config. */
        mapStyle: { type: String as PropType<Settings['mapStyle']>, default: undefined },
        /** The looks a visitor may switch between: shown from two on. */
        mapStyles: { type: [Array, String] as PropType<Settings['mapStyles']>, default: undefined },
        /** A dataset of the config (countries), a URL, GeoJSON or TopoJSON data, or false. */
        land: { type: [String, Object, Boolean] as PropType<Settings['land']>, default: undefined },
        lakes: { type: [String, Object, Boolean] as PropType<Settings['lakes']>, default: undefined },
        graticule: { type: Boolean, default: true },
        labels: { type: Boolean, default: true },
        /** Shapes drawn over the land. */
        geojson: { type: [String, Object, Boolean] as PropType<Settings['geojson']>, default: undefined },
        /** The ISO code of the one country to draw. */
        country: { type: String as PropType<Settings['country']>, default: undefined },
        /** True for the config's `places`; those of `country` by default. */
        cities: { type: [String, Object, Boolean] as PropType<Settings['cities']>, default: undefined },
        /** Split `country` into the zones of its cities. */
        zones: { type: Boolean, default: true },
        /** The far parts of `country` beside it: true, `apart` to start with them at their own place, or a list of your own. */
        territories: { type: [Boolean, String, Array] as PropType<Settings['territories']>, default: undefined },
        valueKey: { type: [String, Array] as PropType<Settings['valueKey']>, default: undefined },
        nameKey: { type: [String, Array] as PropType<Settings['nameKey']>, default: undefined },
        /** Frame the data at first. */
        fit: { type: Boolean, default: false },
        /** False: the wheel scrolls the page, a pinch still zooms. */
        scrollZoom: { type: Boolean, default: true },
        controls: { type: Boolean, default: true },
        height: { type: [String, Number] as PropType<Settings['height']>, default: undefined },
        /** card, or minimal: no frame. */
        variant: { type: String as PropType<Settings['variant']>, default: undefined },
        label: { type: String as PropType<Settings['label']>, default: undefined },
        /** The subdivisions of `country`: states, or adm1 to adm5. */
        divisions: { type: String as PropType<Settings['divisions']>, default: undefined },
        /** The finer ones a click opens. */
        drillDown: { type: String as PropType<Settings['drillDown']>, default: undefined },
        /** What a division's label shows: code, name, or false. */
        labelKey: { type: [String, Boolean] as PropType<Settings['labelKey']>, default: undefined },
        /** Where the subdivisions come from: `{country}` and `{level}` are filled in. */
        divisionsUrl: { type: String as PropType<Settings['divisionsUrl']>, default: undefined },
        /** The same for those inside one division, with `{of}` and `{within}` too. */
        drillDownUrl: { type: String as PropType<Settings['drillDownUrl']>, default: undefined },
        /** A hovered or selected division: a palette name (orange, warning-600) or any CSS colour. */
        highlight: { type: String as PropType<Settings['highlight']>, default: undefined },
        /** Figures by code (FR), or by what `valueKey` names. */
        values: { type: Object as PropType<Data['values']>, default: undefined },
        cityValues: { type: Object as PropType<Data['cityValues']>, default: undefined },
        colors: { type: Object as PropType<Data['colors']>, default: undefined },
        details: { type: Object as PropType<Data['details']>, default: undefined },
        selected: { type: [Array, String] as PropType<Data['selected']>, default: undefined },
        markers: { type: Array as PropType<Data['markers']>, default: undefined },
    },
    emits: {
        /** The payload of the DOM event of the same name, which leaves the root too. */
        'map-busy': (_detail: MapEvents['busy']) => true,
        'map-error': (_detail: MapEvents['error']) => true,
        'map-move': (_detail: MapEvents['move']) => true,
        'map-click': (_detail: MapEvents['click']) => true,
        'map-marker-click': (_detail: MapEvents['marker-click']) => true,
        'map-city-click': (_detail: MapEvents['city-click']) => true,
        'map-feature-click': (_detail: MapEvents['feature-click']) => true,
        'map-division-click': (_detail: MapEvents['division-click']) => true,
        'map-drill': (_detail: MapEvents['drill']) => true,
        'map-undrill': (_detail: MapEvents['undrill']) => true,
        'map-style': (_detail: MapEvents['style']) => true,
        'map-territories': (_detail: MapEvents['territories']) => true,
    },
    setup(props, { emit, expose }) {
        const kit = useNeuraKit();
        const root = ref<HTMLDivElement | null>(null);
        const viewport = ref<HTMLDivElement | null>(null);
        const settings = computed(() => mapSettings({ ...props, land: raw(props.land), lakes: raw(props.lakes), geojson: raw(props.geojson), cities: raw(props.cities) }, kit.value));
        const data = computed(() => mapData(props));
        const state = shallowRef<MapState>(mapState(settings.value.engine));
        let engine: MapEngine | null = null;
        const say = emit as (name: `map-${MapEventName}`, detail: unknown) => void;

        onMounted(() => {
            if (!viewport.value) return;
            engine = createMap(viewport.value, { engine: settings.value.engine, data: data.value }, {
                emit(name, detail) {
                    root.value?.dispatchEvent(new CustomEvent(`map-${name}`, { detail, bubbles: true, composed: true, cancelable: true }));
                    if (MAP_EVENTS.includes(name)) say(`map-${name}`, detail);
                },
                changed: (next) => (state.value = next),
            });
        });
        onBeforeUnmount(() => {
            engine?.destroy();
            engine = null;
        });
        // New props: what they change, when they change something.
        watch(
            [() => settings.value.engine, data],
            ([next, nextData], [before, dataBefore]) => {
                if (!sameData(next, before) || !sameData(nextData, dataBefore)) engine?.configure({ engine: next, data: nextData });
            },
            { flush: 'post' },
        );

        const handle: MapHandle = {
            get element() {
                return root.value;
            },
            get style() {
                return state.value.style;
            },
            get loading() {
                return state.value.loading;
            },
            get failed() {
                return state.value.failed;
            },
            get drilled() {
                return state.value.drilled;
            },
            get distant() {
                return state.value.distant;
            },
            get near() {
                return state.value.near;
            },
            zoomIn: () => engine?.zoomIn(),
            zoomOut: () => engine?.zoomOut(),
            fit: () => engine?.fit(),
            back: () => engine?.back(),
            useStyle: (name) => engine?.useStyle(name),
            toggleTerritories: (near) => engine?.toggleTerritories(near),
        };
        expose(handle as never);

        const icon = (name: 'plus' | 'minus' | 'arrow-left' | 'arrows-pointing-in') => h(OutlineIcon, { name, 'data-slot': 'icon', class: 'size-4' });
        const button = (label: string, name: 'plus' | 'minus', onClick: () => void) => h('button', { type: 'button', class: 'nk-map-control', 'aria-label': label, onClick }, [icon(name)]);

        return () => {
            const view = settings.value;
            const { drilled, loading, distant, near, style: look } = state.value;

            return h('div', { ref: root, 'data-nk-map': '', class: view.className, style: view.style }, [
                h('div', { ref: viewport, class: 'nk-map-viewport', tabindex: 0, role: 'region', 'aria-roledescription': 'map', 'aria-label': view.label }),
                view.controls
                    ? h('div', { class: 'nk-map-controls' }, [
                        button(view.zoomIn, 'plus', () => engine?.zoomIn()),
                        button(view.zoomOut, 'minus', () => engine?.zoomOut()),
                        view.territories
                            ? h('button', {
                                type: 'button', class: cx('nk-map-control', near && 'is-active'), style: distant ? undefined : { display: 'none' }, 'aria-pressed': near,
                                'aria-label': view.territoriesLabel, title: view.territoriesLabel, onClick: () => engine?.toggleTerritories(),
                            }, [icon('arrows-pointing-in')])
                            : null,
                    ])
                    : null,
                view.drills
                    ? h('button', { type: 'button', class: 'nk-map-back', style: drilled ? undefined : { display: 'none' }, onClick: () => engine?.back() }, [icon('arrow-left'), h('span', drilled?.name ?? '')])
                    : null,
                view.offered.length > 0
                    ? h('div', { class: 'nk-map-styles', role: 'radiogroup', 'aria-label': view.stylesLabel }, view.offered.map(({ name, label }) =>
                        h('button', { key: name, type: 'button', role: 'radio', class: cx('nk-map-style', look === name && 'is-active'), 'aria-checked': look === name, onClick: () => engine?.useStyle(name) }, label)))
                    : null,
                h('div', { class: 'nk-map-status', style: loading ? undefined : { display: 'none' } }, [h(Spinner, { variant: 'ring', size: 'sm', color: 'current' })]),
            ]);
        };
    },
});
