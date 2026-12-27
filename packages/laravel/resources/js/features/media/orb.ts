import { onAlpineInit } from '../../runtime/alpine';
import { MODES } from './orb-modes';
/**
 * NeuraKit Orb — an animated "thinking" orb.
 *
 * Six per-state geometries rendered as monochrome dots on a <canvas>:
 *   orbits · globe · rubik · wave · ribbon · morph
 * The dot colour follows the element's CSS `color` (currentColor) and is
 * re-read every frame, so it stays theme-aware in light and dark mode.
 * Registered as an Alpine component: `x-data="neuraOrb({...})"`.
 * The geometries are in orb-modes.ts, shared with the React and Vue packages.
 *
 * Concept & per-state design after the MIT-licensed `thinking-orbs`
 * (github.com/Jakubantalik/thinking-orbs) by Jakub Antalik; this rendering
 * is an original implementation.
 */

if (typeof document !== 'undefined') {
  const boot = ((window as unknown as Record<string, { booted: boolean }>).__NK_ORB_BOOT__ ??= { booted: false });
  if (!boot.booted) {
    boot.booted = true;
    onAlpineInit(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const Alpine = (window as any).Alpine;

      Alpine.data('neuraOrb', (config: { mode?: string; speed?: number }) => {
        // Not on the component: Alpine's proxy cannot call it.
        let watcher: MutationObserver | null = null;

        return {
          raf: 0,
          booted: false,

          init(this: { $el: HTMLElement; raf: number; booted: boolean }) {
            if (this.booted) return;
            this.booted = true;
            const el = this.$el;
            const canvas = (el instanceof HTMLCanvasElement ? el : el.querySelector('canvas')) as HTMLCanvasElement | null;
            if (!canvas) return;

            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const L = 80;
            canvas.width = L * dpr;
            canvas.height = L * dpr;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.scale(dpr, dpr);

            const mode = MODES[config.mode || 'globe'] || MODES.globe;
            const speed = config.speed || 1;
            const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
            const start = performance.now();

            // Re-read every frame so dots follow theme / text-* color changes (light ↔ dark).
            const readInk = (): string =>
              getComputedStyle(canvas).color
              || getComputedStyle(document.documentElement).color
              || '#737373';

            let painted = '';
            const paint = (t: number): void => {
              ctx.clearRect(0, 0, L, L);
              painted = readInk();
              mode(ctx, L, t, painted);
            };

            const frame = (now: number): void => {
              // rAF reports the timestamp of the frame's start, which can predate the
              // performance.now() captured above when init() runs mid-frame — clamping
              // keeps the first tick from going negative.
              paint(Math.max(0, ((now - start) / 1000) * speed));
              this.raf = requestAnimationFrame(frame);
            };

            // Paint synchronously so the preloader isn't blank until the first rAF.
            if (!reduce) {
              paint(0);
              this.raf = requestAnimationFrame(frame);
              return;
            }

            // Motion reduced: one still frame, painted again when the page's theme or the orb's own
            // classes change its ink. Read two frames on: the kit's CSS gives every change 0.01 ms
            // of transition then, and the first look at it still reads the old ink.
            paint(0.6);
            const check = (): void => {
              this.raf ||= requestAnimationFrame(() => {
                this.raf = requestAnimationFrame(() => {
                  this.raf = 0;
                  if (readInk() !== painted) paint(0.6);
                });
              });
            };
            watcher = new MutationObserver(check);
            watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
            watcher.observe(canvas, { attributes: true, attributeFilter: ['class', 'style'] });
            check();
          },

          destroy(this: { raf: number }) {
            watcher?.disconnect();
            if (this.raf) cancelAnimationFrame(this.raf);
          },
        };
      });
    });
  }
}

export {};
