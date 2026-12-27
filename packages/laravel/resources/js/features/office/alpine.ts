/** A component drawn by its script, given to Alpine: its value goes to and from the page, Livewire and forms. */

import { onAlpineInit } from '../../runtime/alpine';
import { type Held, steady } from './held';

interface Component {
  state: unknown;
  flush(): void;
  $root: HTMLElement;
  $watch(name: string, run: (value: unknown) => void): void;
  $dispatch(name: string, detail: unknown): void;
}
export interface Told {
  change(value: unknown): void;
  event(name: string, detail: unknown): void;
}

/** `<div x-data="name({ state, ...options })">`, its changes told by `event`. */
export function register<Options>(name: string, event: string, make: (root: HTMLElement, value: unknown, options: Options, told: Told) => Held): void {
  if (typeof document === 'undefined') return;
  onAlpineInit(() => {
    window.Alpine.data(name, ({ state, ...options }: { state: unknown } & Options) => {
      let held: Held | null = null;
      // What was given last, so that our own change, coming back, is not one.
      let shared = '';

      return {
        state,

        init(this: Component) {
          const field = this.$root.querySelector<HTMLInputElement>('input[data-value]');
          // A page brought back by Livewire still has what was drawn before it was left.
          for (const child of [...this.$root.children]) if (child !== field) child.remove();
          const keep = (value: unknown) => {
            shared = steady(value);
            if (field) field.value = JSON.stringify(value ?? null);
          };
          keep(this.state);
          held = make(this.$root, this.state, options as Options, {
            change: (value) => {
              keep(value);
              this.state = value;
              this.$dispatch(event, { value });
            },
            event: (one, detail) => this.$dispatch(one, detail),
          });
          this.$watch('state', (value) => {
            if (steady(value) === shared) return;
            keep(value);
            held?.load(value);
          });
          // Sent with a form, the last keystrokes are in it.
          field?.form?.addEventListener('submit', () => this.flush(), { capture: true });
        },
        destroy() {
          held?.destroy();
          held = null;
        },

        /** What the script drew, for what the app wants to do with it. */
        held: () => held,
        value: () => held?.save() ?? null,
        flush() {
          held?.flush();
        },
      };
    });
  });
}
