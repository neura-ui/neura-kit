# @neura-kit/html

Neura Kit on a plain HTML page: no build step, no Laravel, no Livewire. One script brings
Alpine with the plugins the kit's markup uses, the kit's runtime and its strings. The CSS
is [`@neura-kit/theme`](../theme): a short class gives a whole component (`btn-primary`,
`card`, `input`, `date-picker`, `tabs`). CSS alone draws the still ones; the script finds the
others by their class and draws them.

```sh
npm install @neura-kit/html   # brings @neura-kit/theme
# or: yarn add @neura-kit/html @neura-kit/theme
```

## A page

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <link rel="stylesheet" href="node_modules/@neura-kit/theme/dist/html.css">
    <link rel="stylesheet" href="node_modules/@neura-kit/theme/dist/icons.css">
    <script defer src="node_modules/@neura-kit/html/dist/neura-kit.global.js"></script>
</head>
<body class="bg-surface text-fg p-8">
    <input class="date-picker" name="start">
    <button type="button" class="btn-primary" onclick="NeuraKit.toast('Saved').success()">
        <i class="icon-check btn-icon"></i> Save
    </button>
</body>
</html>
```

`demo.html`, in the package, is that page with every snippet on it: open it from the
installed package, over HTTP or straight from disk.

The same files come from a CDN:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@neura-kit/theme@4.0.0/dist/html.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@neura-kit/theme@4.0.0/dist/icons.css">
<script defer src="https://cdn.jsdelivr.net/npm/@neura-kit/html@4.0.0/dist/neura-kit.global.js"></script>
```

## Short classes

One class is the whole component, in light and dark, with its hover, focus and disabled
states. Its name is the component's, then the option's as the Blade tag has it:

```html
<button class="btn-primary">Save</button>
<button class="btn-danger-outline btn-lg">Delete</button>
<span class="badge-success-soft">Paid</span>

<div class="card">
    <div class="field">
        <label class="label" for="email">Email</label>
        <input class="input" id="email" type="email">
        <p class="error">This address is not valid</p>
    </div>

    <label class="choice"><input type="checkbox" class="checkbox"> Remember me</label>
</div>
```

| Component | Classes |
| --- | --- |
| Button | `btn`, `btn-{color}`, `btn-{style}`, `btn-{color}-{style}`, `btn-{size}`, `btn-square`, `btn-loading`, `btn-group` |
| Badge | `badge`, `badge-{color}`, `badge-{color}-outline`, `badge-{color}-soft`, `badge-{size}`, `badge-pill` |
| Text | `heading`, `heading-{size}`, `text`, `description`, `link`, `kbd` |
| Surfaces | `card`, `card-{variant}`, `card-{color}`, `box`, `alert-{type}`, `callout-{color}`, `empty` |
| Fields | `field`, `label`, `error`, `input`, `input-group`, `textarea`, `select`, `fieldset`, `legend` |
| Choices | `checkbox`, `radio`, `switch`, `choice`, `choice-card`, `choice-pill` |
| Layout | `container-{size}`, `section`, `stack`, `grid-{number}`, `divider`, `separator`, `spacer` |
| Display | `avatar`, `avatar-group`, `skeleton`, `progress`, `spinner`, `brand` |
| Navigation | `navbar`, `navlist`, `breadcrumbs`, `accordion`, `timeline`, `tbl`, `simple-table` |

`{color}` is `primary`, `secondary`, `success`, `danger`, `warning`, `info` or a Tailwind
colour; `{size}` goes from `xs` to `xl`. The HTML pages of the documentation list the classes
of each component.

`html.css` also has the usual Tailwind classes for a layout (`flex`, `gap-4`, `mt-6`,
`max-w-md`, `md:grid-cols-3`…), and they win over the component they are written beside. In a
Tailwind build, import `@neura-kit/theme/classes.css` after the theme instead.

`icons.css` is optional: `<i class="icon-trash"></i>` draws any Heroicon in the colour of the
text.

The names have no prefix. Beside Bootstrap, or a stylesheet of yours that has a `.card`, the
two add up: load one or the other.

Not covered: the components that need a script beyond what the browser does itself (tabs,
menus, the searchable select, the calendars, the kanban…). `snippets/` has the most common
ones, and the HTML pages of the documentation the markup of each.

## Dark mode

The script applies the theme kept in the browser (`localStorage.theme`: `light`, `dark` or
`system`), and light when there is none, so a `class="dark"` written on `<html>` does not stay.
`$theme` changes it:

```html
<button class="btn-outline" x-data @click="$theme.toggle()">Light or dark</button>
```

## Interactive components

The same short classes. The script draws each one, in what you add to the page later too:

```html
<input class="date-picker" name="start" value="2026-12-24">

<div class="tabs tabs-pills">
    <div class="tab" title="Account">Your name and email.</div>
    <div class="tab" title="Password">Change it here.</div>
</div>

<button class="btn-primary" data-open="invite">Invite</button>
<div class="modal" id="invite">
    <div class="modal-body"><input class="input" type="email" name="email"></div>
    <div class="modal-footer"><button class="btn-outline" data-close>Cancel</button></div>
</div>

<button class="btn-outline" data-open="help">Help</button>
<div class="floating-window" id="help" title="Help" data-width="360" data-placement="top-left">
    Moved by its bar, resized by its edges. The page behind stays usable.
</div>

<div class="kanban" data-on-card-move="moved">
    <div class="kanban-column" title="To do" data-color="#3b82f6" data-limit="3">
        <div class="kanban-card" id="plan" title="Plan" data-due-date="2 Jan" data-assignees='["Ada", "Sam"]'>Every page.</div>
    </div>
    <div class="kanban-column" title="Done" data-color="#10b981"></div>
</div>
```

