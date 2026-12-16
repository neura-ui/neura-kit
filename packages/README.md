# npm packages

Neura Kit ships two ways:

- **Composer** (`neura-ui/neura-kit`): Blade components, Livewire integration and the
  raw TypeScript in `resources/js`, compiled by the app's own Vite through the kit's plugin.
- **npm** (`packages/*`): built packages for stacks that do not render Blade: React and
  Vue components, the theme's compiled CSS, and a script for plain HTML pages.

## Layout

| Package | Status | Contents |
|---|---|---|
| `@neura-kit/core` | Phases 2–3 | Framework-agnostic logic re-exported from `resources/js`: models, the slider and toast controllers, a translator, and the strings per locale (`@neura-kit/core/lang/en`, `/fr`) |
| `@neura-kit/tokens` | Phase 1 | Class lists and defaults generated from `src/Packs` and `config/neura-kit.php`, plus class resolvers (button so far) |
| `@neura-kit/theme` | Phase 3 | The theme CSS: Tailwind 4 source, a compiled sheet, and a Vite plugin for colours, radii, font and surfaces |
| `@neura-kit/react` | Phase 4 | React components on the tokens and the core: Button, Spinner, Slider, Modal, Dialog, toasts and dialogs from code. Tested on React 18.3 and 19.3 |
| `@neura-kit/vue` | Phase 5 | The same components for Vue 3, with `v-model`, slots and composables. Tested on Vue 3.5.0 and 3.5.47 |
| `@neura-kit/html` | Phase 10 | One script for plain HTML: Alpine with its plugins, the kit's runtime and strings, as an ES module with lazy chunks and as a single classic script. Snippets of the markup Blade renders. See [its README](html/README.md) |

`packages/shared` is not a package: it holds the framework-free page code React and Vue
share (the toast view, the dialog queue, the slider model, the class tables, the icon paths
and the test helpers), bundled into each one's build. HTML packages are added in their own
phase. The packages run in a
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
4. **Packages stay `private` until the first publish.** They carry the Composer version
   (`tests/Unit/VersionsTest.php` fails when one drifts, or pins another kit package to a
   different version) and what npm needs to publish them: `repository`, `publishConfig`,
   a README and the kit's LICENSE. Publishing is a separate step: reserve the `@neura-kit`
   scope, drop `private`, then publish `core` and `tokens`, `theme`, and `react`, `vue` and
   `html`, in that order.
5. **Styles live in PHP and are generated into `@neura-kit/tokens`.** Edit `src/Packs`,
   `config/neura-kit.php` or `src/Support/Styles`, then run `php scripts/export-tokens.php`.
   `tests/Unit/TokensExportTest.php` fails when the generated files fall behind. Class
   literals stay in PHP so the Laravel app's Tailwind build, which scans `src/`, keeps them.
6. **A resolver has a PHP twin and a shared fixture.** `src/Support/Styles/ButtonStyles.php`
   and `packages/tokens/src/resolvers/button.ts` are both tested against
   `tests/fixtures/button-styles.json`, captured from the Blade view. Changing a class on
   purpose: update both, then rewrite the fixture with
   `NEURA_KIT_UPDATE_FIXTURES=1 vendor/bin/phpunit --filter ButtonStylesParityTest`.
   The same goes for the PackResolver helpers in `resolvers/shared.ts` (corners, shadows,
   colours, slider sizes) and `tests/fixtures/shared-styles.json` (`SharedStylesParityTest`).

7. **A controller sits next to its Alpine adapter and keeps the view's contract.** The
   controller (`slider/controller.ts`, `system/toast-stack.ts`) holds the behaviour as pure
   functions or a small store; the Alpine file keeps the reactive state, the DOM and the
   Alpine glue, under the member names the Blade view binds. A real-Alpine test
   (`tests/js/<feature>/alpine.test.ts`, on happy-dom) pins what the page shows, so a
   refactor that loses reactivity fails it. Core's tsconfig has no DOM library: a stray
   `window` or `HTMLElement` in a controller fails `npm run typecheck:packages`.
