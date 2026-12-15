# npm packages

Neura Kit ships two ways:

- **Composer** (`neura-ui/neura-kit`): Blade components, Livewire integration and the
  raw TypeScript in `resources/js`, compiled by the app's own Vite through the kit's plugin.
- **npm** (`packages/*`): built packages for stacks that do not render Blade
  (React, Vue, plain HTML).

## Layout

| Package | Status | Contents |
|---|---|---|
| `@neura-kit/core` | Phase 2 | Framework-agnostic logic re-exported from `resources/js`: models, and the slider and toast controllers |
| `@neura-kit/tokens` | Phase 1 | Class lists and defaults generated from `src/Packs` and `config/neura-kit.php`, plus class resolvers (button so far) |

React, Vue and HTML packages are added in their own phases. The packages run in a
JavaScript app without Laravel or PHP, since generated files are committed. They do not
style anything on their own yet: classes such as `bg-primary-900` or `duration-fast` come
from the kit's theme CSS, which only ships through Composer and the kit's Vite plugin for now.

## Rules

1. **`resources/js` is the source of truth.** Packages import it by relative path
   (`../../../resources/js/...`) and bundle it. Composer users never run `npm install`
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
php scripts/export-tokens.php          # regenerate packages/tokens/src/generated
php scripts/export-tokens.php --check  # fail if it is out of date
```

## Using `@neura-kit/tokens` without Laravel

```js
import { buttonClasses, buttonDefaults } from '@neura-kit/tokens';

const defaults = buttonDefaults({ style: { rounded: 'xl' }, components: { button: { variant: 'soft' } } });
const { class: className } = buttonClasses({ variant: 'danger-outline', icon: 'check' }, defaults);
```

Tailwind only generates classes it finds, so add the package to the app's CSS:

```css
@source "../node_modules/@neura-kit/tokens/dist";
```

Until the theme CSS is published on npm, those classes resolve but the theme colours,
radii and motion utilities they rely on are missing outside a Laravel app.
