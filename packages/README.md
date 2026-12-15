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

React, Vue, HTML and token packages are added in their own phases.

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

## Commands

Run from the repository root:

```bash
npm install
npm test                 # existing node:test suite in tests/js
npm run build            # build every package
npm run test:packages    # test every package against its build
npm run typecheck:packages
```
