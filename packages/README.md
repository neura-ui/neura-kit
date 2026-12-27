# npm packages

Neura Kit ships two ways:

- **Composer** (`neura-ui/neura-kit`): Blade components, Livewire integration and the
  raw TypeScript in `resources/js`, compiled by the app's own Vite through the kit's plugin.
- **npm** (`packages/*`): built packages for stacks that do not render Blade
  (React, Vue, plain HTML).

## Layout

| Package | Status | Contents |
|---|---|---|
| `@neura-kit/core` | Phases 2–3 | Framework-agnostic logic re-exported from `resources/js`: models, the slider and toast controllers, a translator, and the strings per locale (`@neura-kit/core/lang/en`, `/fr`) |
| `@neura-kit/tokens` | Phase 1 | Class lists and defaults generated from `src/Packs` and `config/neura-kit.php`, plus class resolvers (button so far) |
| `@neura-kit/theme` | Phase 3 | The theme CSS: Tailwind 4 source, a compiled sheet, and a Vite plugin for colours, radii, font and surfaces |

React, Vue and HTML packages are added in their own phases. The packages run in a
JavaScript app without Laravel or PHP: generated files are committed, and the CSS and
strings are bundled from `resources/` when a package is built.

## Rules

1. **`resources/` is the source of truth.** Packages import `resources/js` and
   `resources/lang` by relative path and bundle them; `@neura-kit/theme` copies
   `resources/css` into its `dist` at build time. Composer users never run `npm install`
   inside the kit, so `resources/js` must never import `@neura-kit/*`.
2. **Do not move `resources/js`, `resources/views` or `src`.** Apps reach them by path
   from `vite.config.js` and `@source` in their CSS.
3. **Only DOM-free code goes into `@neura-kit/core`.** No `window`, `document`, Alpine,
   `$wire` or Livewire. Anything that touches the page belongs in an adapter.
4. **Packages stay `private` until release.** The `@neura-kit` npm scope is not yet
   reserved.
5. **Styles live in PHP and are generated into `@neura-kit/tokens`.** Edit `src/Packs`,
   `config/neura-kit.php` or `src/Support/Styles`, then run `php scripts/export-tokens.php`.
   `tests/Unit/TokensExportTest.php` fails when the generated files fall behind. Class
   literals stay in PHP so the Laravel app's Tailwind build, which scans `src/`, keeps them.
6. **A resolver has a PHP twin and a shared fixture.** `src/Support/Styles/ButtonStyles.php`
   and `packages/tokens/src/resolvers/button.ts` are both tested against
   `tests/fixtures/button-styles.json`, captured from the Blade view. Changing a class on
   purpose: update both, then rewrite the fixture with
   `NEURA_KIT_UPDATE_FIXTURES=1 vendor/bin/phpunit --filter ButtonStylesParityTest`.

7. **A controller sits next to its Alpine adapter and keeps the view's contract.** The
   controller (`slider/controller.ts`, `system/toast-stack.ts`) holds the behaviour as pure
   functions or a small store; the Alpine file keeps the reactive state, the DOM and the
   Alpine glue, under the member names the Blade view binds. A real-Alpine test
   (`tests/js/<feature>/alpine.test.ts`, on happy-dom) pins what the page shows, so a
   refactor that loses reactivity fails it. Core's tsconfig has no DOM library: a stray
   `window` or `HTMLElement` in a controller fails `npm run typecheck:packages`.

## Headless status

Where each Alpine factory stands on the way to React and Vue (phase 2 survey):

| Tier | Factories | What is left |
|---|---|---|
| Done | slider, toast | Controller in `@neura-kit/core`; Alpine adapter over it |
| Model only | recurrence, natural-date, breadcrumbs | Pure model already in core; the adapter is thin |
| Model, big adapter | time-grid | Pure model in core, but its 537-line adapter still holds selection and drag logic: needs a controller |
| A: logic first | rating, number-field, date-reel, time-dial, mention-input, rule-builder, tree, json-viewer, todo-list, thinking-state, web-search, activity-rings | State, parsing and stepping extract cleanly; any `$wire` sync stays in the adapter |
| B: mostly page | button-group, split-button, expanding-button-group, confirm-morph, action-button, hover (tooltip, hover card), context-menu, signature-pad, orb, pullcord, chart, map, editor menubar | Little logic beyond geometry and animation; extract only the maths, the rest is per-framework |
| C: Livewire or global | modal, sideover, spotlight, translations | Built around `Livewire.find`, `$wire` or `window.t`; need a client API first (phases 4 and 5) |
| D: large | editor (native), flow | Their own effort |