8. **A component renders what its Blade view renders.** `tests/fixtures/markup.json` holds
   the markup of the views the component packages port (`MarkupFixturesTest`, rewritten the
   same way). `packages/shared/test/markup.mjs` compares the React and the Vue components to
   it element by element: tags, classes, every attribute Blade writes outright, and for the
   slider the values Alpine would bind, from the core controller. Change a view on purpose:
   rewrite the fixture, then bring both components in line.
   - **Cases described by props.** Most cases are a component, its props and its slot
     (`MarkupFixturesTest::described()`). PHP builds the Blade tag from them and keeps them
     in the fixture; `packages/shared/test/described.mjs` builds the React element and the
     Vue vnode from the same entry. A new case is written once, in PHP.
   - **What Alpine draws.** Toast cards and the dialog manager's dialogs live in
     `<template>`s, which the static walk skips. `tests/js/parity/live-markup.test.ts` runs
     the Blade HTML from `markup.json` under a real Alpine, scripts a few states (a card per
     type, the timer, a stack, a dialog per type and size, with a field, without cancel,
     busy) and freezes them in `tests/fixtures/live-markup.json`, failing when they drift.
     It reads `markup.json`, so rewrite in this order:
     `NEURA_KIT_UPDATE_FIXTURES=1 vendor/bin/phpunit --filter MarkupFixturesTest`, then
     `NEURA_KIT_UPDATE_FIXTURES=1 npm test`. The package
     `live.test.mjs` files replay each state from its input and compare in live mode: text
     Alpine writes and bound values count too, and a node `x-show` hides may be left out.
   - **When there are enough cases.** `packages/shared/test/coverage.mjs` fails when an
     exported component names no Blade view, or when a key of a shared class table (sizes,
     colours, positions, alignments, dialog types) has no case.
   - **Differences are named, not loosened.** Each one is an exemption in the case that
     needs it (`OVERLAY`, `MANAGED`, `BUSY`, the button's in `described.mjs`). React's
     `live.test.mjs` checks that each rule still fails on the fault it could hide. Blade
     bugs found this way are reported, and the components do not copy them.
9. **Classes are written out in full.** Tailwind finds a class only as a whole string in a
   scanned file. The theme's Vite plugin scans the component packages an app installs, and
   `packages/shared/test/classes.mjs` checks that every class either package writes has a
   rule in the compiled sheet.
10. **What React and Vue both need goes in `packages/shared`, once.** Only the rendering is
    written twice. Shared code takes no framework import; each package's build bundles it.

## Headless status

Where each Alpine factory stands on the way to React and Vue (phase 2 survey):

| Tier | Factories | What is left |
|---|---|---|
| Done | slider, toast | Controller in `@neura-kit/core`; Alpine adapter over it |
| Model only | recurrence, natural-date, breadcrumbs | Pure model already in core; the adapter is thin |
| Model, big adapter | time-grid | Pure model in core, but its 537-line adapter still holds selection and drag logic: needs a controller |
| A: logic first | rating, number-field, date-reel, time-dial, mention-input, rule-builder, tree, json-viewer, todo-list, thinking-state, web-search, activity-rings | State, parsing and stepping extract cleanly; any `$wire` sync stays in the adapter |
| B: mostly page | button-group, split-button, expanding-button-group, confirm-morph, action-button, hover (tooltip, hover card), context-menu, signature-pad, orb, pullcord, chart, map, editor menubar | Little logic beyond geometry and animation; extract only the maths, the rest is per-framework |
| C: Livewire or global | modal, sideover, spotlight, translations, table | Built around `Livewire.find`, `$wire` or `window.t`. React and Vue have a client API for the modal, dialogs and toasts (phases 4 and 5), and server toasts and the table's data from Laravel (phase 6); sideover, spotlight and a table component are next |
| D: large | editor (native), flow | Their own effort |

## Commands

Run from the repository root:

```bash
npm install
npm test                 # existing node:test suite in tests/js
npm run build            # build every package
npm run test:packages    # test every package against its build
npm run typecheck:packages
npm pack -w packages/core -w packages/tokens -w packages/theme -w packages/react -w packages/vue -w packages/html   # tarballs, to try the packages as an app installs them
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

## React without Laravel (`@neura-kit/react`)

```bash
npm install @neura-kit/react   # brings @neura-kit/core, @neura-kit/tokens and @neura-kit/theme
```

Until the packages are on npm, install the four tarballs from `npm pack` together.

**CSS.** With the theme's Vite plugin, nothing more: it finds `@neura-kit/react` from the
app's root and adds its classes as a source. Without the plugin, import them yourself; or
use the compiled sheet, which holds every class the components write.

```css
@import "tailwindcss";
@import "@neura-kit/theme";
@import "@neura-kit/react/tailwind.css"; /* only without neuraKitTheme() */
```

**Components.**

```jsx
import { NeuraKitProvider, ToastProvider, DialogProvider, Button, Slider, Modal, ModalHeader, ModalBody, useModal, useToast, useDialog } from '@neura-kit/react';
import fr from '@neura-kit/core/lang/fr';

<NeuraKitProvider config={{ style: { rounded: 'xl' } }} locale="fr" messages={fr}>
    <ToastProvider position="bottom-right">
        <DialogProvider>
            <App />
        </DialogProvider>
    </ToastProvider>
</NeuraKitProvider>

function App() {
    const toast = useToast();
    const dialog = useDialog();
    const modal = useModal();

    return (
        <>
            <Button variant="danger-outline" onClick={async () => {
                if (await dialog.confirm({ title: 'Delete?', type: 'danger' })) toast.success('Deleted');
            }}>Delete</Button>
            <Slider range label="Price" min={0} max={500} defaultValue={[50, 200]} onChange={console.log} />
            <Button onClick={modal.show}>Open</Button>
            <Modal {...modal.props}><ModalHeader>Title</ModalHeader><ModalBody>…</ModalBody></Modal>
        </>
    );
}
```

- `NeuraKitProvider` is optional: it plays `config/neura-kit.php` (same shape as
  `buttonDefaults()` takes) and the translations. `locale` alone does not load strings:
  pass `messages`, English fills the gaps.
- `Button`, `Spinner`, `Slider`, `Modal` (+ `ModalHeader`, `ModalBody`, `ModalFooter`) and
  `Dialog` render the markup and classes of their Blade views. `useModal()` holds an open
  state. `useToast()` (under `ToastProvider`) and `useDialog()` (under `DialogProvider`:
  `confirm`, `alert`, `prompt`, `open`, all promises) replace `$this->toast()` and
  `$this->dialog()`; an async `onConfirm` keeps the dialog busy until it settles.
- **Icons:** `icon` and `iconAfter` take an element from any set; the button sizes it as
  Blade sizes `<neura::icon>`. The kit's own icon set is not ported. An icon-only button
  needs `aria-label`: Blade names it after its Heroicon, but here the icon has no name.
- Differences from Blade, on purpose: overlays render into `document.body` (`inline` keeps
  them in place) with `role="dialog"` and `aria-modal`; the dialog manager's Escape cancels
  only the dialog in front, and its dialogs fade in and out; the header's close button
  closes its own modal, not every open one.
- **Focus:** like `<neura::modal>` and the dialog manager, the overlays neither move focus
  in nor keep it there, despite `aria-modal`. Add a trap in the app if it needs one (the
  Livewire modal manager's `x-trap` is not ported).
- Server rendering works (no `window` at import); the bundle is marked `"use client"`.
- CI runs the suite on React 19 and again on React 18. Tried in a Vite 7 + Tailwind 4.3
  app from the tarballs, on both, in Chromium (again after phase 5 moved the shared code).

## Vue without Laravel (`@neura-kit/vue`)

```bash
npm install @neura-kit/vue   # brings @neura-kit/core, @neura-kit/tokens and @neura-kit/theme
```

Until the packages are on npm, install the four tarballs from `npm pack` together. The CSS
works as for React: the theme's Vite plugin finds `@neura-kit/vue` on its own; without it,
`@import "@neura-kit/vue/tailwind.css"`; or the compiled sheet.

```js
// main.js
import { createApp } from 'vue';
import { createNeuraKit } from '@neura-kit/vue';
import fr from '@neura-kit/core/lang/fr';

createApp(App).use(createNeuraKit({ config: { style: { rounded: 'xl' } }, locale: 'fr', messages: fr })).mount('#app');
```

```vue
<script setup>
import { ref } from 'vue';
import { Button, Slider, Modal, ModalHeader, ModalBody, useModal, useToast, useDialog } from '@neura-kit/vue';
import { TrashIcon } from '@heroicons/vue/24/outline'; // or any icon set

const toast = useToast();
const dialog = useDialog();
const { open, show } = useModal();
const price = ref([50, 200]);

async function remove() {
    if (await dialog.confirm({ title: 'Delete?', type: 'danger' })) toast.success('Deleted');
}
</script>

<template>
    <Button variant="danger-outline" @click="remove">
        <template #icon><TrashIcon /></template>
        Delete
    </Button>
    <Slider v-model="price" range label="Price" :min="0" :max="500" />
    <Button @click="show">Open</Button>
    <Modal v-model:open="open"><ModalHeader>Title</ModalHeader><ModalBody>…</ModalBody></Modal>
</template>
```

`useToast()` and `useDialog()` need a `<ToastProvider>` and a `<DialogProvider>` around the
component that calls them (in `App.vue`, around the rest of the app).

- The same components as React, rendering the same Blade markup, with Vue's idioms:
  `v-model` on the slider (written when a thumb is released or stepped, or on every move
  with `live`; `change` fires with it), `v-model:open` on `Modal` and `Dialog` (a request to
  close emits `update:open` with false, then `close`), and `useModal()` returning
  `{ open, show, hide, toggle }` with `open` a ref.
- Config and strings: `app.use(createNeuraKit(...))` for the app, or `<NeuraKitProvider>`
  for part of the page; `useNeuraKit()` gives them back as a computed ref.
- **Icons:** the `#icon` and `#icon-after` slots, or the `icon` and `icon-after` props (a
  component or a vnode). The kit's own icon set is not ported. An icon-only button needs
  `aria-label`, as in React.
