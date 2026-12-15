# npm packages

Neura Kit ships two ways:

- **Composer** (`neura-ui/neura-kit`): Blade components, Livewire integration and the
  raw TypeScript in `resources/js`, compiled by the app's own Vite through the kit's plugin.
- **npm** (`packages/*`): built packages for stacks that do not render Blade
  (React, Vue, plain HTML).

## Layout

| Package | Status | Contents |
|---|---|---|
| `@neura-kit/core` | Phase 0 | Framework-agnostic logic re-exported from `resources/js` |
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
