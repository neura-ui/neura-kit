# Packages

One folder per library. Neura Kit ships two ways:

- **Composer** (`neura-ui/neura-kit`): `packages/laravel`, with the Blade components, the Livewire integration and the
  raw TypeScript in `packages/laravel/resources/js`, compiled by the app's own Vite through the kit's plugin.
  Its `composer.json` stays at the repository's root, where Composer reads it.
- **npm** (the others): built packages for stacks that do not render Blade: React and
  Vue components, the theme's compiled CSS, and a script for plain HTML pages.

## Layout

| Package | Status | Contents |
|---|---|---|
| `neura-ui/neura-kit`, in `packages/laravel` | Composer | `src` (PHP), `config`, `stubs` and `resources`: the Blade views, the scripts, the CSS and the strings |
| `@neura-kit/core` | Phases 2–3 | Framework-agnostic logic re-exported from `packages/laravel/resources/js`: models, the slider and toast controllers, a translator, and the strings per locale (`@neura-kit/core/lang/en`, `/fr`) |
| `@neura-kit/tokens` | Phase 1 | Class lists and defaults generated from `packages/laravel/src/Packs` and `config/neura-kit.php`, plus class resolvers (button so far) |
| `@neura-kit/theme` | Phase 3 | The theme CSS: Tailwind 4 source, a compiled sheet, and a Vite plugin for colours, radii, font and surfaces |
| `@neura-kit/react` | Phases 4, 11 | React components on the tokens and the core: Button, Spinner, Slider, Modal, Dialog, toasts and dialogs from code; since phase 11 the static text, form and layout views (Badge, Heading, Text, Description, Kbd, Link, Field, Label, Fieldset, Card, Container, Section, Divider, Separator, Spacer). Tested on React 18.3 and 19.3 |
| `@neura-kit/vue` | Phases 5, 11 | The same components for Vue 3, with `v-model`, slots and composables. Tested on Vue 3.5.0 and 3.5.47 |
| `@neura-kit/html` | Phase 10 | One script for plain HTML: Alpine with its plugins, the kit's runtime and strings, as an ES module with lazy chunks and as a single classic script. Snippets of the markup Blade renders. See [its README](html/README.md) |

`packages/shared` is not a package: it holds the framework-free page code React and Vue
share (the toast view, the dialog queue, the slider model, the class tables, the icon paths
and the test helpers), bundled into each one's build. HTML packages are added in their own
phase. The packages run in a
JavaScript app without Laravel or PHP: generated files are committed, and the CSS and
strings are bundled from `packages/laravel/resources` when a package is built.

## Rules

1. **`packages/laravel/resources` is the source of truth.** Packages import `packages/laravel/resources/js` and
   `packages/laravel/resources/lang` by relative path and bundle them; `@neura-kit/theme` copies
   `packages/laravel/resources/css` into its `dist` at build time. Composer users never run `npm install`
   inside the kit, so `packages/laravel/resources/js` must never import `@neura-kit/*`.
2. **Do not move `packages/laravel/resources` or `packages/laravel/src` again.** Apps reach them by path
   from `vite.config.js` and `@source` in their CSS. They were at the root until 4.0.0, which
   `php artisan neura-kit:install` and the Vite plugin still follow. `tests/Unit/PackageLayoutTest.php`
   holds that Composer ships them, and ships them alone.
3. **Only DOM-free code goes into `@neura-kit/core`.** No `window`, `document`, Alpine,
   `$wire` or Livewire. Anything that touches the page belongs in an adapter.
4. **The packages are published together, by hand.** They carry the Composer version
   (`tests/Unit/VersionsTest.php` fails when one drifts, or pins another kit package to a
   different version) and what npm needs to publish them: `repository`, `publishConfig`,
   a README and the kit's LICENSE. Publishing is a separate step: own the `@neura-kit`
   organization on npmjs.com, `npm login`, then
   `npm run release` at the root (`npm run release -- --tag next` for a prerelease, which npm
   asks for). It builds, then publishes each package after the ones it needs. Yarn and pnpm read the same registry.
   Never publish the root: it is `private` for good. `preferUnplugged` in `tokens`, `react` and
   `vue` is for Yarn's Plug'n'Play, which would keep them zipped, where Tailwind reads no class.
5. **Styles live in PHP and are generated into `@neura-kit/tokens`.** Edit `packages/laravel/src/Packs`,
   `config/neura-kit.php` or `packages/laravel/src/Support/Styles`, then run `php scripts/export-tokens.php`.
   `tests/Unit/TokensExportTest.php` fails when the generated files fall behind. Class
   literals stay in PHP so the Laravel app's Tailwind build, which scans `src/`, keeps them.
