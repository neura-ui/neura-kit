/**
 * For the text a script draws or measures itself, on a canvas: CSS reaches the rest. The React
 * and Vue packages run the same code.
 */

/** Sent on `window` once the fonts of the page change. */
export const FONTS_CHANGED = 'neura:fonts';

export function fontsChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(FONTS_CHANGED));
}

/** `scale` as a number, for the sizes a canvas takes in pixels. */
export function textScale(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nk-text-scale')) || 1;
}

/** A weight of the design (400 to 700, or between two) as the page's fonts have it. */
export function textWeight(weight: number): number {
  const step = Math.floor(weight / 100) * 100;
  const name = ({ 400: 'normal', 500: 'medium', 600: 'semibold', 700: 'bold' } as Record<number, string>)[step];
  const set = name ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--font-weight-${name}`)) : 0;

  return (set || step) + (weight - step);
}

/** Calls back when the page's fonts change, or when one of their files is there. */
export function onFonts(run: () => void): () => void {
  window.addEventListener(FONTS_CHANGED, run);
  document.fonts?.addEventListener?.('loadingdone', run);

  return () => {
    window.removeEventListener(FONTS_CHANGED, run);
    document.fonts?.removeEventListener?.('loadingdone', run);
  };
}