## Commands

Run from the repository root:

```bash
npm install
npm test                 # existing node:test suite in tests/js
npm run build            # build every package
npm run test:packages    # test every package against its build
npm run typecheck:packages
npm pack -w packages/core -w packages/tokens -w packages/theme   # tarballs, to try the packages as an app installs them
php scripts/export-tokens.php          # regenerate packages/tokens/src/generated
php scripts/export-tokens.php --check  # fail if it is out of date
```

## Using `@neura-kit/tokens` without Laravel

```js
import { buttonClasses, buttonDefaults } from '@neura-kit/tokens';

const defaults = buttonDefaults({ style: { rounded: 'xl' }, components: { button: { variant: 'soft' } } });
const { class: className } = buttonClasses({ variant: 'danger-outline', icon: 'check' }, defaults);
```

`@neura-kit/theme` brings the CSS those classes need (next section).

## Theme CSS without Laravel (`@neura-kit/theme`)

Until the packages are on npm, install the three tarballs from `npm pack` together:
`@neura-kit/theme` depends on `@neura-kit/tokens`, and a lone tarball would look for it on
the registry. Tested with Vite 7 and Tailwind 4.1 and 4.3, `vite build` and the dev server.

**With Tailwind 4**, import the theme after Tailwind. It brings the stock theme, the kit
CSS, the dark variant and an `@source` on `@neura-kit/tokens`, so the token classes are generated:

```css
@import "tailwindcss";
@import "@neura-kit/theme";
```

**To change colours, radii, the font or the surfaces**, add the Vite plugin. It replaces that
import with a theme generated by the same code as the Laravel plugin, from its options and
from `neura-kit.config.js` (or `.mjs`, `.json`) in the Vite root:

```js
// vite.config.js
import tailwindcss from '@tailwindcss/vite';
import { neuraKitTheme } from '@neura-kit/theme/vite';

export default { plugins: [neuraKitTheme({ colors: { primary: 'violet' } }), tailwindcss()] };
```

One `neura-kit.config.js` can hold both sides: `colors`, `radius`, `font` and `appearance`
for the theme (read by either Vite plugin), and `style` and `components` for
`buttonDefaults()` and the other token resolvers, which read only what is passed to them:

```js
// neura-kit.config.js
export default {
    colors: { primary: 'violet' },
    appearance: { style: 'tint' },
    style: { rounded: 'xl' },              // pass to buttonDefaults(config) yourself
    components: { button: { variant: 'soft' } },
};
```

In a Laravel app, `config/neura-kit.php` still sets the component defaults; it does not reach
`@neura-kit/tokens`.

**Without a Tailwind build** (a plain page, a CMS), link the compiled sheet:
`@neura-kit/theme/neura-kit.css`. It holds Tailwind's base and utilities, the stock theme,
the kit CSS, and every class the Blade views, the token packs and the PHP side use, as a
Laravel app scans them: about 630 kB, 88 kB gzipped. It cannot follow a config; the
Tailwind route is smaller and themeable.

The stock font is Instrument Sans. The theme names it but does not load it: add it to the
page, or set `font.sans`.

## Strings without Laravel (`@neura-kit/core/lang/*`)

```js
import { i18n } from '@neura-kit/core';
import fr from '@neura-kit/core/lang/fr';
import en from '@neura-kit/core/lang/en';

const { t } = i18n.createTranslator({ locale: 'fr', messages: fr, fallback: en });
t('closeNotification', { type: 'info' }); // "Fermer la notification info"
```

`{name}` placeholders follow `neura_trans()` and `window.t`. The Alpine runtime is not on
npm yet. Loaded by path, its `translations.ts` fetches `/neura-kit/lang/<locale>.json`, a
Laravel route, as soon as it is imported. Without Laravel that request gets a 404 and
`window.t` returns keys until `window.NeuraKitTranslations.init(fr, 'fr')` is called.