- Dialog `title`, `message` and the button texts take a string or a render function.
- The same differences from Blade as React, and the same note on focus. Overlays teleport
  to `body` once mounted; on the server only `inline` ones render.
- Vue 3.5 at least (`useId`). CI runs the suite on the newest 3.5 and again on 3.5.0.
  Tried in a Vite 7 + `@vitejs/plugin-vue` + Tailwind 4.3 app from the tarballs, with SFC
  templates, in Chromium; its CSS built with the theme plugin and with the manual import.

## From a Laravel server (toasts and tables)

For an app that serves React or Vue pages from Laravel, with Inertia or with its own JSON
routes. None of it needs Livewire; Inertia is optional (`inertiajs/inertia-laravel` 2 or 3).

**Toasts from a controller.** `NeuraKit::toast()` takes the calls of `$this->toast()` in a
Livewire component; `NeuraToast` takes those of the old `ToastService`. The toasts go to the
session (several per request, each with an id) and the next page shows them:

```php
use Neura\Kit\Facades\NeuraKit;
use Neura\Kit\Facades\NeuraToast; // also the global NeuraToast alias

NeuraKit::toast('Saved')->success();
NeuraKit::toast()->duration(0)->error('Payment failed'); // 0: stays until closed
NeuraToast::info('Mail sent');

return to_route('users.index');
```

