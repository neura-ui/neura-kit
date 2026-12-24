import { style as looks, styles as sources } from '../generated/map';
import { componentDefault, type NeuraKitStyleConfig } from './config';
import { lookup } from './php';

/**
 * The PackResolver helpers `<neura::map>` calls: its looks, and the open data it draws.
 * An app changes them in its config as a Laravel app does in config/neura-kit.php (`map`).
 */

/** One look of the map, as packages/laravel/src/Packs/Map/Style.php writes it. */
export interface MapLook {
    water?: string;
    /** A colour, or `dots` for a dot pattern. */
    land?: string;
    dot?: string | null;
    border?: string;
    graticule?: string | null;
    label?: string;
    ink?: string | null;
    halo?: string;
    theme?: 'light' | 'dark' | 'auto';
}

/** A resolution of a dataset: its URL, or its URL and the zoom it is drawn from. */
export type MapLevel = string | { readonly url: string; readonly from?: number };

/** The `map` entry of config/neura-kit.php. */
export interface MapConfig {
    /** Resolutions by dataset name, coarsest first: `{ countries: '/geo/countries.json' }`. */
    datasets?: Record<string, MapLevel | readonly MapLevel[]>;
    /** The zoom a dataset's second resolution is drawn from: 4. */
    detail_zoom?: number;
    credit?: { text: string; url: string | null };
    /** Looks of the app's own; one named as a look of the kit's takes its place. */
    styles?: Record<string, MapLook>;
}

/** PackResolver::mapStyles(), the app's looks after the kit's. */
export function mapStyles(config: NeuraKitStyleConfig = {}): Record<string, MapLook> {
    return { ...(looks as Record<string, MapLook>), ...config.map?.styles };
}

/** PackResolver::mapStyleName(): an unknown look falls back to the configured one. */
export function mapStyleName(style: string | null | undefined, config: NeuraKitStyleConfig = {}): string {
    const styles = mapStyles(config);
    if (style !== null && style !== undefined && lookup(styles, style)) return style;
    const chosen = String(componentDefault('map', 'style', config) || 'standard');

    return lookup(styles, chosen) ? chosen : Object.keys(styles)[0];
}

/** PackResolver::mapDataset(): a dataset's resolutions with the zoom of each; a URL is one of its own. */
export function mapDataset(dataset: string, config: NeuraKitStyleConfig = {}): Array<{ url: string; from: number }> {
    const detail = Number(config.map?.detail_zoom ?? sources.detail_zoom);
    const datasets: Record<string, MapLevel | readonly MapLevel[]> = { ...sources.datasets, ...config.map?.datasets };
    const levels = ([] as MapLevel[]).concat(lookup(datasets, dataset) ?? dataset);

    return levels.map((level, index) => ({
        url: typeof level === 'string' ? level : level.url,
        from: (typeof level === 'string' ? undefined : level.from) ?? (index === 0 ? 0 : detail + (index - 1) * 2),
    }));
}

/** PackResolver::mapSetting('credit'), with the subdivisions' own when they come from elsewhere. */
export function mapCredit(boundaries: boolean, config: NeuraKitStyleConfig = {}): { text: string; url: string | null } {
    const credit = config.map?.credit ?? sources.credit;

    return boundaries ? { ...credit, text: `${credit.text} · ${sources.divisions.credit.text}` } : { ...credit };
}

/** DivisionStore::LEVELS: the subdivisions a country can be cut into. */
export type MapDivisionLevel = (typeof sources.divisions.levels)[number];
export const mapDivisionLevels: readonly MapDivisionLevel[] = sources.divisions.levels;
