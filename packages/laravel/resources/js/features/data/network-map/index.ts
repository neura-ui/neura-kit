import { onAlpineInit } from '../../../runtime/alpine';
import { NativeNetwork, type NetworkData, type NetworkOptions, type NetworkState } from './NativeNetwork';

/**
 * `neura::network-map`: the Alpine side of the native network map. The viewport is left alone by
 * Livewire (`wire:ignore`); the people travel in the root's `data-network` attribute, which a
 * Livewire update rewrites and the map reads again.
 */

function readData(el: HTMLElement): NetworkData {
  try {
    const data = JSON.parse(el.dataset.network ?? '{}');

    return {
      members: Array.isArray(data.members) ? data.members : [],
      groups: Array.isArray(data.groups) ? data.groups : [],
      focused: data.focused ?? null,
    };
  } catch {
    return { members: [], groups: [], focused: null };
  }
}

if (typeof document !== 'undefined') {
  onAlpineInit(() => {
    window.Alpine.data('neuraNetworkMap', (config: NetworkOptions) => {
      let map: NativeNetwork | null = null;
      let observer: MutationObserver | null = null;

      return {
        zoom: 1,
        /** The group shown alone. */
        focused: null as NetworkState['focused'],

        init(): void {
          const root = (this as any).$el as HTMLElement;

          map = new NativeNetwork((this as any).$refs.viewport as HTMLElement, config, (event, detail) => {
            if (event === 'state') {
              this.zoom = Number(detail.zoom);
              this.focused = detail.focused as NetworkState['focused'];
            } else {
              (this as any).$dispatch(`network-${event}`, detail);
            }
          });
          map.setData(readData(root));

          observer = new MutationObserver(() => map?.setData(readData(root)));
          observer.observe(root, { attributes: true, attributeFilter: ['data-network'] });
        },

        destroy(): void {
          observer?.disconnect();
          map?.destroy();
          map = null;
        },

        zoomIn(): void {
          map?.zoomIn();
        },

        zoomOut(): void {
          map?.zoomOut();
        },

        zoomTo(zoom: number): void {
          map?.zoomTo(zoom);
        },

        fit(): void {
          map?.fit();
        },

        focusOn(id: string | null): void {
          map?.focusOn(id);
        },

        showAll(): void {
          map?.focusOn(null);
        },

        leave(): void {
          map?.leave();
        },
      };
    });
  });
}