- Blade: `@neuraKit` (or `<neura::toast>`) shows them when the page renders. A `notify`
  flash, as apps wrote it before, is still read.
- Inertia: add `Neura\Kit\Middleware\ShareWithInertia` to the `web` group (or the
  `neura-kit.inertia` alias to a route). Every Inertia page then gets them as
  `props.neuraKit.toasts`, partial reloads included. Only an Inertia page takes them from the
  session, not a JSON or file response; like any flash, they last until the end of the next
  request (the page a redirect leads to). In an app's own `HandleInertiaRequests`, the same is
  `'neuraKit' => Inertia::always(fn () => NeuraKit::props())`.
- In the page: the `ToastProvider` around Inertia's `App`, and the hook in a layout, which
  sits inside it (the hook throws in the component that renders the provider):

```jsx
// React: app.jsx
createInertiaApp({
    setup: ({ el, App, props }) => createRoot(el).render(<ToastProvider><App {...props} /></ToastProvider>),
    // …
});

// a layout
import { usePage } from '@inertiajs/react';
import { useServerToasts } from '@neura-kit/react';

export default function Layout({ children }) {
    useServerToasts(usePage().props.neuraKit?.toasts);
    return <main>{children}</main>;
}
```

```vue
<!-- Vue: app.js renders h(ToastProvider, null, () => h(App, props)); in a layout: -->
<ServerToasts :toasts="$page.props.neuraKit?.toasts" />
<!-- or, in <script setup>: useServerToasts(() => usePage().props.neuraKit?.toasts) -->
```

  Each toast shows once per page load, by its id: Inertia hands the same props back on a
  re-render or a history visit, and a layout that is not persistent mounts again on each
  visit. A hard reload and then Back shows it again. Without Inertia, send
  `NeuraKit::props()` in any JSON and call `toast.fromServer(list)` from `useToast()`.

