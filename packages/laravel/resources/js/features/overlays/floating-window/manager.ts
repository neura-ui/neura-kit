/**
 * `window.NeuraKitFloatingWindow`: opens and closes the floating windows from anywhere, those
 * written on the page by their `name`, and Livewire components through
 * `<neura::floating-window-manager>` (packages/laravel/src/Components/Atoms/FloatingWindowManager.php).
 *
 * On every page, so it stays small: the window itself comes with the first one (index.ts).
 */
export {};

type Plain = Record<string, unknown>;

interface FloatingWindowApi {
  /** A window's `name`, or the class or the name of a Livewire component, with its arguments. */
  open(what: string, args?: Plain, attributes?: Plain): void;
  /** The window of that name, or of the id Livewire gave it; the one in front without either. */
  close(what?: string): void;
  closeAll(): void;
}

declare global {
  interface Window {
    NeuraKitFloatingWindow?: FloatingWindowApi;
  }
}

if (typeof window !== 'undefined' && !window.NeuraKitFloatingWindow) {
  const named = (name: string) => document.querySelector<HTMLElement>(`[data-window-name="${CSS.escape(name)}"]`);
  const tell = (el: Element | null | undefined, type: 'open' | 'close') => el?.dispatchEvent(new CustomEvent(`floating-window-${type}`));
  const opened = () => [...document.querySelectorAll('.nk-window')];

  window.NeuraKitFloatingWindow = {
    open(what, args = {}, attributes = {}) {
      const written = named(what);
      if (written) {
        tell(written, 'open');

        return;
      }
      const manager = document.querySelector('[data-floating-window-manager]')?.closest('[wire\\:id]');
      const component = manager && (window as any).Livewire?.find?.(manager.getAttribute('wire:id'));
      if (component) component.call('openFloatingWindow', what, args, attributes);
      else console.warn(`[neura-kit] No floating window is named "${what}" on this page, and a Livewire component needs @neuraKit on it.`);
    },

    close(what) {
      tell(what === undefined ? document.querySelector('.nk-window[data-front]') : (named(what) ?? document.querySelector(`[data-window-id="${CSS.escape(what)}"]`)), 'close');
    },

    closeAll() {
      for (const el of opened()) tell(el, 'close');
    },
  };
}
