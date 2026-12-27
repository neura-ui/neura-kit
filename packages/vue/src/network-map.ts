import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, watch, type PropType } from 'vue';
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
    type NetworkEventName,
    type NetworkEvents,
    type NetworkMapHandle,
    type NetworkScale,
    type NetworkSettingsProps,
    type NetworkState,
    type NetworkTeamMember,
} from '../../shared/src/network-map';
import { sameData } from '../../shared/src/same-data';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';

export type { NetworkCompany, NetworkContact, NetworkEvents, NetworkMapHandle, NetworkScale, NetworkTeamMember };

type Settings = NetworkSettingsProps;
type Data = NetworkDataProps;

/**
 * <neura::network-map> in Vue: who knows whom. The `team` stands in the middle, the `groups` around it
 * with their people, and a line goes from each member to everyone they are in touch with. A template
 * ref has what a Blade page calls: `focusOn()`, `showAll()`, `fit()`…
 */
export const NetworkMap = defineComponent({
    name: 'NetworkMap',
    props: {
        team: { type: Array as PropType<Data['team']>, default: undefined },
        groups: { type: Array as PropType<Data['groups']>, default: undefined },
        /** The id of the group shown alone. */
        focused: { type: [String, Number] as PropType<Data['focused']>, default: undefined },
        /** The strengths of a relationship: strong, good, weak and cold by default. */
        strengths: { type: Array as PropType<Settings['strengths']>, default: undefined },
        minZoom: { type: [Number, String] as PropType<Settings['minZoom']>, default: undefined },
        maxZoom: { type: [Number, String] as PropType<Settings['maxZoom']>, default: undefined },
        /** The wheel zooms by itself; without it, with Ctrl or ⌘, and the page still scrolls. */
        scrollZoom: { type: Boolean, default: false },
        controls: { type: Boolean, default: true },
        legend: { type: Boolean, default: true },
        /** The team's line in the legend: Your team. */
        teamLabel: { type: String as PropType<Settings['teamLabel']>, default: undefined },
        height: { type: [String, Number] as PropType<Settings['height']>, default: undefined },
        /** card, or minimal: no frame. */
        variant: { type: String as PropType<Settings['variant']>, default: undefined },
        label: { type: String as PropType<Settings['label']>, default: undefined },
    },
    emits: {
        /** The payload of the DOM event of the same name, which leaves the root too. */
        'network-select': (_detail: NetworkEvents['select']) => true,
        'network-focus': (_detail: NetworkEvents['focus']) => true,
        'network-unfocus': (_detail: NetworkEvents['unfocus']) => true,
    },
    setup(props, { emit, expose }) {
        const kit = useNeuraKit();
        const root = ref<HTMLDivElement | null>(null);
        const viewport = ref<HTMLDivElement | null>(null);
        const settings = computed(() => networkSettings(props, kit.value));
        const data = computed(() => networkData(props));
        const state = shallowRef<NetworkState>(NETWORK_STATE);
        let engine: NetworkEngine | null = null;
        const say = emit as (name: `network-${NetworkEventName}`, detail: unknown) => void;

        onMounted(() => {
            if (!viewport.value) return;
            engine = createNetwork(viewport.value, { engine: settings.value.engine, data: data.value }, {
                emit(name, detail) {
                    root.value?.dispatchEvent(new CustomEvent(`network-${name}`, { detail, bubbles: true, composed: true, cancelable: true }));
                    say(`network-${name}`, detail);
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

        const handle: NetworkMapHandle = {
            get element() {
                return root.value;
            },
            get zoom() {
                return state.value.zoom;
            },
            get focused() {
                return state.value.focused;
            },
            zoomIn: () => engine?.zoomIn(),
            zoomOut: () => engine?.zoomOut(),
            zoomTo: (zoom) => engine?.zoomTo(zoom),
            fit: () => engine?.fit(),
            focusOn: (id) => engine?.focusOn(id),
            showAll: () => engine?.showAll(),
        };
        expose(handle as never);

        const icon = (name: 'plus' | 'minus' | 'x-mark' | 'chevron-down', size = 'size-4') => h(OutlineIcon, { name, 'data-slot': 'icon', class: size });
        const button = (label: string, glyph: ReturnType<typeof h>, onClick: () => void) => h('button', { type: 'button', class: 'nk-network-control', 'aria-label': label, onClick }, [glyph]);

        return () => {
            const view = settings.value;
            const { focused, zoom } = state.value;

            return h('div', { ref: root, 'data-nk-network': '', class: view.className, style: view.style }, [
                h('div', { ref: viewport, class: 'nk-network-viewport', tabindex: 0, role: 'region', 'aria-label': view.label }),
                h('div', { class: 'nk-network-focus', role: 'status' }, [
                    h('button', { type: 'button', class: 'nk-network-back', style: focused ? undefined : { display: 'none' }, onClick: () => engine?.leave() }, [
                        h('span', { class: 'nk-network-back-name' }, focused?.name ?? ''),
                        ' ',
                        h('span', { class: 'nk-network-back-hint' }, view.showAll),
                        icon('x-mark'),
                    ]),
                ]),
                view.legend
                    ? h('ul', { class: 'nk-network-legend', 'aria-label': view.legendLabel }, [
                        ...view.dots.map((dot) => h('li', { key: dot.id }, [h('span', { class: 'nk-network-dot', style: dot.style }), dot.label])),
                        h('li', { key: 'team:', class: 'nk-network-legend-team' }, [h('span', { class: 'nk-network-dot' }), view.teamLabel]),
                    ])
                    : null,
                view.controls
                    ? h('div', { class: 'nk-network-controls' }, [
                        button(view.zoomOut, icon('minus'), () => engine?.zoomOut()),
                        h('span', { class: 'nk-network-zoom' }, [
                            h('select', { 'aria-label': view.zoom, onChange: (event: Event) => chooseZoom(event.currentTarget as HTMLSelectElement, engine) }, [
                                h('option', { value: '', hidden: true }, `${Math.round(zoom * 100)}%`),
                                ...view.zooms.map((step) => h('option', { key: step, value: step }, `${step * 100}%`)),
                            ]),
                            icon('chevron-down', 'size-3'),
                        ]),
                        button(view.zoomIn, icon('plus'), () => engine?.zoomIn()),
                        button(view.fit, h('svg', { viewBox: '0 0 20 20', fill: 'none', class: 'size-4', 'aria-hidden': 'true' }, [
                            h('path', { d: NETWORK_FIT_PATH, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
                        ]), () => engine?.fit()),
                    ])
                    : null,
            ]);
        };
    },
});