**Tables as JSON.** `TableData` runs the Livewire Table's search, filters, sorting and
paging (both use `TableQuery`) and returns the result as JSON, from the same `Column`s:

```php
use Neura\Kit\Support\Table\{Column, TableData};

Route::get('/users', fn (Request $request) => TableData::make(User::query(), [
    Column::text('name', 'Name')->sortable()->searchable(),
    Column::status('status', 'Status', colors: ['active' => 'success']),
    Column::date('created_at', 'Joined', 'date')->sortable(),
])->perPage(20, max: 100)->fromRequest($request));

// or as an Inertia prop: Inertia::render('Users', ['users' => TableData::make(...)->fromRequest($request)])
```

- The response: `columns` (settings a client draws from), `rows` (`key` and one cell per
  column: `value`, and `text` as the Blade view prints it, plus `color`, `url`… by type),
  `state` and `pagination`. The TypeScript types (`TableResponse` and the rest) come from
  `@neura-kit/react` and `@neura-kit/vue`, with `tableQuery(request)`, which writes the query
  string `fromRequest()` reads (`search`, `filters[key]`, `sort`, `direction`, `page`,
  `perPage`), and `nextSort()`. `tests/fixtures/table-requests.json` holds both sides.
- The request is read with care: only sortable keys sort, only filterable columns filter,
  only a select filter takes a list, and `perPage` is held under its cap. Rows carry the row
  key and the declared columns; a model or collection in a cell is not sent.
- Text, date, human-diff, boolean, badge, status, relation, link (email, phone), image
  (avatar), colour and array columns. A column rendered by raw HTML, a Blade or Livewire
  component, row actions, or a view that queries (`belongsTo`, `relationCount`) is refused
  when the table is made, as is a `format()` that returns HTML.
- Editing cells, row actions and bulk actions stay with the Livewire Table. The kit draws no
  table in React or Vue yet: the app draws one from this JSON.

Every other component is still Blade only. The headless status above says which factories
are ready for the next ones.
