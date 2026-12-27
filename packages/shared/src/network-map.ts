import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { NativeNetwork, tone, type NetworkData, type NetworkOptions, type NetworkState, type NetworkStrength } from '../../laravel/resources/js/features/data/network-map/NativeNetwork';
import { sameData } from './same-data';
import { cx, phpFloat } from './utils';

/**
 * <neura::network-map> (packages/laravel/resources/views/neura/network-map/index.blade.php) for the packages.
 *
 * The map is drawn by the kit's own class (packages/laravel/resources/js/features/data/network-map/NativeNetwork.ts),
 * the same file, in the viewport the view leaves empty. Here is what stands around it: what the view
 * works out in PHP (networkSettings(), networkData()) and what its Alpine adapter does (createNetwork()).
 */

export type { NetworkState, NetworkStrength };

type Id = string | number;

/** Someone of the team, in the middle of the map. */
export interface NetworkTeamMember {
    id: Id;
    name?: string | null;
    /** What the label says; the first word of the name without it. */
    short?: string | null;
    avatar?: string | null;
    /** A palette name (`success`, `orange-600`) or any CSS colour. */
    color?: string | null;
}

/** Someone the team is in touch with. */
export interface NetworkContact {
    id: Id;
    name?: string | null;
    role?: string | null;
    avatar?: string | null;
    color?: string | null;
    /** The id of one of the strengths: strong, good, weak or cold. */
    strength?: string | null;
    /** A line of the tooltip: the last contact, say. */
    note?: string | null;
    /** The ids of the team members in touch with them. */
    links?: readonly Id[] | null;
}

/** A company, a club, a class: its people stand around it. */
export interface NetworkCompany {
    id: Id;
    name?: string | null;
    logo?: string | null;
    color?: string | null;
    people?: readonly NetworkContact[] | null;
}

export interface NetworkScale {
    id: Id;
    label?: string | null;
    color?: string | null;
}

export interface NetworkDataProps {
    team?: readonly NetworkTeamMember[] | null;
    groups?: readonly NetworkCompany[] | null;
    /** The id of the group shown alone. */
    focused?: Id | null;
}

export interface NetworkSettingsProps {
    /** The strengths of a relationship, for the ring of each person and the legend: strong, good, weak and cold by default. */
    strengths?: readonly NetworkScale[] | null;
    minZoom?: number | string | null;
    maxZoom?: number | string | null;
    /** The wheel zooms by itself; without it, with Ctrl or ⌘, and the page still scrolls. */
    scrollZoom?: boolean;
    controls?: boolean;
    legend?: boolean;
    /** The team's line in the legend: Your team. */
    teamLabel?: string | null;
    height?: string | number | null;
    /** card, or minimal: no frame. */
    variant?: string | null;
    /** The viewport's name to assistive technology: Network map. */
    label?: string | null;
}

export interface NetworkContext {
    config: NeuraKitStyleConfig;
    t: (key: string, params?: Record<string, string | number>, otherwise?: string) => string;
}

/** What the zoom's list offers, of what the map allows. */
const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2];
const COLD = 'var(--nk-network-cold)';
/** The view's $text. */
const text = (value: unknown): string | null => (value === null || value === undefined || value === '' ? null : String(value));
/** The view's $listed. */
const listed = <Item extends { id: Id }>(items: readonly Item[] | null | undefined): Item[] => [...(items ?? [])].filter((item) => item && text(item.id) !== null);
/** The view's $entry: what is not said is left out. */
const entry = <More extends object>(item: { id: Id; name?: string | null; color?: string | null }, more: More) =>
    Object.fromEntries(Object.entries({ id: String(item.id), name: String(item.name ?? item.id), color: text(item.color), ...more }).filter(([, value]) => value !== null)) as { id: string; name: string } & More;

/** The view's $data, copied: what the app changes in place is other data. */
export function networkData(props: NetworkDataProps): NetworkData {
    return {
        members: listed(props.team).map((member) => entry(member, { short: text(member.short), avatar: text(member.avatar) })),
        groups: listed(props.groups).map((group) =>
            entry(group, {
                logo: text(group.logo),
                people: listed(group.people).map((person) =>
                    entry(person, { role: text(person.role), avatar: text(person.avatar), strength: text(person.strength), note: text(person.note), links: [...(person.links ?? [])].map(String) })),
            })),
        focused: text(props.focused),
    };
}

