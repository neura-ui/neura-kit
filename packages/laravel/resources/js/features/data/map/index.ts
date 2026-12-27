import { onAlpineInit } from '../../../runtime/alpine';
import { NativeMap, type Levels, type MapDetail, type MapDivisions, type MapMarker, type MapStyle } from './NativeMap';
import { territoriesOf, type Territory } from './territories';

/**
 * `neura::map`: the Alpine side of the native map. The viewport is left alone by Livewire
 * (`wire:ignore`); the markers and values travel in the root's `data-map` attribute, which a
 * Livewire update rewrites and the map reads again.
 */

interface MapConfig {
  center: [number, number];
  zoom: number;
  minZoom: number;
  maxZoom: number;
  zoomLimit?: boolean;
  style: string;
  styles: Record<string, MapStyle>;
  land: Levels | null;
  lakes: Levels | null;
  overlay: Levels | null;
  divisions: MapDivisions | null;
  country: string | null;
  cities: Levels | null;
  zones: boolean;
  graticule: boolean;
  labels: boolean;
  fit: boolean;
  scrollZoom: boolean;
  valueKeys: string[];
  nameKeys: string[];
  locale: string;
  noData: string;
  credit: { text: string; url: string | null } | null;
  /** Whether the country's far parts start beside it, and which they are: those the kit knows, without a list. */
  territories?: { near: boolean; list: Territory[] | null } | null;
}

interface MapData {
  markers: MapMarker[];
  values: Record<string, number>;
  cityValues: Record<string, number>;
  colors: Record<string, string>;
  details: Record<string, MapDetail>;
  selected: string[];
}

/** What NativeMap keeps to itself, and this side needs of it. */
interface MapInternals {
  click(target: EventTarget | null, at: { x: number; y: number }): void;
  render(): void;
  setShapes(): void;
  setCities(): void;
}

const present = (value: unknown): boolean => value !== null && value !== undefined && value !== '';

/** The root's data. A null is nothing: no value, no colour, no detail, and no marker without its place. */
function readData(el: HTMLElement): MapData {
  try {
    const data = JSON.parse(el.dataset.map ?? '{}');

    const record = <T>(value: unknown): Record<string, T> =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? (Object.fromEntries(Object.entries(value).filter(([, entry]) => present(entry))) as Record<string, T>)
        : {};

    return {
      markers: Array.isArray(data.markers)
        ? data.markers.filter((marker: MapMarker | null) => marker && present(marker.lat) && present(marker.lng))
        : [],
      values: record<number>(data.values),
      cityValues: record<number>(data.cityValues),
      colors: record<string>(data.colors),
      details: record<MapDetail>(data.details),
      selected: Array.isArray(data.selected) ? data.selected.map(String) : [],
    };
  } catch {
    return { markers: [], values: {}, cityValues: {}, colors: {}, details: {}, selected: [] };
  }
}