6. **A resolver has a PHP twin and a shared fixture.** `packages/laravel/src/Support/Styles/ButtonStyles.php`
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
     happy-dom 21 needs two fixes to behave as a browser here, applied in both runners
     (`likeABrowser()` in `packages/shared/test/live.mjs`): once an element holds `name` then
     `:name`, `getAttribute()` reads a stale value, so Alpine skips its updates; and a style
     set to `null` keeps its value, where a browser clears it (x-collapse writes it so).
   - **When there are enough cases.** `packages/shared/test/coverage.mjs` fails when an
     exported component names no Blade view, or when a key of a shared class table (sizes,
     colours, positions, alignments, dialog types) has no case.
   - **Differences are named, not loosened.** Each one is an exemption in the case that
     needs it (`OVERLAY`, `MANAGED`, `BUSY`, the button's in `described.mjs`). An exemption for
     the markup before Alpine runs only, as an accordion settling on its open item or tabs
     choosing their first tab once mounted, is a `restExpect`, so the live states still
     compare it. React's
     `live.test.mjs` checks that each rule still fails on the fault it could hide. Blade
     bugs found this way are reported, and the components do not copy them.
9. **Classes are written out in full.** Tailwind finds a class only as a whole string in a
   scanned file. The theme's Vite plugin scans the component packages an app installs, and
   `packages/shared/test/classes.mjs` checks that every class either package writes has a
   rule in the compiled sheet.
10. **What React and Vue both need goes in `packages/shared`, once.** Only the rendering is
    written twice. Shared code takes no framework import; each package's build bundles it.
11. **An app takes only what it imports.** A line of `packages/react/src` or
    `packages/shared/src` that calls a function as the package loads is kept by every bundler,
    with all it names. React's own (`forwardRef`, `memo`, `createContext`) are marked pure by
    the build (`packages/react/tsup.config.ts`); mark any other by hand, `/*#__PURE__*/`, and
    set nothing on a component from outside it. `packages/react/test/weight.test.mjs` fails
    when a `Button` alone brings more. Vue marks its own.
12. **A text names a step of the standard, never a size.** `text-ui`, `var(--text-ui)`,
    `var(--font-weight-medium)`, `var(--font-mono)`; a title takes `font-heading`. An odd size is
    a share of a step, `calc(var(--text-base) * 0.8)`, and text on a canvas goes through
    `textScale()` and `textWeight()` (`packages/laravel/resources/js/shared/fonts.ts`). The
    families and presets are in `packages/laravel/src/Support/Typography/FontPresets.php`, which
    `scripts/export-tokens.php` copies to JavaScript. `tests/js/typography/` fails otherwise.

## Headless status

Where each Alpine factory stands on the way to React and Vue (phase 2 survey):

| Tier | Factories | What is left |
|---|---|---|
| Done | slider, toast | Controller in `@neura-kit/core`; Alpine adapter over it |
| Static, ported | badge, heading, text, description, kbd, link, field, label, fieldset, card, container, section, divider, separator, spacer, alerts, callout, error, avatar, icon-stack, empty-state, skeleton, progress, navbar, box, brand, bars, col, grid, stack, form, file-diff, image-generation, contribution-graph, sparkline | No Alpine factory: the classes, in `shared/src/classes.ts` or a `@neura-kit/tokens` resolver, are all there is |
| Model only | natural-date | Pure model already in core; it is the calendar's field and came with it |
| Ported with their behaviour | tooltip, breadcrumbs, hover (hover card), popover, popup, dropdown, context-menu | Placed with `@floating-ui/dom` as `x-anchor` places them; the timing, the folding and the menus come from `shared/src`, the measure from the view's own script |
| Fields, ported | input, textarea | No Alpine factory to extract: the buttons (clear, copy, reveal) and the textarea's fitting are in `shared/src/field.ts` |
| Choices, ported | checkbox, radio, switch | No Alpine factory to extract: the state is a boolean or a value; the classes, the group's order and the card's description id are in `shared/src/choice.ts` |
| Disclosure, ported | accordion, tabs, timeline | The views' inline Alpine, rewritten once in `shared/src/disclosure.ts`: x-collapse's moves (`createCollapse`), the tab indicator's measure and glide (`createTabIndicator`), the panel's side; the timeline is classes only |
| Navigation list, ported | navlist | The view's inline Alpine (the collapsed sidebar's tooltip, the group's fold) and the item's current-page test, `url()` against `url()->current()` as Laravel works them out, in `shared/src/navlist.ts` |
| App shell, ported | layout, sidebar | The views' x-data (the folded sidebar kept as `$persist` keeps it, a tablet's fold, a phone's drawer and its Escape, a touch screen's tap, the scroll to the active link) in `shared/src/layout.ts`, and the script the layout writes after it, word for word |
| Rating and code, ported | rating, otp | The rating's rules (`packages/laravel/resources/js/features/forms/rating`) rewritten once in `shared/src/rating.ts`: the note kept to its step, the preview, the half under the pointer, the keys, the note the server draws; the code's inline Alpine in `shared/src/otp.ts`: the boxes open to the focus, the pattern, the arrows |
| Actions, ported | action-button, split-button, confirm-morph | Their scripts (`packages/laravel/resources/js/features/actions`) rewritten once in `shared/src/actions.ts`: the letters' morph, the width's spring, the pending, done and error faces, the menu |
| Button groups, ported | button-group, expanding-button-group | Their scripts in `shared/src/groups.ts`: the highlight, the counters' reel and morph, the folding labels, the menu, the expanding group's widths |
| AI widgets, ported | thinking-state, web-search, todo-list | Their scripts (`packages/laravel/resources/js/features/ai`) in `shared/src/ai.ts`, init, timers and `sync()` as written; the components pass `sync()` the props that changed, as a new render of the view does (`ai/live.ts`) |
| Data widgets, ported | json-viewer, activity-rings, tree | Their scripts (`packages/laravel/resources/js/features/data`) in `shared/src/data.ts`, `shared/src/rings.ts` and `shared/src/tree.ts`: the JSON tree's rows, search, pages and keys; the rings drawn tick by tick as the script draws them; the file tree's folders, selection and drops |
| Form widgets, ported | number-field, time-dial | Their scripts (`packages/laravel/resources/js/features/forms`) in `shared/src/number-field.ts` and `shared/src/time-dial.ts`: the steppers, keys, typed drafts, scrub and rolling digits; the dial's face, drag and coast, keys, cities and overlap |
| Rule builder, ported | rule-builder | Its script (`packages/laravel/resources/js/features/data/rule-builder.ts`) in `shared/src/rule-builder.ts`: the value kept as the script keeps it (ids, `locked`), the gestures, the menus, the free lists and the drag; what the view works out in PHP (fields, actions, words, sizes) in `ruleBuilderSettings()` |
| Date reel, ported | date-reel | Its script (`packages/laravel/resources/js/features/forms/date-reel.ts`) in `shared/src/date-reel.ts`, step for step: the reels built in the stage the view leaves empty, the spring and the flick, the keys and typing, the quick picks and the confirm; what the view works out in PHP (`$parts()` for YYYY-MM-DD with H:mm or not, the quick picks, the words) |
| Mention input, ported | mention-input | Its script (`packages/laravel/resources/js/features/forms/mention-input.ts`) in `shared/src/mention-input.ts`, step for step: the trigger at the caret, the ranking, the mentions kept through each edit, the mirror's tokens, the field's height, the panel placed at the caret and the glide; what the view works out in PHP (the look, the rows, the lists) in `mentionInputSettings()` |
| Theme switcher, ported | theme-switcher | Its scripts (`packages/laravel/resources/js/features/system/theme.ts`, `theme-animation.ts` and `pullcord.ts`) in `shared/src/theme.ts`, the page's theme store, and `shared/src/pullcord.ts`, step for step: the stored and resolved theme, the system's scheme followed, the view transition from what was pressed (the kit's own `theme-animation`), the cord's rope and its drop-in; what the views work out in PHP (the variant, the icons, the cord's settings) in `shared/src/theme-switcher.ts` |
| Orb and preloader, ported | orb, preloader | The orb's six geometries (`packages/laravel/resources/js/features/media/orb-modes.ts`, moved out of `orb.ts` so the kit's script and `shared/src/orb.ts` draw from the same code) started, sized and painted step for step as the kit's script does; the CSS orb's nodes as the view's PHP (`OrbCssGeometry`) places them; the preloader's script (`packages/laravel/resources/js/features/system/preloader.ts`) in `shared/src/preloader.ts` |
| Signature pad, ported | signature-pad | Its script (`packages/laravel/resources/js/features/forms/signature-pad.ts`) in `shared/src/signature-pad.ts`, step for step: the points taken from the pointer (coalesced, with the pen's pressure), the history, the toolbar's glides, the wipe, the replay and the files; the strokes' geometry and the files' drawing (`packages/laravel/resources/js/features/forms/signature-geometry.ts`, moved out of `signature-pad.ts` so the kit's script and the packages draw from the same code); what the view works out in PHP (the look, the words, the file name) in `signaturePadSettings()` |
| Composer and gallery, ported | composer, image-gallery | Their inline Alpine in `shared/src/composer.ts` and `shared/src/image-gallery.ts`: the textarea fitted to its text, Enter to send, the hint; the pictures, the viewer and its steps; the viewer's `x-trap.inert.noscroll` (`@alpinejs/focus`) in `shared/src/trap.ts`, on the `focus-trap` library Alpine builds it on (both packages now depend on it) |
| Color picker and phone input, ported | color-picker, phone-input | Their scripts (`packages/laravel/resources/js/features/forms/color-picker.ts` and `phone-input.ts`) in `shared/src/color-picker.ts` and `shared/src/phone-input.ts`: the value read as a token, a hex or an `rgb()`, its swatch, the palette and its search; the countries (the script's `COUNTRIES`, pinned to it by the tests), their search and keys, the number formatted as it is typed and checked on blur; what the views work out in PHP (the palette, the look, the countries offered) in `colorPickerSettings()` and `phoneInputSettings()` |
| Autocomplete and tags input, ported | autocomplete, tags-input | Their inline Alpine in `shared/src/autocomplete.ts` and `shared/src/tags-input.ts`, step for step: the options read from the slot, filtered after the debounce, walked with the arrows and picked with Enter or the mouse; the tags made with Enter, a split key, the blur or a paste, checked against their rules (length, characters, blocked words, twins, the maximum, only suggestions) with the script's messages, suggested, sorted, removed, cleared and dragged; what the views work out in PHP (the field's look, the counter, the tag's colors) in `autocompleteSettings()` and `tagsInputSettings()` |
| Calendar, ported | calendar | Its inline Alpine in `shared/src/calendar.ts`, step for step: one to four months of days, picked with the mouse or walked with the keys, inside bounds; one day, several or a range; the discs that glide to what is picked and the tint that follows the pointer; the presets, the month and year menus, Today and Reset; the plain words field, read by the kit's own parser (`packages/laravel/resources/js/features/forms/natural-date/parse.ts`), the same file; what the view works out in PHP (the look, the skeleton, the words) in `calendarSettings()` |
| Time picker, ported | time-picker, time-picker.columns | Their inline Alpine in `shared/src/time-picker.ts`, step for step: the hour, minute and AM / PM lists, picked with the mouse or walked with the arrows, Home and End, the selection kept in view; a time, a From – To range that keeps its length, or several of either, each a read-only field opening the columns under it, kept to `min` and `max`; what the views work out in PHP (the clock, the words, the field's size and look) in `timeColumnsSettings()` and `timePickerSettings()`, and `timePickerSize()` and `selectionClasses()` in `@neura-kit/tokens` |
| Date picker, ported | date-picker | Its inline Alpine in `shared/src/date-picker.ts`, step for step: a read-only field that opens the calendar under it, with the time columns beside the months when asked; one day, several or a range, a day and its time, the bounds that cut that day's hours, the plain words; what the view works out in PHP in `datePickerSettings()` |
| Recurrence, ported | recurrence | Its script (`packages/laravel/resources/js/features/forms/recurrence`) in `shared/src/recurrence.ts`, step for step, over the script's own model and language, the same files: how often, which days, the time, the end, the rule in plain words, its sentence and its next dates; what the view works out in PHP in `recurrenceSettings()`, the week's first day in `shared/src/week.ts`, and `recurrenceSize()` in `@neura-kit/tokens` |
| Select, ported | select | Its inline Alpine in `shared/src/select.ts`, step for step: the button and its label that rolls to the next, the chips and their +N, the list in the view's popup, searched, picked with the mouse or walked with the arrows, the panels that take its place; what the view works out in PHP in `selectSettings()` |
| Command palette, ported | command | Its script (`packages/laravel/resources/js/features/overlays/command.ts`) in `shared/src/command.ts`, step for step: the keys that open it, the filter, the arrows, a command run once it is shut, the commands' own shortcuts, one palette at a time |
| Flow, ported | flow | The kit's own script, not a copy: its factory moved unchanged to `packages/laravel/resources/js/features/flow/editor.ts` and run by `shared/src/flow.ts`, which stands in for Alpine (`$el`, `$refs`, `$nextTick`, a state told of its writes, the listeners the view binds) and works out what the view does in PHP; the script draws the connections in both |
| Opened from code, ported | modal-manager, sideover-manager | What Livewire holds on the server is held on the page, in `shared/src/overlay-manager.ts`: the stack, its direction, the focus, the scroll, the page pushed aside. Held to what the PHP components answer (`ManagerTranscriptTest`) |
| Spotlight, ported | spotlight-manager | Its server and its script in one, `shared/src/spotlight.ts`: the modes, the search, the commands, the AI's answer, what a result does. The icons and the answer's formatting are the script's own (`spotlight-content.ts`) |
| Editor, ported | editor (native), editor menubar | The script itself: its object, moved out of `native.ts` into `native-factory.ts` (and the menus' out of `menubar.ts` into `menubar-panel.ts`), run by the Blade page, React and Vue alike. `shared/src/alpine-host.ts` gives it what Alpine did (reactive fields, `$refs`, `$nextTick`, `$watch`, `$dispatch`, x-show, x-transition, x-model), `shared/src/editor-view.ts` draws the view once for both, `shared/src/editor.ts` holds what PHP served (uploads, import, export, versions, people), now functions of the app |
| Graphs, ported | chart, map | The kit's own drawing classes, not copies: `NativeChart` and `NativeMap` import no Alpine and run as they are. `shared/src/chart.ts` and `shared/src/map.ts` work out what the views do in PHP and what their adapters do: the theme followed, new data handed over, the state, the events |
| Graphs, written once | network-map | `NativeNetwork` draws it in the four of them; `shared/src/network-map.ts` works out what the view does in PHP. Who stands where is a pure function, `layout.ts` |
| Files, ported | dropzone, file-manager | Their scripts (`packages/laravel/resources/js/features/forms`) in `shared/src/dropzone.ts` and `shared/src/file-manager.ts`, their members kept and held to the scripts by `tests/js/parity/file-engines.test.ts`; `shared/src/files-host.ts` gives them what Alpine did; what a file or an entry is, the filters, the tree, the lasso, the names and the uploads' list come from the scripts' own modules, the same files; `dropzoneSize()`, `dropzoneVariant()` and `fileManagerSize()` in `@neura-kit/tokens` |
| Table, ported | table | The Livewire component (`packages/laravel/src/Components/Atoms/Table.php`) and its views in `shared/src/table-view.ts`, over the JSON of `TableData`: what is asked and what goes back to page 1, the ticked rows and "every row", the columns shown, hidden and resized, the cells edited in place; the look in `tableStyles()` of `@neura-kit/tokens` |
| Event calendar, ported | event-calendar | Its inline Alpine rewritten once in `shared/src/event-calendar.ts`: the month's weeks, the week's and the day's hours with their overlapping events, the agenda, the line of the hour, the list behind "+ N more"; what the view works out in PHP in `eventCalendarSettings()`, and `eventCalendarSize()` in `@neura-kit/tokens` |
| Time grid, ported | time-grid | The kit's own script, not a copy: its factory moved unchanged to `packages/laravel/resources/js/features/forms/time-grid/grid.ts` and run by `shared/src/time-grid.ts`, which stands in for Alpine (`$el`, `$watch`, `$dispatch`) and works out what the view and `Layout` do in PHP; the script paints the cells in the three; `timeGridSize()` in `@neura-kit/tokens` |
| Kanban, ported | kanban | Its inline Alpine in `shared/src/kanban.ts`: cards and columns dragged with the browser's own drag and drop, cards moved by their buttons, the slide, the status line. A drag given up ends, and the app's columns are followed even in the middle of one |
| Wizard, ported | wizard | Its four views' Alpine in `shared/src/wizard.ts`: the step the parts share, the steps reached, the header's keys. What Livewire's methods decide is asked of the app and awaited |
| Filters, ported | filters | Its inline Alpine in `shared/src/filters.ts`, step for step: the chips (a field, an operator, its values), the Add menu and its two steps, the searches, the tags typed or pasted, one menu open at a time; what the view works out in PHP in `filtersSettings()` |
| Emoji picker, ported | emoji-picker | Its script (`packages/laravel/resources/js/features/forms/emoji-picker.ts`) in `shared/src/emoji-picker.ts`, step for step: the emoji put at the caret, in the field or in the one `for` names, the search, the recent ones under the script's own key; its data (`emoji-data.ts`) is the script's, loaded as a file apart by the first picker of a page |
| C: Livewire or global | modal, sideover, spotlight, translations | Built around `Livewire.find`, `$wire` or `window.t`. React and Vue have a client API for the modal, dialogs and toasts (phases 4 and 5), server toasts and the table's data from Laravel (phase 6), and the sideover and spotlight |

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

`npm install @neura-kit/theme@next` brings `@neura-kit/tokens` with it. Tested with Vite 7 and Tailwind 4.1 and 4.3, `vite build` and the dev server.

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
page, or choose the fonts with `typography`, which takes the settings of the
[main README](../README.md#fonts):

```js
neuraKitTheme({ typography: { preset: 'geist', load: 'files' } })
```

`load: 'files'` puts the files of `@fontsource-variable/*` in the app's build and preloads the
first ones; the build names the packages to install. In a page already built, the compiled sheet
included, `<Fonts preset="geist" load="bunny" />` in React and Vue and `NeuraKit.fonts.use('geist')`
in plain HTML do the same over the theme.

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
npm install @neura-kit/react@next @neura-kit/theme@next
```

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
- `Button`, `Spinner`, `Slider`, `Modal` (+ `ModalHeader`, `ModalBody`, `ModalFooter`),
  `Dialog` and the static views (`Badge`, `Heading`, `Text`, `Description`, `Kbd`, `Link`, `Field`, `Label`, `Fieldset`, `Card`, `Container`, `Section`, `Divider`, `Separator`, `Spacer`, `Alert`, `Callout` and its parts, `ErrorMessage`, `EmptyState`, `Skeleton`, `Progress`, `Avatar`, `AvatarGroup`, `IconStack`, `Navbar`, `NavbarItem`, `Box`, `Stack`, `Grid`, `Col`, `Form`, `Brand`, `Bars`, `Sparkline`, `FileDiff`, `ImageGeneration` and `ContributionGraph`) render the markup and classes of their Blade views. `useModal()` holds an open
  state. `useToast()` (under `ToastProvider`) and `useDialog()` (under `DialogProvider`:
  `confirm`, `alert`, `prompt`, `open`, all promises) replace `$this->toast()` and
  `$this->dialog()`; an async `onConfirm` keeps the dialog busy until it settles.
- **Icons:** `icon` and `iconAfter` take an element from any set; each component gives it
  the classes and `data-slot` Blade gives `<neura::icon>` (the badge's `iconVariant="outline"`
  gives size-4). The kit's own icon set is not ported: the alert's and the error's icons,
  and the avatar's `user`, are drawn by the components. An icon-only button needs
  `aria-label`: Blade names it after its Heroicon, but here the icon has no name. For the
  same reason the alert takes the icon itself where Blade takes `icon-name`, and an
  avatar's `color="auto"` cannot pick its colour from an icon's name: pass `colorSeed`.
- **Names and props:** `<neura::error>` is `ErrorMessage` (an `Error` export would hide
  JavaScript's own). It takes `messages`; Blade's `name`, which reads Laravel's error bag,
  has no meaning here. Blade's `name:part` attributes are camelCase props: the avatar's
  `initials:single`, `color:seed`, `icon:class`, `slot:class` and `badge:*` are
  `initialsSingle`, `colorSeed`, `iconClass`, `slotClass` and `badgeColor`, `badgeVariant`,
  `badgePosition`, `badgeClass`; a navbar item's `badge:*` go in `badgeProps`. A
  `NavbarItem` with no `active` compares `href` with the page's address once mounted, as
  Blade compares it with the request's (on the server it is not active, so hydration
  agrees). With a client-side router, pass `active`: nothing here follows its navigation.
- **Building blocks:** `Form` sends PUT, PATCH and DELETE as POST with a `_method` field, as
  Blade does (Laravel's method spoofing); its `csrf` prop is the `_token` field Blade fills
  from the session (empty by default, `false` for none). A `Stack` drops a prop when your
  class already sets it (`gap-…`, `items-…`, `p-…`), as Blade does. `Grid` and `Col` take no
  `2xl`: Blade reads it from the attributes it was just taken out of, so it never applies
  there. `Col` writes the view's `col-dynamic` class and `data-col-*` attributes; nothing
  sets the `--col-span` the kit CSS reads, in Blade or here, so `span` does not move it.
- **Data views:** numbers are written as PHP writes them: `sprintf('%.2f')` in the
  sparkline's paths (a value half way goes to the even digit), `number_format()` (commas
  between thousands) and a float's 14 digits in `{{ }}`, all held to PHP's own answers
  (`tests/js/parity/php-formats.test.ts`). The bars' and the sparkline's summaries are
  Laravel strings (`__('Bar chart with :count values')`): give the translator those keys to
  translate them. `ContributionGraph` reads days as YYYY-MM-DD (Carbon reads more), counts
  them in UTC, and names months as Carbon does in English and French (Intl for other
  locales); it ends today by default, so pass `to` (or `today`) when the server renders.
  The sparkline's gradient id comes from `useId()`, where Blade's is random.
- **Tooltips and trails:** a `Tooltip` draws its tip hidden from the start, as Blade does,
  and opens it on a hover after `delay`, at once in the skip window (shared with Blade
  tooltips on the page through `window.NeuraKitTooltipWarm`) or on a keyboard focus; a press,
  Escape or leaving closes it, and a touch never opens it. Its id comes from `useId()`, where
  Blade's comes from Alpine's `$id()`. One taken off the page open lets the skip window shut,
  which Blade's does not. Panels are placed with `@floating-ui/dom`, as `x-anchor` places
  them. `Breadcrumbs` reads its items from its children as Blade reads its tags: an item's
  label is its `label`, or else its text; give `label` when the slot holds more than text. A
  `separator` that is not chevron, slash, dot, arrow or pipe is an icon from any set (or the
  `separator` slot). With `responsive`, it measures itself as the view's script does, on each
  resize and when its items change.
- **Floating panels:** a `HoverCard`'s card goes to the body once on the page, as Blade's
  `x-teleport` puts it there, so the server renders only the trigger (`trigger`, a prop in
  React and a prop or slot in Vue). It opens after `delay` on a hover or a keyboard focus and
  stays open while the pointer or the focus is on the trigger or the card; a touch never
  opens it. Escape on the card gives the focus back to the trigger's link without opening
  the card again (Blade's opens again, so it cannot be closed with Escape when the trigger is
  a link). A `Popover` opens on a click, after 75ms on a hover with `onHover`, and as a
  tooltip after the tooltip delay, at once in the skip window and on a focus; a click
  outside or Escape closes it. `Popup` is the panel itself: `open` shows it, `autofocus`
  keeps the focus inside while it is open, as `x-trap` does. `matchWidth` on an overlay makes
  it at least as wide as its trigger; Blade's fails to render (its `$refs` is read as PHP).
- **Popup motion:** every menu panel grows out of what opened it and shrinks back into it, as
  on a Blade page: the dropdown and its submenus, the context menu, the split button's and
  the button group's menus, the hover card, the popover and popup, the breadcrumbs' menus and
  the mention input's list. It is the kit's own script (`menu-morph`, in
  `packages/laravel/resources/js/features/overlays`), which the components start once on the page the first
  time one is drawn; tooltips do not grow, and nothing moves with reduced motion. Its panels
  step as Alpine's `x-show` with `x-transition` steps them: from hidden, a panel shows a frame
  after its first classes, where its anchor places it, and its second classes go on the frame
  after; what the view's script does in a `$nextTick` meanwhile (the mention input's place)
  waits for them, as Alpine holds it. The context menu, whose `:style` writes its whole style
  attribute, shows at once.
- **Menus:** a `Dropdown` takes its button as `button` (a prop in React, a prop or slot in
  Vue) and its items as children. A click, Enter or Space toggles it; the arrows, Home and
  End move through its items without wrapping, as `$focus` does; Escape or a click outside
  closes it and gives the focus back to the button. When the focus goes elsewhere on the
  page, it closes and the focus stays where it went (Blade's takes it back to the button).
  With `portal`, its panel goes to `teleport` (the body) once on the page, and Escape there
  closes it (Blade's never reaches the dropdown from the body). A `DropdownSubmenu` opens
  50ms after the pointer comes in and closes 100ms after it leaves; it also opens on a focus
  or the right arrow, and the left arrow or Escape gives the focus back to its row with it
  shut (Blade's opens again on that focus, so it cannot be closed from the keyboard, and a
  disabled one still opens). A `DropdownItem`'s `shortcut` is not drawn, as in Blade, and an
  unknown `variant` falls back to `soft`, where Blade's fails to render. A `ContextMenu`
  draws its menu (`content`, a prop in React, a prop or slot in Vue) in the body where the
  right click was, kept inside the window by its layout size (Blade's reads its drawn box a
  frame into the opening transition, still scaled down, so near an edge it stays partly
  outside). One is open on the page at a time; a press outside it, Escape, a scroll, a
  resize or a Livewire navigation closes it. Taken off the page, it removes its listeners,
  which Blade's never does.
- **Fields:** an `Input` puts its class on the wrapper and every other prop on the
  `<input>`, as the view does: `value` and `onChange` (React) or `v-model` (Vue) work as on a
  plain field, and the ref (React) is the `<input>`. Blade reads `invalid` from the request's
  errors and the name from `wire:model` or `x-model`; here both are props. An invalid field also gets
  `aria-invalid`, and a field without a name writes none (Blade's writes `name=""`). `prefix`
  and `suffix` take text or any content (Blade draws a string as an empty box, only a slot
  shows); `prefixIcon`, `suffixIcon`, `leftIcon` and `rightIcon` take any icon. The clear
  button empties the field as typing would, so `onChange` and `v-model` hear it, and leaves
  a disabled or read-only field as it is (Blade's empties it). The copy button sends
  `clipboard:copied` (`{ value }`) from itself, as Blade's does, through the page's
  `window.Clipboard.copy` when the kit's script is there, else the Clipboard API, else
  `execCommand('copy')`; it says "Copied!" for two seconds only after a copy (Blade's says it
  when the copy failed too) and sends `clipboard:error` otherwise. The reveal button switches
  the type from state, back to the `type` given. A `Textarea` fits its text as Blade's does:
  once it shows, as it is typed in, on a key and on a window resize, to its text's height
  (the view's starting height of 1.5rem a row applies only to a textarea not laid out, as it
  compares px to rem). It also fits when its value is set from code, which Blade's misses,
  and its `input` event reaches the parents (Blade's stops it). An invalid textarea's
  `data-slot` is `invalid`, as the page reads Blade's (it writes the attribute twice); an
  unknown `resize` is vertical, where Blade's fails to render.
- **Choices:** a `Checkbox` holds its state as the view's Alpine component does:
  `checked` or `defaultChecked` and `onChange` (React), or `v-model` (Vue), where Blade's
  takes it only from `wire:model` or `x-model`. `indeterminate` draws the dash until a toggle,
  and again each time it changes (a select-all). A click anywhere on it, Space or Enter
  toggles it once. A disabled one does not toggle (Blade's ticks on a click, which reaches
  its wrapper), and Space on a card's own box toggles once (Blade's toggles twice). The
  hidden checkbox is ticked and disabled with it, so a form sends `name=value` (or `on`)
  while it is ticked; Blade's is never ticked, so a form never sends it. The default box is
  named after its label (`aria-labelledby`, Blade's has no name), and `children` (React) or
  the default slot (Vue) stand for the label in every look (Blade draws its slot in the pills
  only). A `CheckboxGroup` keeps the ticked values in the order they were ticked, and hands
  its `variant`, `size`, `disabled`, `invalid` and `indicator` to its boxes, a box's own
  winning; it does not write them on its `<div>` as Blade's does. A card has two tab stops,
  the card and its box, as in Blade.
  A `RadioGroup` takes `value` or `defaultValue` and `onChange` (React), or `v-model` (Vue);
  without one, the first item marked `checked` stands for it, as in Blade. Its radios are
  `hidden` inputs, as in Blade, so Tab goes past the group: it is not reached from the
  keyboard. Two groups with no `name` and the same values share their ids, as Blade's do; a
  click there picks its own group's radio, where Blade's picks the first group's. A
  `RadioItem` puts its class and its other props on its root (Blade drops them), and a parent
  that keeps its value puts the radios back.
  A `Switch` toggles on a click anywhere on it, as Blade's does, but not when disabled; with
  a `name`, a hidden input sends `1` or `0`. Blade's `checked` is its starting state:
  `defaultChecked` here, `checked` being the controlled state in React. It says its change
  through `onChange` or `v-model`, not an `input` event. Its label names it
  (`aria-labelledby`); without a label that id points at nothing, as in Blade.
- **Disclosure:** an `Accordion` opens one item at a time; an `AccordionItem` outside one
  keeps its own state. `trigger` draws the item's trigger and makes its children the
  content, or `AccordionTrigger` and `AccordionContent` go inside it. The panel slides as
  x-collapse slides it, step by step and with the same styles at rest (`display: none`,
  `height: 0px`, `overflow: hidden` and `hidden` shut, `height: auto` once opened); a click in
  the middle of a slide goes on from the height the panel has, as Alpine's does. Opened again
  within two frames of shutting, it shows, where Blade's stays hidden at 0px. Of two
  `expanded` items, the last starts open, as in Blade; the first shuts at once, where Blade's
  slides shut as the page loads. The trigger is `type="button"` (Blade's has no type, so in
  a form it submits it), and a disabled item does nothing (Blade's click shuts the open
  item, and its trigger carries a stray `x-on:disabled($disabled)`). An expanded item is
  open in the server's HTML.
  `Tabs` take `defaultTab`, or `value` with `onChange` (React) or `v-model` (Vue); a tab's
  value is a string or a number, `1` and `"1"` being one tab. Without one, the first trigger
  is chosen once mounted and `onChange` or `v-model` hears it; until then, as in Blade's
  HTML, every panel shows. Blade's chooses nothing for number values without a default (the
  trigger's dataset is a string, its value a number). A panel comes in from the side of its
  trigger (`--nk-tab-dir`) and leaves at once; the first panel shows without its entrance,
  where Blade fades it in. The list's indicator follows the active trigger of its own list
  (a nested list keeps its own), glides to a new tab, keeps up with a resize without a
  glide, and keeps still under reduced motion. The `variant` goes from the tabs to the list
  and the triggers, the list's and a trigger's own winning, else the config's `tabs.variant`
  (as `@aware` reads it). As in Blade, the triggers are each a tab stop, without arrow keys,
  ids or `aria-controls`. Laravel's `tabs.packs.indicators` (null turns the indicator off) has
  no counterpart here. A `Timeline` puts its props on its root (Blade drops them); a
  `TimelineItem` takes an icon from any set.
- **Rating and one-time code:** a `Rating` keeps its note to its step, as the Alpine one
  does: 4.3 is drawn 4 (4.5 with `half`), and with `half` the half of the star under the
  pointer counts (its left half, or its right half right to left). The pointer previews the
  note and its word (a touch does not), a click sets it and the same note again clears it
  unless `clearable` is false; the arrows, Home, End and the digits move it. As in Blade,
  Home, the 0 key and the left arrow still bring it to 0 when `clearable` is false, and the
  up arrow raises it. Read-only (`readOnly` in React, `readonly` in Vue), it draws any note as the
  server does, 4.3 included, the last star cut to 30%, a tie written to even as PHP's
  `NumberFormatter` writes it (4.25 shows 4.2). With `name`, a hidden input holds the
  note; `onChange`, or `v-model` and `change`, hear a new one.
  An `Otp` draws `length` boxes (4), or the `OtpInput` and `OtpSeparator` you give it. A
  typed character moves to the next box and selects it, a refused one empties its box;
  Backspace empties the box, shuts it (the first stays open) and goes back; the arrows move
  between the open boxes, the up arrow to the next one as in Blade; a paste fills the boxes
  from the one pasted in, without its refused characters, and goes to the box after them.
  The boxes past the code wait, disabled, in the server's HTML too. Where it departs from
  Blade: a paste is prevented (Blade lets the browser insert it too, which, in a full code,
  sends the focus one box on); the code reaches a form through one hidden input under
  `name`, the boxes carrying none (Blade names every box, so a form sends one character);
  each box is named "Digit 2 of 6" (Blade's say "of undefined"); the props go on the group
  only (Blade writes them on its wrapper too, so an id shows twice); a refused character
  updates the code (Blade's state keeps it); `length` 0 draws no box (Blade's draws two). A
  code given from outside (`value`, or `v-model`) fills the boxes again.
- **Navigation list:** a `Navlist` holds `NavlistItem`s, `NavlistGroup`s, `NavlistLabel`s and
  `NavlistSeparator`s, with the view's markup and classes. An item with no `active` works
  out whether it is the current page as the view does with the request: its `href`, as
  Laravel's `url()` writes it, against the page's address without its query or trailing
  slash, or any page under `activePattern` ("/orders/*"). On the server and in the first
  render it uses `currentUrl` (on the list or the item; a router passes it); without one it
  compares with the page's address once mounted, so the server's HTML and the hydration
  agree. A `NavlistGroup` with `collapsable` folds its items as x-collapse folds them, its
  label a button with its turning chevron; its four looks are `default`, `compact`,
  `separated` and `card`. In the sidebar (`data-slot="sidebar"`) of a layout marked
  `data-collapsed`, and nowhere else on the page, an item shows its icon only and its label in a tooltip after the kit's
  tooltip delay, at once within the skip window it shares with the other tooltips; the
  sidebar is read on each hover. `collapsible` false draws no tooltip. Where it departs
  from Blade: a group's size reaches its items but its look does not (Blade's `@aware`
  lets a `card`, `compact` or `separated` group replace the list's look, `rail` say, by the
  default one); `navlist.size` in the config reaches the items (Blade's `@aware` default,
  md, comes first); a colour the pack does not know, or an empty one, draws the item
  neutral (Blade's has no look at all); a tooltip goes with its item, and one waiting on
  its delay never comes (Blade's stays in the page, its `x-on:destroy` being no event); the
  item's badge, a `<button>` in an `aria-hidden` span as in Blade, is out of the tab order
  (`tabindex="-1"`; Blade's is one more tab stop, in the link); `collapsable` may change
  after mount. As in Blade, a group sits in the list's `<ul>` without an `<li>`, an item
  draws no children, the list is named "Navigation" (in English, not one of the kit's
  strings) unless `label` names it.
- **App shell:** `Layout` (`with-sidebar-only`, also `sidebar` and any unknown name;
  `with-sidebar-header`, also `full`; `without-sidebar`), `LayoutHeader`, `LayoutMain`,
  `Sidebar` (its `brand` in a `SidebarBrand` row), `SidebarToggle` and `SidebarPush`, with the
  views' markup and classes; `theme` (`contrast`, `muted`, `accent`) and `accentColor` set the
  views' class and variables. The layout keeps the views' state, in three parts. On a
  desktop, a `collapsable` layout folds its sidebar to a rail (`data-collapsed`), and only that
  choice is remembered, in `localStorage` under `_x_collapsedSidebar` as Alpine's `$persist`
  keeps it, so Blade pages and React or Vue pages share it. A tablet opens folded, and
  unfolding it lasts for the page. On a phone the sidebar of any layout, `collapsable` or not,
  is a drawer behind an overlay, shut by the overlay, by Escape, by a link in the sidebar (not
  one in a popover's trigger) or by leaving the phone's width; shut, its links are out of the
  tab order. On a touch screen a tap in the empty room of a sidebar that folds folds or
  unfolds it; a tap on a link or a control does only what it does. There is one button for all
  this wherever there is something to open, and none elsewhere: the header's, the brand row's,
  or, in `with-sidebar-only` on a phone, that of a bar above the page
  (`data-slot="layout-bar"`), which goes when the page has a header or a toggle of its own.
  Each says whether it is open (`aria-expanded`). `useLayout()` gives an app the state, with
  `toggle` and `closeSidebar`. On the server the layout writes the view's script after it,
  word for word: run as the page is read, it marks the rail (the remembered one, or a tablet's)
  and the screen before the framework hydrates, so the first paint is right; hydration does
  not warn (React 18 and 19, Vue 3.5), and the script goes. A page the framework draws itself
  gets no script (React never runs one, Vue would). `scrollToActive` brings the active link
  into view once the list has marked it, after mount too. Where it departs from Blade: the
  header's `brand` and `actions` may be text (Blade's crash unless they are slots); a layout
  without a sidebar keeps no mark of the screen (Blade's keeps what its script wrote, never
  updated). As in Blade: a layout not given `collapsable` does not fold; the toggle is named
  "Toggle sidebar" in English and takes a `tooltip` it does not use; a click in a portal from
  the sidebar is not the sidebar's. In the rail a `Brand` shows its logo, or the first letter
  of its name when it has none.
- **Action buttons:** `ActionButton`, `SplitButton` (with `SplitButtonItem`) and
  `ConfirmMorph`, with the views' markup and classes and their scripts' motion: the label
  morphs letter by letter, the letters kept slide to their new place and the width springs;
  the confirm morph's faces slide the way of the step, its width springs between them and a
  drain counts down the question and the result, held while hovered or while the tab is
  hidden. The views' Livewire methods are callbacks: `onAction`, an action's `onSelect`,
  `onConfirm` and `onUndo`. A promise holds the button pending. On a rejection the action
  button and the split button go back to rest, dispatch the views' `action-error` event and
  call `onActionError`; the confirm morph shows its error face and `Retry` (as its view, it
  dispatches no event). With none, the action button and the split button wait `delay`,
  as the views do on a page with no `$wire`, and the confirm morph is done at once. A split
  button's actions take their labels, an icon and a colour; `swap` puts the one chosen on the
  main half. The confirm morph offers undo when given `onUndo`. The app's own `onClick` on
  the action button and `onKeyDown` on the confirm morph come first, and one that prevents
  the default keeps the event from the component. Where it departs from Blade: the letters
  kept slide as the width springs (the view's slide starts two frames late, so they jump);
  after a swap, the main half runs the action swapped in (Blade's runs its own method);
  Escape on a shut split button reaches the page (Blade's swallows every Escape); the main
  half's name is in the server's HTML (Blade's comes once Alpine runs); the main half keeps
  one icon per action, not one per icon name. As in Blade: "more actions", "Cancelled",
  "Undone" and "is available" are English, not the kit's strings; a split button's slot items
  carry no `--i`, so they come in together; a colour named in the confirm morph's `variant`
  ("warning-soft") gives way to its default colour; the spinner is a `<div>` in a `<span>`.
- **Button groups:** `ExpandingButtonGroup` (with `ExpandingButtonGroupItem`) and
  `ButtonGroup` (with `ButtonGroupItem` and `ButtonGroupAction`), with the views' markup and
  classes and their scripts' motion. The expanding group shows an item's label while it is
  hovered or focused, its width springing; an item's `onSelect` runs it, a promise holds it
  busy, then its `doneLabel` and a check show for `confirmDuration`. In the button group a
  highlight follows the pointer and the keyboard focus and darkens while pressed; an
  item's `confirm` shows a check and is announced for `resetAfter`; an item with `step`
  rolls the number of the item its `reel` names, or morphs that item's text through its
  `values`, and hands the new number to its `onSelect`; the labels of the items with an
  icon fold away when the group runs out of room (`collapseLabels`); the menu behind the
  chevron (`dropdown.items`, then the `ButtonGroupAction`s of `menu`) opens in the body with
  the view's keys. With no items and no menu, the children are drawn as a cluster
  (`attached`, `vertical`). A counter's `content` is its value when drawn and whenever it
  changes; the steps in between are the page's. The app's own handlers come first, and a
  key it prevents is left to it. Where it departs from Blade: in the expanding group, a
  second item done while the first still shows its check puts the first back at rest (the
  view's stays done); the counters do not remember their value once taken off the page (the
  view's script keeps it by key for the whole page). As in Blade: the group's `items` drop
  `step`, `reel`, `min`, `max` and `values`, which work on `ButtonGroupItem`s only; an
  `onSelect` that rejects is not caught; a segment with `aria-disabled` is still reached by
  the arrows; a disabled group's links are still followed; a new text that comes while a
  text's width still moves is lost; `ButtonGroupItem` drops the attributes it is given; the
  expanding group's `success-solid` gives its default colour, its slot items do not take the
  group's colour, and its items with no `id` are all drawn open on the server.
- **AI widgets:** `ThinkingState`, `WebSearch` and `TodoList`, with the views' markup and
  classes and their scripts' timing. The thinking state is a shimmering label, or with
  `reasoning` the steps shown one by one (`revealed`, or `autoPlay` with `delays`) and then
  folded under "Thought for Ns", capped at `maxHeight` with a fade and a scroll; the web
  search lists its `sources`, each pending, loading or done, a done one opening its page in a
  new tab; the to-do list shows each item pending, active or done, with a count and a pie.
  Data that changes after the first drawing goes to the scripts' `sync()`: the props that
  changed and, with a new list, the ones that place it (`done`, `revealed`, `current`), as a
  new render of the view sends them (its `data-live`, which Livewire rewrites); a panel the
  user opened stays open. `onDone` is called, and the `web-search-done` or `todo-list-done`
  event sent from the root, once; the done event names the query shown, and new to-do items
  keep the `current` given with them. A done source with an address is a link to its page
  (a tab stop that Enter opens, `https://` before an address without a scheme); the others
  have no `href`. As in Blade: an item's timers go on after the app passes new data
  (`revealed`, `sources`). Vue follows arrays the app changes in place (`push`, a source's
  `state` set).
- **Data widgets:** `JsonViewer`, `ActivityRings` and `Tree`, with the views' markup and
  classes and their scripts' keys and timing. The JSON viewer draws any value (or JSON text) as a tree:
  `defaultExpandDepth` levels open, a search that opens what holds its hits (Enter for the
  next, Escape to clear, `/` to reach it), long branches in pages of `pageSize`, each row's
  value or path copied, the arrows, Home and End in the tree. New `data` builds the tree
  again; the branches the user opened or shut, the pages shown and the selected row stay
  where their path still is. The activity rings draw up to four goals as rings of ticks, a
  second lap once a goal passes 100%, with a legend that focuses a goal and the days to
  choose from (`onDayChange`, `onFocusChange`, and the `activity-rings-day` and
  `activity-rings-focus` events); the legend, the days and the figures are drawn once in
  the page, as the view's script draws them, since the numbers are written in the browser's
  own way. The tree opens its folders (`expandAll` for all at first), selects rows
  (`selectable`, `multiSelect` with Control or Command) and moves a row dragged before, after
  or into a folder (`onSelect`, `onMove`, and the `tree:select` and `tree:move` events from
  the row, with the items as they are after the move); new `items` keep the folders open and
  the rows selected, by id, and the app's own items are never changed in place. As in Blade:
  its rows have no tab stop and no keys, and its strings ("File tree", "Collapse", "Expand")
  are English. Where they part from Blade, on purpose: the JSON viewer draws a key with a `.` or
  a `[` beside the key whose path it repeats (Blade draws one of them), Enter and Space on
  "Show more" or on the path bar's copy press the button (Blade's keys shut the selected row
  instead), and a JSON text's `{}` stays an object (PHP makes it an empty list); a goal
  pointed at dims the other rings too (Blade's rings dim only while they move); the tree draws
  the code and plain file icons (Blade's nested `x-if` draws only the image one), refuses to
  drop a folder into its own branch (Blade loses the folder), keeps a folder's files when it
  is moved with `onlyFolders` (Blade's are lost), tells the app of a drop once (Blade, given
  a `wireModel`, sends the items to Livewire three times) and keeps an `id` given (Blade
  writes its random one first); new `metrics` and `days` reach the rings and new `items` the
  tree, where Blade takes them once (the rings' `day`, `focused` and `label` are read once, as
  in Blade).
- **Form widgets:** `NumberField` and `TimeDial`, with the views' markup and classes and their
  scripts' keys and timing. The number field steps with its buttons (held, they repeat
  faster and faster), the arrows (Shift for `largeStep`, ten steps by default), Page Up and
  Down, Home and End; a typed number is kept to `min` and `max` on Enter or blur, Escape
  drops it, and `scrub` lets the label be dragged sideways. Its digits roll as the script
  rolls them, a refusal at a limit shakes the figure (or, with reduced motion, tints it) and
  shows "Max 5 guests" for a moment beside the label. It takes `value` and `onChange` (React)
  or `v-model` (Vue), and `name` for a form. The time dial holds UTC minutes from midnight on
  a 24 hour face, noon at the top: dragged (it coasts on when let go quickly), stepped by
  15 minutes with the arrows or an hour with Page Up and Down, Home and End for the home
  city's midnight and 23:45. Up to five `cities` sit around it with their time, office hours
  (`workingHours`) light them, a row makes a city home (`onHomeChange`), "Find overlap" goes to
  the time most of them are at work within `min` and `max`, and "Reset" back; the
  `time-dial-change` and `time-dial-home` events go out from the root as the view sends them.
  As in Blade: the dial's weekday is written in the browser's language (so it is drawn once
  mounted, never on the server), its hour marks
  ("Noon", "6 PM") and the hint's limit ("Max $20" for a field showing $20.00) are as the view
  writes them, a field's `danger-solid` keeps the configured colour (the view's split of the
  colour from the variant never wins), and a step written "1.50" shows two decimals until the
  page runs, then one, as the script counts them. Where they part from Blade, on purpose:
  the app's value is kept to the field's `min`, `max` and decimals (Blade does this for
  Livewire only), the app hears the user's changes and never its own value back, the dial's
  value reaches the app when it changes (the event still goes out each time), its hidden
  input holds the value the app gives too (Blade's keeps the user's last), and new limits,
  steps, words, cities and hours reach both, where Blade reads them once.
- **Rule builder:** `RuleBuilder`, with the views' markup and classes and their script's
  gestures. WHEN holds rules (a field, an operator and a value: text, a number, a date, a
  choice, several choices as chips, or a free list typed or pasted) and groups of rules joined
  by "and" or "or" (`combinators`), nested down to `maxDepth`; THEN holds the actions to run if
  they hold and if they do not, each with its params (`then={false}` leaves it out). Rows
  reorder by drag among their siblings, a `locked` rule or group stays as given, and `name`
  writes the value as JSON in a hidden input. It takes `value` and `onChange` (React) or
  `v-model` (Vue), and sends the view's `rule-builder-changed` event from the root. The value
  is the view's, ids and all: a value without ids gets them, made from the instance's id, so
  the server and the browser make the same ones, and never one the value already holds. As in Blade: a group says "Group · 1
  conditions", a dragged row keeps its ring until it is dropped or let go, a paste into a free
  list drops what was typed in it, and `shadow` is read and drawn nowhere. As in Blade, each
  value the app gives is drawn, the app hears each change the user makes once and never its
  own value back, a press on a second menu's button opens that menu, values alike (1 and "1")
  each get a chip, and an empty builder takes a rule and a group it adds takes conditions.
  Where it parts from Blade, on purpose: new fields, actions and settings reach it, where
  Blade reads them once.
- **Date reel:** `DateReel`, with the view's markup and classes and its script's reels: days,
  hours and minutes (`mode="datetime"`), months, dates and years (`date`) or the time alone
  (`time`), in 12 or 24 hours (`hourCycle`) and steps of `minuteStep`, each reel flicked (it
  spins on and a spring lands it), dragged, scrolled, tapped above or below its middle, or
  stepped with the arrows, Page Up and Down, Home and End and typed digits or letters.
  "Today", "Tomorrow" and "In 4 days" count from `today`, the reels stay between `min` and
  `max`, quick picks (`presets`, or this evening, tomorrow and Monday) spin every reel to
  theirs, and `confirm` adds the view's "Schedule" button (`onConfirm`). The value is a local
  `YYYY-MM-DDTHH:mm` string: `value` and `onChange` (React) or `v-model` (Vue), and `name` for
  a form; the `date-reel-change` and `date-reel-confirm` events go out from the root as the
  view sends them. As in Blade: the reels are built in the browser (the server draws the view's
  empty stage), the entrance plays once in view, and the dates are written in the provider's
  `locale`. As the view does: with no `today` the days count from the browser's; the app's
  value (`value` and `onChange`, `v-model`, the view's x-model or wire:model) turns the reels,
  once mounted and each time it changes, and is not sent back, even where the reels hold it only
  as near as they can (off the step, past an end: the form then holds the nearest); a quick
  pick is sent once, when every reel is in place; quick picks with the same label are each drawn; an entry that went past a reel's end is drawn again when
  it comes back; a spin the tab or the page hides lands where it was going, and that is the
  value. Where it parts from Blade, on purpose: new settings reach the reels, which keep their
  value and their focus (in `time` mode the value is its time on today's day, as the view reads
  it: a switch to `time` and back keeps the time, not the day), and new words around them (`title`, `confirm`, `presets`, `label`)
  leave them as they are, a quick pick on its way too (the view reads its props once). A value
  is YYYY-MM-DD, with H:mm or not, or H:mm alone (today's: the browser's day, where the view's
  `value` takes the server's), read as PHP's `date_create()` reads it; the other things it reads
  ("tomorrow 10:00", "1830") are the server's.
- **Mention input:** `MentionInput`, with the view's markup and classes and its script's field:
  a textarea as tall as its text (`minRows` to `maxRows`) where `@` lists `people` and `#`
  `channels` at the caret (`maxSuggestions`, `placement`), ranked as the view ranks them; the
  arrows, Enter or Tab, or a press choose one, Escape shuts the list, and a chosen name is one
  token, tinted in the mirror behind the field, that Backspace, Delete and the arrows take or
  step over whole. The text is `value` and `onChange` (React, with its mentions) or `v-model`
  and `v-model:mentions` (Vue); `mentions` gives the ones it starts with; `name` adds a hidden
  `{name}_mentions` holding the text with `<@id>` and `<#id>`; `submitOnEnter` sends it
  (`onSubmit`, the view's Livewire `method`) and empties the field; `onMentionAdd`; the
  `mention-add` and `mention-submit` events go out from the root as the view sends them. As in
  Blade: the server writes the text in the field and leaves the mirror empty; the words
  ("People", "Channels", "No matches", "members") are the view's, in English, "1 members"
  included. As the view now does, the app's text keeps the mentions it still reads, at their
  new places, and is not sent back; mentions that do not read as their token (`@Name`,
  `#name`) where they stand are left out; the list shuts when the user presses outside or the
  focus goes elsewhere; two people or channels with the same `id` are both listed; a chosen
  channel's list fades out as channels; and an option turns active under a moving pointer, not
  when the list brings it under a still one. Where it parts from Blade, on purpose: new lists
  and settings reach an open list, its text, caret and choice kept (the view reads them once).
  Its list grows out of the field (see Popup motion) and is placed as the view places it, in its
  `$nextTick`: as the list's transition starts, once its second classes are on, then a task
  after each keystroke.
- **Theme switcher:** `ThemeSwitcher`, with the views' markup and classes: a dropdown of
  light, dark and system (`variant` `dropdown`, the default), the three side by side
  (`stacked`), one button that turns the page over (`inline`), or a cord hung from the top of
  the page to pull, press or take with Enter (`pullcord`; `embedded` hangs it in its parent,
  `noEntrance` leaves out its drop-in, `gravity`, `damping`, `iterations` and `stretchMax` its
  rope, `ariaLabel` its knob's name). `lightIcon`, `darkIcon` and `systemIcon` take any icon;
  the default ones are Heroicons' sun, moon and computer-desktop in `iconVariant` (mini, the
  default, outline, solid or micro; the inline toggle's are outline). The page's theme is the
  kit's: `localStorage` `theme`, the `dark` class and `color-scheme` on `<html>`, the
  `theme-changed` event, the system's scheme followed in `system`. It changes through the
  kit's View Transition (`animation`: circle, the default, blur-circle, qr-scan, polygon,
  polygon-gradient, gif or none; not the cord's), grown from what was pressed, the switcher
  already drawn in its new state in the new page, as on a Blade page; with reduced motion, or
  no View Transitions, it changes at once. `useTheme()` reads it (React: `stored` and
  `current`, null until the page is read, with `isLight`, `isDark`, `isSystem`,
  `isResolvedToLight` and `isResolvedToDark`; Vue: `state` and `marks`, refs holding the
  same) and `themeStore()` sets it from code (`light()`, `dark()`, `system()`, `toggle()`,
  `configure()` as `$theme.configure`); the same store on the page whatever reads it. The
  stored theme is drawn on `<html>` once a switcher or `useTheme()` mounts: a page with
  neither calls `themeStore().install()` once, at its root (the kit's script does it on every
  Blade page). A page that also runs the kit's own script (a Blade layout around the app) has
  two of them: each draws `<html>` and stores the choice, but neither hears the other's. A
  menu item can shut its dropdown with `useDropdownClose()` (Vue: the `menu` slot's `close`).
  As in Blade: on the server the theme is not read, so nothing is marked (the inline toggle's
  two buttons both hidden, the cord at rest) until the browser reads it; the words ("Theme",
  "light", "dark", "system", "Pull the cord") are the views', in English; "Activate light
  theme" and the like are the kit's strings, translated; the dropdown's trigger says
  `aria-expanded="false"` open or shut and points `aria-controls` at a `theme-menu` that does
  not exist, and its `<label>` labels nothing (the view's markup, drawn as it is); after a
  Livewire navigation the stored theme is drawn on `<html>` again and the switchers keep the
  theme they had (Blade's `$theme` does the same: they differ only if another tab changed
  it). Where it parts from Blade, on purpose: its props reach its root (Blade drops the
  view's attributes); the buttons are named "Activate light theme" and the like from the
  server on (Blade's are named after their icon, "Sun", until Alpine binds the kit's string);
  new cord settings restart the rope (the view reads them once). Two timings differ, found in
  Chromium: the page hears `theme-changed` once when the first switcher mounts (a Blade page
  hears it twice, at the kit's import and as Alpine starts), and the inline toggle's new
  button is in the new page as the browser takes it (Blade's `x-show` swaps the two a frame
  later, so for that frame its new page shows the old icon in the circle's first pixels).
  Everything else in the transition is the same: the style put on the page, the keyframes,
  the timing, the origin, and the frame at 160 ms of each animation.
- **Orb and preloader:** `Orb`, the kit's "thinking" orb. With no `variant`, dots on a
  canvas in one of six geometries chosen by `state` (working, searching, the default,
  solving, listening, composing or shaping; an unknown one draws the globe), in the text
  colour (`color`: foreground, muted, primary and the rest), read again each frame so it
  follows the theme, at `size` px (64) and `speed` (1; a word, as in Blade, is 1). The
  geometries are the kit's own code (`packages/laravel/resources/js/features/media/orb-modes.ts`), drawn frame
  for frame as the kit's script draws them, on a canvas of 80 by 80 at the screen's pixel
  ratio (2 at most); with motion reduced, one still frame, painted again when its ink changes
  (Blade's is not: see below). With a `variant` (S1 to S5, B1 to
  B5, C1 to C5, G1 to G5, M1 to M5), the CSS orb, its nodes placed as the view's PHP places
  them, named by `label` (the variant's own name by default, "Thinking…" and the like),
  with its name beside it with `pill`. `Button` takes `loadingIndicator="orb"`, with
  `orbVariant` (S3), `orbSize` (the button's icon size) and `orbColor` (current), as in Blade.
  `Preloader`, the page's boot overlay: the kit's mark (the default `indicator`, with `logo`,
  or `logoLight` and `logoDark`, and `brand`), an orb (`orbState`, `orbSize`), a spinner
  (`spinnerVariant`) or none, and a `label` ("Loading…", translated; "" for none). It shows
  at once and fades out once the page is read, `minDuration` ms at the least (400), then
  leaves the page (`overlay`, the default, over the whole page at `zIndex`); in place
  (`overlay={false}`) it stays, hidden. `autoHide={false}` leaves it to the page:
  `window.NeuraKitPreloader.hide()` and `.show()` drive it, as on a Blade page; its fade
  takes Alpine's frames (its "to" classes two frames after the first ones, a show again the
  frame after). On the server the canvas is drawn empty, as Blade's is until its script runs,
  and the preloader shows. Where they part from Blade, on purpose (three Blade bugs,
  reported): with motion reduced, the orb's one frame is painted again once the page's
  classes or its own change its ink (Blade's keeps the old ink, so its dots stay dark on a
  page turned dark: the kit's CSS gives every change 0.01 ms of transition under reduced
  motion, and the orb reads its ink two frames on, once that is over; it looks at `<html>`'s
  class, style and `data-theme` and at its own class and style, so a colour changed on an
  element in between is not seen); once the page has
  shown the preloader again, the boot's last timer (2.5 s) no longer hides it; and a `show()`
  within 350 ms of a `hide()` keeps it on the page (Blade's removes it anyway). In the tests,
  Alpine takes the fade's classes off and hides the overlay in two steps of one task, which
  no browser paints apart; the components do both at once. Compared in Chromium, light and
  dark: the canvases' pixels after 0, 1, 10 and 100 frames, motion reduced too, the CSS
  orbs' 446 nodes held at three times, the button's orbs, and the fade frame by frame (it
  starts on the same frame, measured in real time) are the same.
- **Signature pad:** `SignaturePad`, a pad to sign with a mouse, a pen (its pressure read)
  or a finger: each stroke smoothed and drawn as a filled outline, as the view's script draws
  it, from the kit's own code (`packages/laravel/resources/js/features/forms/signature-geometry.ts`), in black,
  blue or violet ink (`ink`) with a fine, medium or bold nib (`nib`), picked in the toolbar,
  whose highlight glides to the choice. Undo and redo (60 steps; Ctrl or Cmd with Z, Shift Z
  or Y), clear with its wipe (Delete or Backspace on the pad), replay in the strokes' own time
  (sped up to 3.2 s at the most; Escape stops it), and PNG and SVG files in print inks, named after
  `fileName` made safe as the view makes it (`signature`). `signer` writes a name under the
  line, `hint` the words on the empty pad ("Sign here"), `label` names the pad, `name` the
  hidden field that sends the SVG with a form, `id` the note that tells the keys (`<id>-note`,
  the pad's description; the pad itself takes no `id`, as in Blade); `size`, `variant`,
  `color`, `rounded` and `shadow` give its look, as in Blade. Each change calls `onChange`
  with the SVG and `onSignatureChange` with `{ svg, strokes }`, and the page hears the view's
  `signature-change` event. `value` (Vue: `v-model`) fills the hidden field, as the view's
  `x-modelable` does: it draws nothing, and the pad's strokes stay. A new `ink` or `nib` is
  picked without a word, its highlight gliding to it; new words, `disabled` and `fileName`
  are taken as they come. A PNG asked for still downloads if the pad leaves the page first.
  Where it parts from Blade, on purpose: a pad taken off the page during its wipe stops there
  (Blade's clears it anyway and sends `signature-change`, and `$wire.set`). Kept as Blade does
  them, reported: a disabled pad still takes a click on an ink or a nib and says so (its
  arrows do nothing); `disabled="false"` disables, as PHP casts it; a compound `variant`
  (`danger-solid`) keeps the configured colour unless `color=""`; a cancelled pointer keeps
  its stroke, as a release does. Alpine runs together every `$nextTick` callback asked for
  before the first one runs (a timer later), so a pick made before the last one's words are
  said, in the same task or a click that beats that timer, leaves them unsaid: only the last
  pick is said, by the components too. Compared
  in Chromium, light and dark, motion reduced too: two strokes drawn with the mouse, the ink
  and nib picked (a moment apart, so that each is said), the replay after 1, 6, 16, 36 and
  436 frames, the files once it is over (names and bytes),
  the wipe's keyframes and timing, the words said, the keys and the focus are the same, and
  so are the pixels at rest and inked (Blade's first paint leaves a rounded corner's edge one
  level off on a few pixels now and then, which its next paint puts right).
- **Composer:** `Composer`, a textarea as tall as its text up to `maxRows` lines (8), with
  the view's `header`, `tools`, `submit` and `actions` slots (React: props), `inline` for one
  row, and Enter to send (`submitOnEnter`, Shift Enter for a new line, nothing while an input
  method composes): the page hears the view's `composer-submit` from the textarea, and
  `onComposerSubmit` gets the text. The hint fades in once there is text, with Alpine's
  150 ms opacity transition. `placeholder`, `name`, `id`, `rows`, `disabled` and `autofocus`
  (React: `autoFocus`) are the view's; `value` and `onChange` (Vue: `v-model`) or
  `defaultValue` hold the text. Text values are read as PHP reads them: `submitOnEnter`
  "true", "1", "on" or "yes" sends and any other word does not, `disabled="false"` and
  `autofocus="false"` are on, a `rows` that is not a number stays on the textarea as given.
  Where it parts from Blade, on purpose: text set by the app fits the textarea and shows or
  hides the hint, and Enter sends what the textarea holds, so nothing once the app has
  emptied it (Blade's x-model leaves the height and the hint as they were, and Enter sends
  the empty text); a key the app refuses (its value kept) leaves the height and the hint as
  the text it keeps; `defaultValue` is the textarea's own text, drawn on the server too; a
  key on a composer taken off the page does nothing. Kept as Blade does them, reported: a `maxRows` that is
  not a number is 0, which leaves the textarea at its `min-height`. Compared in Chromium, its
  full and inline layouts: typed, past four rows, Enter, Shift Enter and emptied, the
  heights, the hint's frames, what the page hears and the pixels are the same.
- **Image gallery:** `ImageGallery`, a grid of `images` (`url`, `photo` or `src`, with `alt`
  or `caption`) in `columns` (2 to 6, as the view's `match` reads them: `"3"` as text falls
  to the default, five) with `gap` and `aspectRatio`; a picture opens the viewer, which goes
  to the body as the view teleports it, fading in as its picture zooms in. Its buttons, the
  arrows (`keyboardNavigation`) and the page's `image-gallery-next` and `image-gallery-prev`
  step through the pictures, round at either end; Escape or a click on the viewer shuts it.
  The viewer is held as `x-trap.inert.noscroll` holds it: the page's scroll locked (its
  scrollbar's width given back as padding), the focus on its first button 15 ms later and
  kept inside (Tab and Shift Tab go round its two buttons), the rest of the page hidden from
  screen readers once its fade's "to" classes are on (Alpine holds its `$nextTick` until
  then), and all of it undone when it shuts or leaves the page,
  the focus going back where it was. Where it parts from Blade, on purpose: with the keys
  off the viewer's buttons still step (Blade's only send the page's events, which it then
  does not hear: dead); a viewer shut within those 15 ms lets the page go (Blade's trap still
  comes on, hiding the page from screen readers and holding Tab); a picture opened within
  300 ms of a shut keeps its picture (Blade's is nulled by the shut: an empty viewer, when
  clicked after its 240 ms fade, or after an Escape meant for anything else on the page,
  which shuts the gallery's shut viewer all the same). Kept as Blade does them, reported: the arrows and the page's events step every
  gallery on the page, shut ones too, and a button sends them, so it steps every gallery
  whose keys are on. On the server the viewer is not drawn: it comes with the page.
  Compared in Chromium: the grid, the viewer opened, Tab round its buttons, Next, the
  arrows, Escape and the backdrop, the transitions' classes frame by frame, the scroll's lock
  (10 px with the scrollbars shown), what is hidden, the focus and the pixels are the same.
- **Color picker:** `ColorPicker`, a field that reads a Tailwind token (`red-500`, or
  `bg-red-500`), a hex (`#EF4444`, `ef4444` or a short `#EF4`) or an `rgb()` (`rgba()` too),
  its swatch beside it. Its swatch button or a focus in the field opens the palette under it
  (the view's 130 Tailwind colors, or `colors`, each a `token` and a `hex`), searched by token
  or hex, with the view's French words ("Rechercher (token ou hex)…", "Effacer"); a color
  picked fills the field and shuts it, "Effacer" empties it, a click outside shuts it. What it
  holds is a hex: `onChange` (Vue: `v-model`) gets it, and a hidden input sends it under `name`
  (drawn too when the app holds the value, as for the view's x-model and wire:model). `label`,
  `hint`, `leftIcon` (Vue: the prop or the `leftIcon` slot), `placeholder`, `disabled`,
  `size`, `rounded`, `shadow`, `popupVariant`, `popupSize` and `popupAlign` are the view's;
  `value` (Vue: `modelValue`) or `defaultValue` gives the color. Where it parts from Blade, on
  purpose: a short hex typed stays short in the field (Blade writes `#EF4` out as `#EEFF44` as
  it is typed, so a six-digit hex cannot be typed); a disabled picker shows its value (Blade's
  shows nothing); the hidden input holds the value from the start (Blade's is empty until a
  change, so a form sent untouched sends nothing); a color of `colors` with no token can be
  picked (Blade's does nothing); a change is sent once (Blade's input and change events, and
  its `$wire.set`, go out twice); the value the app gives is read, and its changes (Blade's
  x-model is never read: the field shows the view's `value`); its listener on the page goes
  with it (Blade's stays). Kept as Blade does them, reported: what is typed is trimmed as it
  is typed, so a space typed last goes (an `rgb()` keeps its spaces once it reads); the
  palette's search is not focused when it opens; a color with no token is titled
  "undefined #00ff88". Compared in Chromium: opened, searched, picked, an `rgb()` typed, a
  focus in the field and a click outside, the panel, the field, its swatch and the palette's
  scroll frame by frame, the focus and the pixels are the same.
- **Phone input:** `PhoneInput`, a country button (its flag and dial code) beside a number
  field that formats the number as it is typed in the country's pattern, drops its national
  prefix (France's leading 0) and, on blur, says whether it is too short, too long, not a
  number of the country or valid, the message sliding in as the view's `x-transition` slides
  it. The button opens the countries (the preferred ones first, `defaultCountry` picked), with
  a search by name, code or dial code that takes the focus, the arrows, Enter and Escape; a
  country picked gives the field back the focus. What it holds is the full number
  (+33612345678): `onChange` (Vue: `v-model`) gets it, and a hidden input sends it under
  `name`. `placeholder`, `defaultCountry`, `preferredCountries`, `onlyCountries`,
  `excludeCountries`, `showFlags`, `showDialCode`, `searchable`, `searchPlaceholder`,
  `disabled`, `invalid`, `size`, `rounded`, `shadow`, `autoFormat` and `validateOnBlur` are the
  view's; `value` (Vue: `modelValue`) or `defaultValue` gives the number. The search's
  placeholder and "No countries found" go through the kit's strings as the view's `__()`
  does. Where it parts from Blade, on purpose: each key is formatted as it comes
  (Blade formats it a task later, in a `$nextTick`, so each key shows unformatted for a
  frame: "6 123", then "6 12 3"); `placeholder` shows (Blade's script always puts the
  country's example in its place); the app emptying its number empties the
  field (Blade's keeps it); a number the app gives keeps the country picked when it shares its
  dial code (Blade's takes the first by name, so +1 is Canada); a search of spaces is no search
  (Blade's then hides the preferred countries); a new search starts its highlight at the top,
  and the arrows over no country leave it be (Blade's keeps a highlight past the list, and it
  is NaN once the list was empty, the arrows then dead). Kept as Blade does them, reported:
  the messages are English, not the kit's strings; another country does not format the
  number again (it is checked again, for the new country); the list does not scroll to the
  highlight. Compared in Chromium: typed, blurred, opened, searched, the arrows, Escape, a
  country picked and a number too short, the panel, the field (but for Blade's unformatted
  frames), the message's frames, the focus and the pixels are the same (the flags are boxes
  in the test's Chromium, which has no emoji font, in all three).
- **Autocomplete:** `Autocomplete` with `AutocompleteOption`s (`value` and `label`), a field
  (the kit's `Input`) whose options are filtered by label or value as it is typed, after
  `debounce` ms (300) and from `minChars` letters (1), the list opening under it as the view's
  popup opens, "no results found" when nothing matches. The arrows walk it (round the ends),
  Enter or a click picks, Escape shuts it; the field leaves 250 ms after a blur, its text back
  to the label picked. What it holds is the value picked: `onChange` (Vue: `v-model`) hears
  each pick and each clear (null), and a hidden input sends it under `name`. `placeholder`,
  `clearable`, `disabled`, `invalid`, `leftIcon`, `rightIcon`, `size`, `minChars` and
  `debounce` are the view's; `value` (Vue: `modelValue`) or `defaultValue` gives the value.
  Where it parts from Blade, on purpose: its options follow the slot (Blade reads them once,
  a tick after it loads); the app's value is followed as it changes (Blade reads its x-model
  once); only a pick or a clear reaches the app, and nothing as it loads (Blade's x-model
  hears the field's input events, so the app's value holds what is typed until a pick, and
  it sends the value it read back to `$wire`); back in the field within the blur's 250 ms,
  the text and the list stay (Blade's timer runs on and empties the field under the focus);
  a blur drops the debounce (Blade's list opens after the field has gone); Escape shuts the
  list when it found nothing (Blade's returns before it reads the key); the highlight is
  scrolled into view (Blade's search for it starts from the field and finds nothing, so the
  list never scrolls); its timers go with it. Kept as Blade does them, reported: `label` is
  taken and not drawn; its own clear button is drawn without `clearable` too, and with
  `clearable` beside the field's, which empties the text but keeps the value; the field is
  named `search` and carries `inputid` and `displayname` as attributes. On the server its
  field is empty until the options are read in the browser, as Blade's is until Alpine runs.
  Compared in Chromium: typed, listed, walked to the end and round, Enter, a click, the clear
  button, nothing found, the panel, the field, the hidden input, the highlight, the focus and
  the pixels are the same; Escape on nothing found and the list's scroll part on purpose.
- **Tags input:** `TagsInput`, a field that makes a tag of what is typed when Enter, a split
  key (`splitKeys`: space, comma, semicolon) or the blur (`createOnBlur`) sends it, and of
  each part of a paste (`createOnPaste`); each is checked against `minTagLength`,
  `maxTagLength`, `allowedChars` (a pattern), `blockedWords`, twins (`allowDuplicates`),
  `maxTags` and, without `allowCustom`, the `suggestions`, its message shown 3 s. Up to five
  suggestions open under the field as the view's `x-transition` opens them, walked with the
  arrows and taken with Enter or a click; Backspace in an empty field removes the last tag;
  the tags are removed, cleared (the trash button) and dragged into place, sorted with
  `sortTags` and `sortDirection`; the counter shows how many of `maxTags`, with `suffix`.
  `onChange` (Vue: `v-model`) hears the tags each time they change; `value` (Vue:
  `modelValue`, one value is one tag) or `defaultValue` gives them. `tagColor`, `tagVariant`,
  `showCounter`, `showClearAll`, the messages, `ariaLabel`, `size`, `rounded` and `shadow` are
  the view's; its props reach its inner box, where the view puts its attributes. Where it
  parts from Blade, on purpose: the app's tags are read and each change sent (Blade's x-model
  lands on its inner box, where the script never looks); sorted tags reach the app, and
  nothing is sent back as it loads (Blade's sort is taken for a sync, so a tag added out of
  order is never sent, and it sends the tags it read back to `$wire`); a suggestion taken
  with the mouse adds itself alone, the field keeping the focus (Blade's press blurs the
  field first, which adds what was typed, and a click held past the list's 75 ms leave adds
  only that); once a tag is sent with Enter or a split key the suggestions are looked up
  again, and the arrows walk them only while they show (Blade's stay open for the old text);
  a paste ending in a split key makes a tag of each part (Blade's makes one tag of it all),
  and with `createOnPaste` off the text stays text; a tag dropped on itself or outside the
  list is let go (Blade's stays faded); each message is shown its 3 s (Blade's first timer
  clears a second message early); its timers go with it. Kept as Blade does them, reported:
  a pasted part it refuses is lost; only predefined tags are matched by case, twins are not;
  the message's id is `error-message` on every tags input; `name` names no field;
  `emptyMessage`, `persist`, `persistKey` and `ariaDescription` are not used. Compared in
  Chromium: typed, sent with Enter and a comma, suggested and walked, a twin and its
  message, a tag removed, one dragged onto another and all cleared, the tags, the counter,
  the suggestions' frames, the message, the focus and the pixels are the same, but for the
  stale suggestions and the click that Blade gets wrong (Blade's open suggestions differ from
  one run to the next by a few pixels at their edge; the packages' match one of them, every
  run).
- **Calendar:** `Calendar`, one to four `months` of days in the page: one day, several
  (`multiple`) or a From – To `range`, picked with the mouse or walked with the arrows,
  Home, End, Page Up and Page Down, inside `minDate` and `maxDate`, less `disabledDates` and
  `disabledDaysOfWeek`. The discs glide to what is picked and the tint follows the pointer,
  as the view's do. `presets` ({ label: a day, or [start, end] }), `captionLayout="dropdown"`
  (month and year menus, `fromYear`, `toYear`), `showToday`, `showReset`, `showOutsideDays`,
  `firstDayOfWeek`, `locale`, `dayLabels` (a price under a day) and `events` (a dot) are the
  view's. `natural` adds a field that takes a date in plain words, French or English
  (`naturalPlaceholder`; `naturalTime` for a time too). Days are `YYYY-MM-DD`: a string, an
  array, or `{ start, end }`; `value` (Vue: `v-model`) or `defaultValue` gives them, and
  `onChange` hears a pick that changes them. `onSelect(value, dates)` (Vue: `select`) and the
  page's `date-selected` event come with every pick, `onTimeSelect` (Vue: `timeSelect`) and
  `time-selected` with a time written. With `name` a form gets the view's hidden inputs
  (`name`, `name[start]` and `name[end]`, `name[]`). `footer` (Vue: a slot) is a node, or a
  function given the `value`, its `selectedEvents` and `eventsFor(date)`; `aside` sits beside
  the months. The months are drawn once mounted, in the browser's own day and language, over
  the view's skeleton: the server writes the hidden inputs and the skeleton.
  The keys go on past the days that can't be picked and stay inside the bounds, Page Up and
  Page Down keep to the month asked for (31 May goes to 30 April), the one day Tab reaches
  can be picked, Today shows today without picking it when it can't be, and the focus stays
  in the calendar when its months are drawn anew: the Blade view, put right with this port,
  does the same.
  Where it parts from Blade, on purpose: the app is not sent its own value back, written as
  days (Blade sends `2026-03-04` for `2026-03-04T10:00`, and `''` for `null`); the arrows
  are announced disabled when they are (Blade's `aria-disabled` stays `false`, as on every
  button whose `disabled` Alpine binds); and the discs follow a `firstDayOfWeek` that
  changes.
  In Chromium, light and dark: days hovered, pressed, picked, walked with the keys and
  written in words, a range over two months, several days, the menus, the presets, Today,
  Reset and a value from the app; what is drawn, what is animated and the pixels are the
  same. (Before the page is painted whole again, a dozen pixels at the arrows' edge can
  differ by up to 6 levels of 255, in Blade against itself too: what Chromium last painted
  there.)
- **Time picker:** `TimePicker`, a read-only field that opens the time columns under it,
  and `TimePickerColumns`, the columns alone: an hour list, a minute list (every
  `minuteStep` minutes, 5 by default) and, on a 12-hour clock, AM / PM, each picked with the
  mouse or walked with the arrows, Home and End, the selection brought into view when the
  time comes from outside. A minute picked first takes the current hour, and AM / PM picked
  first noon or midnight, as the view does. `hourCycle` is 12 or 24, or the `locale`'s own (`en` by default); the times
  are written in the `locale`'s words. With `range` a row is From – To, a start moved
  keeping the length, up to `max`; with `multiple` rows are added (`addLabel`) and removed;
  `min` and `max` grey out the times outside. Times are 24-hour `HH:mm` whatever the clock
  shown (`HH:mm:ss` and `9:00` are read): a string, `{ start, end }` (other keys of a slot,
  a weekday or an id, are kept), or an array of either. `onChange` (Vue: `v-model`) hears the
  value when a pick changes it; `value` (Vue: `modelValue`) or `defaultValue` gives it; with
  `name` a form gets hidden inputs as the view posts them (`name`, `name[start]` and
  `name[end]`, `name[]`, `name[0][start]`). The columns' `onSelect` (Vue: `select`) and the
  page's `time-selected` event come with every pick, the same time again too. `placeholder`,
  `disabled`, `invalid`, `size`, `rounded` and `shadow` are the view's (`invalid` is the field's
  error look, which Blade reads from the session's errors under `name`). The rows and the
  lists are drawn once mounted, as Alpine draws them: the server writes the hidden inputs of
  a time or a range (those of several come with their rows).
  Where it parts from Blade, on purpose: a slot added and not timed yet is neither sent nor
  posted (Blade sends it, `''` or a slot of nulls, when another row is removed meanwhile,
  then drops the row when it closes: the app keeps a time the picker no longer shows); a
  range's start can't be picked past its end while it has no start (Blade's From column
  offers every hour, for 19:00 – 18:00); the Add and Remove buttons are announced disabled
  only when they are (the button view writes `aria-disabled="true"` for any `:disabled`, so a
  screen reader, or a test tool, takes Blade's for disabled); Escape in the panel puts the
  focus back on the row's field, and in a slot just added, which goes, on Add (Blade hides or
  removes what has it, and the focus falls to the page); the app's class reaches the picker (the view
  drops it). Kept as Blade does them, reported: Enter or the down arrow on an open field
  shuts it; the columns' `x-model` reaches no app when it is named like one of their own
  fields (`time`, `step`, `locale`, …). Compared in Chromium, the clock held at 10: a time opened,
  centred, picked and walked with the keys, Escape, a click outside, a range's end and start
  moved, a slot added, timed and removed, the app's value changed, the columns alone, the
  fields, the hidden inputs, the lists' scroll, the focus, the panel's motion frame for frame
  and the pixels are the same, but for the untimed slot Blade posts and the focus Blade drops
  on Escape (the range's field, just focused, differs at its top corners by up to 4 grey
  levels in 3 of 16 React shots).
- **Date picker:** `DatePicker`, a read-only field that opens a calendar under it: one day,
  several (`multiple`) or a From – To `range`, inside `minDate` and `maxDate`, less
  `disabledDates`. With `time`, the hour, minute and AM / PM lists stand beside the months
  (`hourCycle`, `minuteStep`, `defaultTime`), and a bound written `YYYY-MM-DDTHH:mm` cuts that
  day's hours; with `natural`, a field takes the date in plain words. A single day shuts the
  panel, the others leave it open. `value` holds `YYYY-MM-DD`, `YYYY-MM-DDTHH:mm` with `time`,
  `{ start, end }` or a list, and `name` posts it. Unlike the view, Enter and the down arrow
  open it from its field, which has the focus again when it shuts.
- **Recurrence:** `Recurrence`, an editor for a repetition: every day, week, month or year,
  every n of them, on which days, at what time, until when or how many times, with its sentence
  and its next dates beside it. `natural` takes the rule in plain words ("every 2 weeks on
  tuesday at 9am"), under which `suggestions` are offered. The value is one RRULE (RFC 5545)
  without DTSTART: the series starts on `start`, today by default. An empty value takes the
  start's weekday, and the app is told; with `optional` it means no repetition. A rule the app
  gives stays as it is written until the user changes it.
- **Select:** `Select` with `SelectOption`s (`value` and `label`, an `icon`), a button that opens
  its options under it, as wide as itself. One is chosen, or several with `multiple`: chips on
  the button, and a +N after `maxVisible`. `searchable` puts a field over the options that
  filters them, `clearable` a trash that empties the value, and `name` posts it (several joined
  with commas). `SelectAction` is a button beside it and `SelectOptionAction` one at the end of
  an option; both open a `SelectPanel`, which takes the list's place in the popup. `onChange`
  (Vue: `v-model`) hears the value picked, `null` or an empty list once emptied. Where it parts
  from Blade, on purpose: after a pick the search still filters what the arrows walk; the chosen
  option and the highlight are scrolled into view; the icons over the button open the list;
  Escape shuts the list, not the modal around it; the focus comes back to the button, or to the
  search field; the options' ids are the select's own; the size is its own or the config's, not
  the modal's around it. Kept as Blade does them, reported: a server draws the placeholder even
  with a value, until the page runs; the search field posts as `search`; "Search..." is English.
- **Command palette:** `Command`, a palette over the page, opened with Ctrl or Cmd and one of
  its `shortcuts` (k). It takes `commands` (`name`, `description`, `icon`, `synonyms`,
  `shortcut`, `href`, `onSelect`), or a `CommandInput` and `CommandItems` of `CommandItem`s of
  the app's own. Its field filters them by name, description and synonyms, in the order given;
  the arrows walk them, Enter or a click runs one once the palette is shut, and a command's own
  shortcut runs it while the palette is open. `open` and `onOpenChange` (Vue: `v-model:open`)
  hold it, `onSelect` (Vue: `select`) hears each command run, and the page's `toggle-command`
  and `command-close-all` events work as in Blade. Where it parts from Blade, on purpose: its
  field has the focus as it opens, and gives it back; `href` and `synonyms` reach it; the
  highlight is scrolled into view; a shortcut runs even when the search finds nothing; Escape
  leaves a modal under it open. Kept as Blade does them, reported: "No results found" is English
  (`empty` replaces it), and nothing is ranked.
- **Flow:** `Flow`, a node diagram: steps dragged on a grid and linked port to port, in a view
  panned and zoomed with the wheel, two fingers or the toolbar, with its keys and its map. The
  diagram is `value` with `onChange` (Vue: `v-model`) or `defaultValue`: `{ nodes, edges,
  viewport }`, in the shape of the view's props. The view's props are there in camelCase, and
  each event of the script is a callback with its payload (`onConnect`, `onNodeOpen`,
  `onEdgeInsert`…; Vue: `@connect`…), sent from the root as well (`flow-connect`…). `icons`
  maps the names nodes use in `data.icon` to elements of any icon set. The ref holds what a
  Blade page calls: `addNode()`, `addEdge()`, `fitView()`, `toObject()`, `screenToFlow()`…
  The nodes are drawn once mounted; the server writes the frame.
  Where it parts from Blade, on purpose: the lines stay in place under a hovered node, each
  flow of a page remembers its own view, a removed flow leaves no listener, the map follows
  the flow's size, a read-only flow shows no connector, and `style` adds to the height.
  `value` is applied when it changes: to refuse a gesture, give another diagram.
- **Modals and sideovers from code:** `ModalManagerProvider` with `useModalManager()`, and
  `SideoverManagerProvider` with `useSideoverManager()`: `open(component, props,
  attributes)`, one over another, `close()` to go back. A component is given itself or by
  the name it has in `components`. `SideoverHeader`, `SideoverBody` and `SideoverFooter` lay
  a sideover out; in a modal, `ModalHeader` and the rest.
- **Spotlight:** `SpotlightProvider` with `useSpotlight()`, the page's command palette, on
  Ctrl or Cmd with K, P and I. `search` finds results, `commands` are listed and run, `ask`
  answers, whole or streamed; a mode without its prop is not there. `onAction` hears what a
  result asks of the app. A result never runs text: `js` takes a function, and a `url` with
  another scheme than http(s) is refused.
- **`Editor`** runs the Blade editor's own script, not a second one: a change to `native-factory.ts` reaches Blade, React and Vue. What PHP serves on a Blade page is a function here: `upload`, `importDocument`, `exportDocument`, `versionStore`, `searchMentions`. HTML and JSON are cleaned wherever they come in (value, paste, drop, import, header, version), by the script, so in Blade too; a header or a footer keeps the app's HTML, less what runs. What the editor sends still comes from a browser: clean it on the server before showing it outside the editor.
- **Chart:** `Chart`, a line, bar, pie, doughnut, waffle or slope chart on a canvas, with its
  legend and tooltip. `data` is `{ labels, datasets }`, `options` takes the names of the view or
  Chart.js's. It follows its frame's size and the page's theme, and draws new data in place. Its
  ref has `update()`.
  Where it parts from Blade, on purpose: no data is an empty chart, a figure may be text, and
  `class` and `style` add to the frame's.
- **Map:** `Map`, a world or one country drawn from open data (Natural Earth), panned and zoomed
  with the pointer, the wheel, two fingers or the keys, in six looks. `values` colours the
  shapes, `markers` adds points with a popup, `country` draws one alone with its cities or, with
  `divisions`, its regions, and `drillDown` opens one on a click. Each event is a callback
  (`onMapFeatureClick`, `onMapMove`…; Vue: `@map-feature-click`…), sent from the root as well.
  The data comes from a CDN: `config.map.datasets` in the provider names your own files. The
  regions come from the kit's Laravel route: without it, give `divisionsUrl`.
  `Map` is also the name of a JavaScript class: `import { Map as WorldMap }` keeps both.
  Where it parts from Blade, on purpose: Enter and Space work on markers and cities, new
  values leave the open popup alone, a null is no value, and `style` adds to the height.
- **Network map:** `NetworkMap`, who knows whom: the `team` in the middle, the `groups` around it
  with their `people`, a line for each of a person's `links` and a ring for their `strength`
  (`strengths` gives your own scale). Hovering, focusing or pressing someone lights who they are
  tied to; pressing a group, or `focused`, shows it alone. `onNetworkSelect`, `onNetworkFocus` and
  `onNetworkUnfocus` (Vue: `@network-select`…) say so, from the root as well. The ref has
  `focusOn(id)`, `showAll()`, `zoomIn()`, `zoomOut()`, `zoomTo(zoom)`, `fit()`, `zoom` and `focused`. The wheel
  scrolls the page unless Ctrl or ⌘ is held (`scrollZoom`).
- **Dropzone:** `Dropzone`, files picked or dropped, shown as rows or tiles with their progress.
  `upload(file, { onProgress, signal })` sends one file and resolves with what the value then
  holds: `concurrency` at once, tried again after a failure of the network, aborted when the
  file is removed or the component goes. Without `upload` the value is the files themselves.
  `accept`, `maxSize` and `maxFiles` refuse a file with a message (`onRejected`; a toast too
  with `notify`, under a `ToastProvider`), `name` posts the value, and `variant="avatar"` is
  a round picture picker. Unlike the view, the value the app gives is followed.
- **File manager:** `FileManager`, files and folders in a list or a grid: searched, sorted,
  filtered, chosen by click, keys, box or touch, renamed in place, moved by drag, by the
  folder list or by cut and paste, looked at over the list, with a `sidebar` of folders. It
  changes its own copy of `items` and tells the app (`onMove`, `onRename`, `onDelete`…, what
  Blade's `file-manager:*` events carry) without waiting for it: to put something back, give
  `items` again. `upload` sends the files, two at once, with their progress and a Retry;
  without it, the window events of the Blade page are heard.
- **Table:** `Table` draws what `TableData` answers. Give it `load(request, { signal })` and it
  asks by itself: it shows that it loads, drops an answer that comes late, and keeps its rows
  when one fails (`onError`). Or give it `data` and `onRequest`, and the app asks. The rows are
  searched, filtered, sorted and paged on the server, never in the browser. `bulkActions` give
  each row a box: `selected` and `onSelectedChange` (Vue: `v-model:selected`) hold the keys, and
  `onBulkAction(key, { keys, all, state })` says with `all` that every row of the search is
  meant, not only `keys`. `actions` are each row's, links or functions, confirmed first when
  they say so. `columnOptions` makes a column `editable` (`onUpdate(rowKey, column, value)`
  saves it, and is awaited) or `resizable`, and `renderCell` (Vue: a `cell-<key>` slot) draws a
  column's cells. Keep `actions` and `renderCell` out of the render, so that a tick redraws one
  row. Where it parts from Blade, on purpose: the search has a button that empties it; boxes,
  buttons and editors have names; headers and edited cells work with the keyboard; `confirm`,
  `enabled` and `hoverable` do what they say; a link never runs a script; a search ends "every
  row"; a dragged width stays in its table and sorts nothing. Kept as Blade does them: the
  page's box replaces the rows ticked on other pages, and "Columns", "Previous page" and "Next
  page" are English.
- **Event calendar:** `EventCalendar`, a month, a week, a day or a list of the app's `events`
  (`{ id, title, start, end, allDay, color, location }`), with a toolbar to move through them
  and, with `showMiniCalendar`, a small month beside. It changes no event: `onEventClick`,
  `onDaySelect` and `onSlotSelect` say what was clicked, `onRangeChange` which days to load
  (Vue: `@event-click`…), and the root sends the view's DOM events too. `date` and `view` are
  the app's (`onDateChange`, `onViewChange`; Vue: `v-model:date`, `v-model:view`) or start from
  `defaultDate` and `defaultView`. React takes the toolbar's buttons as children and a
  `sidebar`; Vue has the slots. The server draws the frame, the browser the days.
  Where it parts from Blade, on purpose: an event that ends at midnight stays on its day, one
  before the first hour is not drawn on it, the headings and the all-day row keep to their
  columns, two events may share an `id`, the 7th day has its line, the night the clocks go
  back has its hour, a heading opens the day only where `views` has it, and the minute's timer
  stops with the calendar.
- **Time grid:** `TimeGrid`, a week, or any list of `days`, of cells to fill by dragging, with
  the keys (arrows, Shift and arrows, Space), a heading or a held finger. `value` and
  `onChange` (Vue: `v-model`) hold `[{ day, start, end }]`, or a list per day with
  `format="days"`; `name` posts the ranges. `levels` gives several brushes, `selection="paint"`
  a free stroke, `disabled` the hours that cannot be picked, or the whole grid. Another layout
  keeps the slots. The server draws the cells empty, as the view does.
- **Kanban:** `Kanban`, columns of cards to drag, or to move with each card's buttons.
  `value` and `onChange` (Vue: `v-model`) hold the columns; `onCardMove`, `onColumnMove`,
  `onCardClick` and `onColumnAction` say what happened. A move shows at once: set the old
  value back to refuse it.
- **Wizard:** `Wizard` with `WizardSteps`, `WizardStep` and `WizardNavigation`. `onNext`,
  `onPrevious`, `onComplete` and `onRestart` may be async: they let the step pass, hold it
  with `false`, or hold it with errors, which the step's panel is given. `useWizard()` reads
  the wizard from inside it.
- **Filters:** `Filters`, a bar of filters over a list: each a chip with its field, its operator and
  its values, an Add button whose menu lists the `fields` and then a field's options, and Clear
  all. A field is a `select`, a `multiselect`, a `text`, a `number` or `tags` (typed, or pasted as a
  list). `value` and `onChange` (Vue: `v-model`) hold the filters, `{ id, field, operator, values }`
  each, as `x-model` does in Blade; the `filters-changed` event is sent too, and `name` posts them
  as JSON. `allowMultiple={false}` keeps one filter a field, `trigger` puts the app's own button in
  Add's place. Where it parts from Blade, on purpose: the focus stays in the bar at every step;
  Escape shuts the menu, not the modal around it; what is typed under a model is kept; the last
  field's menu stays open until it is shut. "Remove" and "Back" are English, as in Blade.
- **Emoji picker:** `EmojiPicker`, a field with a button that opens the emojis, or the button alone
  (`variant="button"`), which gives them to the input or textarea `for` names, at its caret. They
  are searched by name, by category, or among the recent ones, kept in the browser under Blade's
  own key. `value` and `onChange` (Vue: `v-model`) hold the text, `onSelect` (Vue: `select`) hears
  each pick, and the `emoji-select` event is sent too. The emojis are a file apart (11 kB
  gzipped), loaded by the first picker of a page. Where it parts from Blade, on purpose: the
  app's value is read and followed; a pick is told once; Escape shuts the panel from anywhere in
  it, and the focus comes back to the button. Its words are in no language file of the kit: give
  them in the provider's `messages`.
- **Progress:** the striped bar and the indeterminate animation are in the kit CSS
  (`packages/laravel/resources/css/themes/progress.css`, so in `@neura-kit/theme`): the view writes the same
  rules in a `<style>` of its own, which the components do not render.
- **Defaults:** the badge, the link, the card and the fieldset read their defaults from the
  provider's `config`, under the component's name (`components: { badge: { color: 'danger' } }`),
  as Blade reads `config/neura-kit.php`; `test/config.test.mjs` holds them to what Blade renders
  under the same config. A pack an app overrides in PHP is not seen here.
- **Same design as Blade, oddities included:** the components write the views' classes as
  they are. `Kbd variant="primary"` writes `bg-primary/10 border-primary/20 text-primary`,
  which the theme does not generate (it has `primary-50` to `primary-950`, no bare
  `primary`), so it shows uncoloured, in Blade too; `Label` writes `font-base`, which is no
  Tailwind class. Reported, not changed. A `Separator` puts the caller's class on its lines
  too, as Blade does, so a colour given to it colours them. A required `Label` keeps the
  space Blade writes before its asterisk. The grid builds its breakpoint classes from its
  props (`sm:grid-cols-2`, `col-start-3`), which Tailwind cannot find in the views or here:
  no view of the kit writes them in full, so they are missing from the kit CSS, and from a
  Laravel app's CSS too unless its own files write them (the Neura site has them because its
  pages do). A responsive `Grid` lays out only with those classes in your CSS, in Blade as
  here. So are the box's and the stack's `rounded-5xl` to `rounded-9xl`, which Tailwind does
  not have.
  A progress bar in Blade is followed by its `<style>`, so in a `space-y-*` the last bar
  keeps its bottom margin; the components write no `<style>`.
- Differences from Blade, on purpose: a `Separator` names itself in `aria-label` only with
  a text label (Blade writes a markup label's HTML there); an avatar's broken image goes
  away through state, not `onerror="this.remove()"`; the components do not copy the button
  that draws the icon of the callout or empty state it sits in (Blade's button reads `icon`
  from any parent through `@aware`); overlays render into `document.body` (`inline` keeps
  them in place) with `role="dialog"` and `aria-modal`; the dialog manager's Escape cancels
  only the dialog in front, and its dialogs fade in and out; the header's close button
  closes its own modal, not every open one.
- **Focus:** like `<neura::modal>` and the dialog manager, the overlays neither move focus
  in nor keep it there, despite `aria-modal`. Add a trap in the app if it needs one. What is
  opened from code by the modal and sideover managers and by the spotlight does keep the
  focus in, as their Blade views do.
- Server rendering works (no `window` at import); the bundle is marked `"use client"`.
- CI runs the suite on React 19 and again on React 18. Tried in a Vite 7 + Tailwind 4.3
  app from the tarballs, on both, in Chromium (again after phase 5 moved the shared code).

## Vue without Laravel (`@neura-kit/vue`)

```bash
npm install @neura-kit/vue@next @neura-kit/theme@next
```

The CSS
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
- **Button groups:** a `ButtonGroup`'s items are its default slot and its menu's actions its
  `menu` slot; a `ButtonGroupItem` takes its `icon` and `confirmIcon` as props or slots.
- Named slots where Blade has them: the alert's `heading`, `content` and `actions`, the
  callout's `actions` and `controls`, the empty state's `illustration`, `actions` and
  `footer`, the avatar's and the icon stack's `badge`. An `Avatar` takes the caller's class
  and attributes on the avatar itself, inside the wrapper that holds the badge, as Blade does.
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
- `Table` draws this JSON in React and Vue. Row actions, bulk actions and edited cells are not
  in it: they are props, functions of the app's.

Every Blade component of the kit has its React and Vue version, but `<neura::icon>`: the
packages take icons from any set.
