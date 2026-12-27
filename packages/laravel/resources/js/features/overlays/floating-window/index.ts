import { onAlpineInit } from '../../../runtime/alpine';
import { NativeWindow, type WindowOptions } from './NativeWindow';

/**
 * `neura::floating-window` and the windows of `neura::floating-window-manager`: the Alpine side of
 * the window (NativeWindow.ts). The element shows and hides through Alpine's transitions; its
 * place, its order and its focus are the engine's.
 */

interface WindowSettings extends WindowOptions {
  name?: string | null;
  open?: boolean;
  /** The id Livewire's manager gave it. */
  id?: string;
  /** Opened by the manager: it goes from the server once closed. */
  managed?: boolean;
  /** Closed, its component stays, and comes back as it was. */
  kept?: boolean;
}

/** Past the leave transition (floating-window.css). */
const LEAVE_MS = 200;

if (typeof document !== 'undefined') {
  onAlpineInit(() => {
    window.Alpine.data('floatingWindow', (settings: WindowSettings) => {
      let engine: NativeWindow | null = null;
      let leaving: ReturnType<typeof setTimeout> | null = null;
      let host: HTMLElement | null = null;
      const onOpen = () => component.show?.();
      const onClose = () => component.hide?.();
      /** The reactive one, once Alpine has made it. */
      let component: any = {};

      return {
        id: settings.id ?? null,
        open: Boolean(settings.open),

        init(): void {
          component = this;
          const { $el, $watch } = this as any;
          // Written on the page, it is asked for by its name (manager.ts).
          if (!settings.managed) {
            host = $el as HTMLElement;
            host.addEventListener('floating-window-open', onOpen);
            host.addEventListener('floating-window-close', onClose);
          }
          $watch('open', (open: boolean) => (open ? this.enter() : this.leave()));
        },

        destroy(): void {
          host?.removeEventListener('floating-window-open', onOpen);
          host?.removeEventListener('floating-window-close', onClose);
          if (leaving) clearTimeout(leaving);
          engine?.destroy();
          engine = null;
        },

        /** The window's own element. */
        attach(el: HTMLElement): void {
          engine = new NativeWindow(el, settings, (event) => {
            if (event === 'close') this.hide();
          });
          // One that is there when the page comes leaves the focus where it is.
          if (this.open) engine.open({ focus: false });
          else if (settings.managed) (this as any).$nextTick(() => this.show());
        },

        /** `next`: what the manager opens it again with, for one that was closed. */
        show(next?: WindowSettings | null): void {
          if (this.open) {
            engine?.raise();
            engine?.takeFocus();
          } else if (next) {
            engine?.setOptions(Object.assign(settings, next));
          }
          this.open = true;
        },

        hide(): void {
          this.open = false;
        },

        toggle(): void {
          this.open = !this.open;
        },

        enter(): void {
          if (leaving) clearTimeout(leaving);
          leaving = null;
          // Placed before it shows; the focus once it does.
          engine?.open({ focus: false });
          (this as any).$nextTick(() => requestAnimationFrame(() => engine?.takeFocus()));
          this.tell('opened');
        },

        leave(): void {
          engine?.close();
          this.tell('closed');
          if (!settings.managed || settings.kept) return;
          leaving = setTimeout(() => {
            leaving = null;
            (this as any).$wire?.closeFloatingWindow(settings.id);
          }, LEAVE_MS);
        },

        tell(what: 'opened' | 'closed'): void {
          (this as any).$dispatch(`floating-window-${what}`, { id: settings.id ?? null, name: settings.name ?? null });
        },
      };
    });
  });
}

export { NativeWindow };
