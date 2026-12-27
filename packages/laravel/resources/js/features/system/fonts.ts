/**
 * The fonts of the page at run time: `NeuraKit.fonts`.
 *
 *     NeuraKit.fonts.use('geist')
 *     NeuraKit.fonts.set({ heading: 'newsreader', scale: 0.95 })
 *     NeuraKit.fonts.reset()
 *
 * It lays a style sheet over the theme, so every component follows at once.
 */
import { FONT_PRESETS } from '../../core/font-presets';
import { fontsChanged } from '../../shared/fonts';
import { mergeTypography, typographyCSS, typographyLink, type FontPresetName, type NeuraKitTypography } from '../../core/typography';

export interface FontsAPI {
  /** The names `use()` takes. */
  readonly presets: FontPresetName[];
  readonly settings: NeuraKitTypography;
  use(preset: FontPresetName): FontsAPI;
  /** Lays settings over those in place; an undefined one is taken back out. */
  set(settings: NeuraKitTypography): FontsAPI;
  /** Back to the fonts of the theme. */
  reset(): FontsAPI;
}

function tag(name: 'link' | 'style'): HTMLElement {
  const found = document.head.querySelector<HTMLElement>(`${name}[data-neura-fonts="page"]`);
  if (found) return found;

  const made = document.createElement(name);
  made.setAttribute('data-neura-fonts', 'page');
  document.head.appendChild(made);

  return made;
}

/** What `@neuraFonts` and the theme set is under this: the last sheet of the page wins. */
function write(settings: NeuraKitTypography): void {
  const css = typographyCSS(settings);
  const href = typographyLink(settings);

  if (typeof document === 'undefined') return;

  document.head.querySelectorAll('[data-neura-fonts="page"]').forEach((element) => {
    if (element.localName === 'link' ? element.getAttribute('href') !== href : !css) element.remove();
  });
  if (href) {
    const link = tag('link');
    link.setAttribute('rel', 'stylesheet');
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  }
  if (css) tag('style').textContent = css;

  fontsChanged();
}

export function createFonts(): FontsAPI {
  let settings: NeuraKitTypography = {};

  const fonts: FontsAPI = {
    presets: Object.keys(FONT_PRESETS) as FontPresetName[],
    get settings() {
      return settings;
    },
    use: (preset) => fonts.set({ preset }),
    set(next) {
      const merged = mergeTypography(settings, next);
      write(merged);
      settings = merged;

      return fonts;
    },
    reset() {
      settings = {};
      write(settings);

      return fonts;
    },
  };

  return fonts;
}