| To give | Write |
| --- | --- |
| An option | A second class (`slider-lg`, `calendar-range`), a `data-` attribute (`data-placeholder`), or the element's own (`name`, `value`, `min`, `disabled`) |
| Data | JSON in a `<script type="application/json">` inside the element; `slot="day-labels"` on it for an option other than its main data |
| A part | A child with `slot="footer"` |
| An icon | Its name: `data-icon="trash"`, any name of Heroicons |
| An event | `data-on-change="save"`, a function of the page; or `addEventListener('change', …)`, with the value in `event.detail` |
| An upload | `data-upload="send"`: a function called for each file with `{ onProgress, signal }`, which returns a promise |

From a script, once `await NeuraKit.ready` is over:

```js
const start = NeuraKit.get('start'); // by its id
start.value = '2026-12-25';
start.set({ minDate: '2026-12-01' });
start.on('change', (event) => console.log(event.detail));

NeuraKit.get('invite').open();
```

- `data-neura="off"` leaves an element alone. The names have no prefix: a page with its own
  `.tabs` or `.calendar` needs it.
- `window.NeuraKitConfig = { style: { rounded: 'xl' }, components: { tabs: { variant: 'pills' } } }`,
  before the script, is `config/neura-kit.php` for the page.
- A closed modal is not in the page: its fields are sent, and found by a script, once it is open.
- `<div class="toast-top-left" data-max-toasts="3"></div>` places the toasts.

The markup is that of `@neura-kit/vue`, itself that of the Blade views. Vue is in the
components' files; the page has nothing to load or to know about it.

## The stylesheets

| File | What it holds | Size (minified, gzip) |
| --- | --- | --- |
| `html.css` | The short classes, the layout classes, and all of `neura-kit.css` | 1,124 kB, 135 kB |
| `icons.css` | The icons as classes | 446 kB, 104 kB |
| `neura-kit.css` | What the snippets need, without the short classes | 692 kB, 97 kB |

Load `html.css` or `neura-kit.css`, not both.

## The two builds

| File | Load it with | Size (minified, gzip) |
| --- | --- | --- |
| `dist/neura-kit.global.js` | `<script defer src>` (or without `defer`, in `<head>` or `<body>`) | 938 kB, 295 kB, in one file, so it also works from `file://` |
| `dist/neura-kit.js` | `<script type="module" src>` | 266 kB, 89 kB, then the heavier features (editor, file manager, flow, charts…) from `dist/chunks/` when the page's markup uses them. Needs HTTP |

Keep the files beside each other: on a page with an interactive class, either script loads
the components from its own folder. Over HTTP that is `neura-kit.components.js`, 301 kB and
91 kB for what they share, then a file for each kind. From disk it is
`neura-kit.components.global.js`, 1.8 MB and 581 kB, with all of them. A page without such
a class loads neither.

Load one of them, once. The bundle brings its own Alpine: a page that also loads Alpine
gets a warning in the console. Remove the other script.

## What the bundle does

1. Waits for the page to be parsed, so it can sit anywhere in the page.
2. Adds the toast region and the dialog manager if the page has none. `NeuraKit.toast()`
   and `NeuraKit.dialog()` then work on any page. To place them yourself, paste
   `snippets/managers.html`.
3. Registers the features the page's markup uses, loading their code first in the
   module build.
4. Starts Alpine, once.

Your own Alpine components register on `alpine:init`, as with Alpine's own CDN build. Put
this script before the bundle:

```html
<script>
    document.addEventListener('alpine:init', () => {
        Alpine.data('counter', () => ({ count: 0 }));
    });
</script>
```

`NeuraKit.dialog('Delete?').onConfirm(() => …).show()` asks before it acts: the dialog waits for the promise the
function returns.

`NeuraKit.fonts.use('geist')` changes the font of every component, `NeuraKit.fonts.set({ scale: 1.1,
load: 'bunny' })` their size and where the files come from, and `NeuraKit.fonts.reset()` goes back.

The strings come with the bundle, in English and French, chosen by `<html lang>` (then the
browser's language). Nothing is requested from a server.

## Snippets

Each file in `snippets/` is what a Blade tag renders, with that tag in a comment at the top.
Short classes say the same with less; the snippets are for a page that wants the Blade markup.
Copy one as is. `tests/Feature/HtmlSnippetsTest.php` fails when a view no longer renders its
snippet; `NEURA_KIT_UPDATE_FIXTURES=1` rewrites them and `demo.html`.

These were run in Chromium with the bundle alone, both builds: button, spinner, tabs,
dropdown, accordion, select, slider, checkbox group, textarea, and toasts and dialogs from
JavaScript. What binds to Livewire (`wire:model`, `entangle`, the Livewire table, the modal,
sideover, floating window and spotlight managers) has no Blade markup that works on a static page. Use the
classes there: `data-table`, `modal`, `sideover`, `floating-window`, `spotlight`, and `data-upload` for the files
of the editor, the dropzone and the file manager.

Text the snippets carry is English: the labels written in the Blade tag, and two
`aria-label`s Blade wrote (`Notifications` on the toast region, `Value` on the slider).
Edit them on the page. What the components draw from code (dialog buttons, toast labels)
follows `<html lang>`.