/** What the view works out in PHP. `engine` is its $config, the script's own. */
export function networkSettings(props: NetworkSettingsProps, { config, t }: NetworkContext) {
    const strengths: NetworkStrength[] = props.strengths
        ? listed(props.strengths).map(({ id, label, color }) => ({ id: String(id), label: String(label ?? id), color: text(color) ?? COLD }))
        : [
              { id: 'strong', label: t('networkStrong'), color: 'var(--nk-network-strong)' },
              { id: 'good', label: t('networkGood'), color: 'var(--nk-network-good)' },
              { id: 'weak', label: t('networkWeak'), color: 'var(--nk-network-weak)' },
              { id: 'cold', label: t('networkCold'), color: COLD },
          ];
    const height = props.height ?? '520px';

    return {
        className: cx(
            'nk-network',
            props.variant !== 'minimal' && cx('border border-edge', roundedClass(componentDefault('network-map', 'rounded', config), config), shadowClass(componentDefault('network-map', 'shadow', config), config)),
        ),
        style: { height: typeof height === 'number' || /^\d+(\.\d+)?$/.test(height) ? `${height}px` : height },
        label: props.label ?? t('networkMap'),
        controls: props.controls ?? true,
        legend: props.legend ?? true,
        legendLabel: t('networkStrength'),
        dots: strengths.map(({ id, label, color }) => ({ id, label, style: { '--nk-network-tone': tone(color) } as Record<string, string> })),
        teamLabel: props.teamLabel ?? t('networkTeam'),
        showAll: t('networkShowAll'),
        zoomIn: t('zoomIn'),
        zoomOut: t('zoomOut'),
        fit: t('networkFit'),
        zoom: t('networkZoom'),
        zooms: ZOOMS.filter((zoom) => zoom >= phpFloat(props.minZoom ?? 0.2) && zoom <= phpFloat(props.maxZoom ?? 2.5)),
        engine: {
            strengths,
            minZoom: phpFloat(props.minZoom ?? 0.2),
            maxZoom: phpFloat(props.maxZoom ?? 2.5),
            scrollZoom: props.scrollZoom ?? false,
            phrases: { contacts: t('networkContacts'), people: t('networkPeople') },
        } satisfies NetworkOptions as NetworkOptions,
    };
}

/** The glyph of the button that frames everyone, of 20 by 20. */
export const NETWORK_FIT_PATH = 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4';

/** What each event of the map carries. */
export interface NetworkEvents {
    /** A node was pressed. `group` is the group of a person. */
    select: { kind: 'member' | 'group' | 'person'; id: string; name: string; group?: string };
    /** One group is shown alone, then everyone again. */
    focus: { id: string; name: string };
    unfocus: Record<string, never>;
}
export type NetworkEventName = keyof NetworkEvents;

/** What an app can ask of a map: what a Blade page reads and calls on it. */
export interface NetworkMapHandle extends Readonly<NetworkState> {
    /** The map's root. */
    readonly element: HTMLDivElement | null;
    zoomIn(): void;
    zoomOut(): void;
    /** Another zoom, around the middle of the frame: 1 is life size. */
    zoomTo(zoom: number): void;
    /** Frame everyone shown. */
    fit(): void;
    /** One group alone, with its people and the members in touch with them. */
    focusOn(id: Id): void;
    /** Everyone again. */
    showAll(): void;
}

export interface NetworkHost {
    emit<Name extends NetworkEventName>(name: Name, detail: NetworkEvents[Name]): void;
    changed(state: NetworkState): void;
}

export const NETWORK_STATE: NetworkState = { zoom: 1, focused: null };

/** The adapter's init(), its methods and destroy(), for one viewport. */
export function createNetwork(viewport: HTMLElement, settings: { engine: NetworkOptions; data: NetworkData }, host: NetworkHost) {
    let { engine, data } = settings;
    const map = new NativeNetwork(viewport, engine, (event, detail) => {
        if (event === 'state') host.changed(detail as unknown as NetworkState);
        else host.emit(event, detail as never);
    });
    map.setData(data);

    return {
        get state() {
            return map.state;
        },
        zoomIn: () => map.zoomIn(),
        zoomOut: () => map.zoomOut(),
        zoomTo: (zoom: number) => map.zoomTo(zoom),
        fit: () => map.fit(),
        focusOn: (id: Id) => map.focusOn(String(id)),
        showAll: () => map.focusOn(null),
        /** The way back's own button, which goes as it is pressed. */
        leave: () => map.leave(),
        /** New props: what they change, when they change something. */
        configure(next: { engine: NetworkOptions; data: NetworkData }) {
            const [options, people] = [!sameData(engine, next.engine), !sameData(data, next.data)];
            ({ engine, data } = next);
            if (options) map.setOptions(engine);
            if (people) map.setData(data);
        },
        destroy: () => map.destroy(),
    };
}

/** One of the zoom's list was chosen: the list goes back to saying the zoom of the map. */
export function chooseZoom(list: HTMLSelectElement, engine: Pick<NetworkEngine, 'zoomTo'> | null): void {
    engine?.zoomTo(Number(list.value));
    list.value = '';
}

export type NetworkEngine = ReturnType<typeof createNetwork>;