if (typeof document !== 'undefined') {
  onAlpineInit(() => {
    window.Alpine.data('neuraMap', (config: MapConfig) => {
      let map: NativeMap | null = null;
      let observer: MutationObserver | null = null;
      let offPress: (() => void) | null = null;
      let gone = false;
      let busy = false;
      const territories = config.territories
        ? { near: config.territories.near, list: config.territories.list ?? territoriesOf(config.country) }
        : null;

      return {
        style: config.style,
        loading: false,
        failed: false,
        /** The division opened by a click, while its own divisions are shown. */
        drilled: null as { key: string; name: string | null } | null,
        /** The country has far territories to bring near, and they are. */
        distant: Boolean(territories && territories.list.length > 0),
        near: Boolean(territories && territories.near && territories.list.length > 0),

        init(): void {
          const root = (this as any).$el as HTMLElement;
          const viewport = (this as any).$refs.viewport as HTMLElement;
          let data = readData(root);

          map = new NativeMap(
            viewport,
            {
              center: { lat: Number(config.center[0]), lng: Number(config.center[1]) },
              zoom: Number(config.zoom),
              minZoom: Number(config.minZoom),
              maxZoom: Number(config.maxZoom),
              zoomLimit: Boolean(config.zoomLimit),
              style: config.styles[this.style],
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
              territories,
            },
            (event, detail) => {
              // Taken away while its data was on its way: not heard.
              if (gone) {
                return;
              }

              if (event === 'busy') {
                busy = Boolean(detail.busy);

                // x-show shows a moment after it is told to, and hides at once: data already in memory
                // would hide the mark first, then leave it shown.
                if (busy) {
                  this.loading = true;
                } else {
                  setTimeout(() => {
                    (this as any).loading = busy;
                  });
                }
              } else if (event === 'error') {
                this.failed = true;
              } else if (event === 'drill') {
                this.drilled = { key: String(detail.key), name: (detail.name as string | null) ?? null };
              } else if (event === 'undrill') {
                this.drilled = null;
              } else if (event === 'territories') {
                this.near = Boolean(detail.near);
              }

              (this as any).$dispatch(`map-${event}`, detail);
            },
          );

          map.setValues(data.values);
          map.setCityValues(data.cityValues);
          map.setColors(data.colors);
          map.setDetails(data.details);
          map.setSelected(data.selected);
          map.setMarkers(data.markers);

          // A focused country is framed, with the islands close to it, once its shape has loaded.
          if (config.fit || config.country) {
            map.fit();
          }

          // Only what changed is handed over: new values leave the open popup and the markers
          // (one may hold the focus) as they are.
          observer = new MutationObserver(() => {
            const before = data;
            const next = (data = readData(root));
            const changed = (kind: keyof MapData) => JSON.stringify(next[kind]) !== JSON.stringify(before[kind]);

            if (changed('values')) map?.setValues(next.values);
            if (changed('cityValues')) map?.setCityValues(next.cityValues);
            if (changed('colors')) map?.setColors(next.colors);
            if (changed('details')) map?.setDetails(next.details);
            if (changed('selected')) map?.setSelected(next.selected);
            if (changed('markers')) map?.setMarkers(next.markers);
          });
          observer.observe(root, { attributes: true, attributeFilter: ['data-map'] });

          // Enter or Space on a marker or a city: a click no pointer went before (its detail is
          // 0), which the map, listening to pointers, does not hear.
          const press = (event: MouseEvent) => {
            const button = event.detail === 0 ? (event.target as Element | null)?.closest?.('.nk-map-marker, .nk-map-city') : null;

            if (!button || !map) {
              return;
            }

            const box = button.getBoundingClientRect();
            const frame = viewport.getBoundingClientRect();
            (map as unknown as MapInternals).click(button, { x: box.left + box.width / 2 - frame.left, y: box.top + box.height / 2 - frame.top });
          };
          viewport.addEventListener('click', press);
          offPress = () => viewport.removeEventListener('click', press);
        },

        destroy(): void {
          gone = true;
          observer?.disconnect();
          offPress?.();

          if (map) {
            map.destroy();

            // What it had asked the network for may still come in: nothing more is drawn.
            const late = map as unknown as MapInternals;
            late.render = late.setShapes = late.setCities = () => {};
          }

          map = null;
        },

        zoomIn(): void {
          map?.zoomIn();
        },

        zoomOut(): void {
          map?.zoomOut();
        },

        fit(): void {
          map?.fit();
        },

        back(): void {
          map?.back();
        },

        /** The far territories beside the country, or at their own place. */
        toggleTerritories(near?: boolean): void {
          map?.setTerritories(near ?? !this.near);
        },

        useStyle(name: string): void {
          if (!config.styles[name] || name === this.style) {
            return;
          }

          this.style = name;
          map?.setStyle(config.styles[name]);
          (this as any).$dispatch('map-style', { style: name });
        },
      };
    });
  });
}
